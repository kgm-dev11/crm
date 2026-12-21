import PDFDocument from 'pdfkit';
import { prisma } from '../../config/database.js';
import {
  getCustomerQuotationById,
  getCustomerQuotationGroup,
  getCustomerQuotationRevision,
} from './quotation.service.js';

const COLORS = {
  primary: '#2563EB',
  navy: '#0F172A',
  slate: '#334155',
  muted: '#64748B',
  border: '#E2E8F0',
  surface: '#F8FAFC',
  blueSoft: '#EFF6FF',
  emerald: '#047857',
  emeraldSoft: '#ECFDF5',
  white: '#FFFFFF',
};

const PAGE_W = 595.28; // A4 width pt
const PAGE_H = 841.89; // A4 height pt
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_Y = PAGE_H - 34;

function cleanText(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/–|—/g, '-')
    .replace(/₹/g, 'INR ')
    .replace(/★/g, '*')
    .replace(/✓/g, '+')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function formatInr(amount) {
  const num = Number(amount) || 0;
  return `INR ${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num)}`;
}

function formatDateLabel(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function formatDateRange(startStr, endStr) {
  if (!startStr && !endStr) return 'To be confirmed';
  if (!endStr) return formatDateLabel(startStr);
  return `${formatDateLabel(startStr)} – ${formatDateLabel(endStr)}`;
}

function safeFilename(raw) {
  return String(raw || 'quotation')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function ensureSpace(doc, neededHeight) {
  if (doc.y + neededHeight > FOOTER_Y - 18) {
    doc.addPage();
  }
}

function finalizeDocument(doc, docTitle) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    // Prevent header/footer drawing below margin from spawning blank trailing pages
    const prevBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    // Subtle running header on pages 2+
    if (i > 0) {
      doc
        .save()
        .strokeColor(COLORS.border)
        .lineWidth(0.75)
        .moveTo(MARGIN, 30)
        .lineTo(PAGE_W - MARGIN, 30)
        .stroke()
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(COLORS.primary)
        .text('PV Holidays & Trips', MARGIN, 18, { lineBreak: false })
        .font('Helvetica')
        .fillColor(COLORS.muted)
        .text(cleanText(docTitle), MARGIN, 18, { width: CONTENT_W, align: 'right', lineBreak: false })
        .restore();
    }

    // Running footer with Page X of Y on every page
    doc
      .save()
      .strokeColor(COLORS.border)
      .lineWidth(0.75)
      .moveTo(MARGIN, FOOTER_Y - 8)
      .lineTo(PAGE_W - MARGIN, FOOTER_Y - 8)
      .stroke()
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor(COLORS.muted)
      .text('PV Holidays & Trips · Travel Proposal', MARGIN, FOOTER_Y, { lineBreak: false })
      .text(
        `Page ${i + 1} of ${range.count}`,
        MARGIN,
        FOOTER_Y,
        { width: CONTENT_W, align: 'right', lineBreak: false }
      )
      .restore();

    doc.page.margins.bottom = prevBottom;
  }
}

function docToBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

function drawSectionHeading(doc, title, subtitle) {
  ensureSpace(doc, 38);
  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(COLORS.navy)
    .text(title, MARGIN, doc.y);
  if (subtitle) {
    doc
      .moveDown(0.15)
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.muted)
      .text(subtitle, MARGIN, doc.y);
  }
  doc
    .moveDown(0.35)
    .strokeColor(COLORS.border)
    .lineWidth(1)
    .moveTo(MARGIN, doc.y)
    .lineTo(PAGE_W - MARGIN, doc.y)
    .stroke();
  doc.moveDown(0.5);
}

/**
 * Shared renderer for a customer-safe single quotation PDF (live or historical revision snapshot).
 * NEVER includes supplier purchase costs, internal margins, net profit, or internal notes.
 */
async function renderSingleQuotationPdf(quotation, itinerary, { versionNumber = null } = {}) {
  const versionLabel = versionNumber ? ` (Rev v${versionNumber})` : '';
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    info: {
      Title: `PV Holidays Quotation ${quotation.number}${versionLabel}`,
      Author: 'PV Holidays & Trips',
    },
  });

  // --- Brand Header Band ---
  doc.rect(0, 0, PAGE_W, 88).fill(COLORS.navy);
  doc.rect(0, 88, PAGE_W, 4).fill(COLORS.primary);

  doc
    .font('Helvetica-Bold')
    .fontSize(20)
    .fillColor(COLORS.white)
    .text('PV Holidays & Trips', MARGIN, 28);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#CBD5E1')
    .text('Customized Travel & Holiday Proposal', MARGIN, 54);

  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor('#93C5FD')
    .text('TRAVEL QUOTATION', MARGIN, 26, { width: CONTENT_W, align: 'right' });
  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor(COLORS.white)
    .text(quotation.number, MARGIN, 40, { width: CONTENT_W, align: 'right' });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#CBD5E1')
    .text(
      `Status: ${quotation.status}${versionNumber ? ` · Rev v${versionNumber}` : ''}`,
      MARGIN,
      60,
      { width: CONTENT_W, align: 'right' }
    );

  doc.y = 114;

  // --- Trip & Customer Summary Card ---
  const cardTop = doc.y;
  const cardH = 88;
  doc
    .roundedRect(MARGIN, cardTop, CONTENT_W, cardH, 6)
    .fillAndStroke(COLORS.surface, COLORS.border);

  const colW = CONTENT_W / 3;
  // Col 1: Customer
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLORS.muted).text('PREPARED FOR', MARGIN + 14, cardTop + 14);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.navy).text(quotation.customerName, MARGIN + 14, cardTop + 26, { width: colW - 22 });
  doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted).text(`Ref: ${quotation.customerCode || '—'}`, MARGIN + 14, cardTop + 44);
  doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted).text(`Issued: ${formatDateLabel(quotation.createdDate)}`, MARGIN + 14, cardTop + 58);

  // Col 2: Trip Details
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLORS.muted).text('DESTINATION & DATES', MARGIN + colW + 8, cardTop + 14);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.navy).text(quotation.destination, MARGIN + colW + 8, cardTop + 26, { width: colW - 18 });
  doc.font('Helvetica').fontSize(8).fillColor(COLORS.slate).text(formatDateRange(quotation.travelDate, quotation.returnDate), MARGIN + colW + 8, cardTop + 44);
  doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted).text(`${quotation.travellers} Travellers`, MARGIN + colW + 8, cardTop + 58);

  // Col 3: Validity
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLORS.muted).text('QUOTATION VALIDITY', MARGIN + colW * 2 + 8, cardTop + 14);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(COLORS.navy).text(formatDateLabel(quotation.validUntil), MARGIN + colW * 2 + 8, cardTop + 28);
  doc.font('Helvetica').fontSize(7.5).fillColor(COLORS.muted).text('Prices subject to availability until advance confirmation.', MARGIN + colW * 2 + 8, cardTop + 48, { width: colW - 20 });

  doc.y = cardTop + cardH + 18;

  // --- Final Price Hero Banner ---
  const heroTop = doc.y;
  doc
    .roundedRect(MARGIN, heroTop, CONTENT_W, 56, 6)
    .fillAndStroke(COLORS.blueSoft, '#BFDBFE');
  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(COLORS.primary)
    .text('TOTAL PACKAGE PRICE (CUSTOMER-FACING)', MARGIN + 16, heroTop + 14);
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor(COLORS.slate)
    .text(`For ${quotation.travellers} travellers · ${quotation.destination}`, MARGIN + 16, heroTop + 29);
  doc
    .font('Helvetica-Bold')
    .fontSize(20)
    .fillColor(COLORS.navy)
    .text(formatInr(quotation.totalAmount), MARGIN, heroTop + 17, {
      width: CONTENT_W - 16,
      align: 'right',
    });

  doc.y = heroTop + 76;

  // --- Included Services Summary ---
  if (quotation.items?.length > 0) {
    drawSectionHeading(
      doc,
      'Included Services',
      'Core travel arrangements covered in this proposal'
    );
    for (const item of quotation.items) {
      ensureSpace(doc, 22);
      const y = doc.y;
      doc
        .circle(MARGIN + 5, y + 4.5, 2.2)
        .fill(COLORS.primary);
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(COLORS.navy)
        .text(`${item.category}: `, MARGIN + 14, y, { continued: true })
        .font('Helvetica')
        .fillColor(COLORS.slate)
        .text(item.description, { width: CONTENT_W - 16 });
      doc.moveDown(0.35);
    }
    doc.moveDown(0.5);
  }

  // --- Customer-Facing Price Summary ---
  drawSectionHeading(doc, 'Price Summary', 'Authoritative customer-facing package calculation');
  const rows = [
    ['Package Subtotal', formatInr(quotation.subtotalAmount), false],
  ];
  if (quotation.discountAmount > 0) {
    rows.push(['Special Discount', `- ${formatInr(quotation.discountAmount)}`, false]);
  }
  rows.push(['Taxable Amount', formatInr(quotation.taxableAmount), false]);
  rows.push(['Taxes & GST', formatInr(quotation.taxAmount), false]);

  for (const [label, value] of rows) {
    ensureSpace(doc, 22);
    const y = doc.y;
    doc.font('Helvetica').fontSize(9).fillColor(COLORS.slate).text(label, MARGIN + 8, y);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(COLORS.navy).text(value, MARGIN, y, {
      width: CONTENT_W - 8,
      align: 'right',
    });
    doc
      .moveDown(0.35)
      .strokeColor(COLORS.border)
      .lineWidth(0.5)
      .moveTo(MARGIN, doc.y)
      .lineTo(PAGE_W - MARGIN, doc.y)
      .stroke();
    doc.moveDown(0.35);
  }

  ensureSpace(doc, 36);
  const totY = doc.y;
  doc.roundedRect(MARGIN, totY, CONTENT_W, 30, 4).fill(COLORS.blueSoft);
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(COLORS.navy).text('Total Package Cost', MARGIN + 10, totY + 9);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(COLORS.primary).text(formatInr(quotation.totalAmount), MARGIN, totY + 8, {
    width: CONTENT_W - 10,
    align: 'right',
  });
  doc.y = totY + 46;

  // --- Detailed Day-by-Day Itinerary (new page for clean proposal feel if present) ---
  if (itinerary?.days?.length > 0) {
    doc.addPage();
    doc.y = 48;
    drawSectionHeading(
      doc,
      `Detailed Itinerary — ${itinerary.title}`,
      itinerary.summary || `${itinerary.days.length} Days planned for ${quotation.destination}`
    );

    for (const day of itinerary.days) {
      ensureSpace(doc, 84);
      const dTop = doc.y;
      doc
        .roundedRect(MARGIN, dTop, 46, 18, 3)
        .fill(COLORS.primary);
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(COLORS.white)
        .text(`DAY ${day.dayNumber}`, MARGIN, dTop + 5, { width: 46, align: 'center' });

      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(COLORS.navy)
        .text(day.title, MARGIN + 56, dTop + 2.5, { width: CONTENT_W - 56 });

      doc.y = dTop + 24;

      if (day.hotelName || day.transport || day.meals) {
        const metaParts = [];
        if (day.hotelName) metaParts.push(`Stay: ${day.hotelName}`);
        if (day.transport) metaParts.push(`Transport: ${day.transport}`);
        if (day.meals) metaParts.push(`Meals: ${day.meals}`);
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor(COLORS.muted)
          .text(cleanText(metaParts.join('  |  ')), MARGIN + 56, doc.y, { width: CONTENT_W - 56 });
        doc.moveDown(0.35);
      }

      for (const act of day.items || []) {
        ensureSpace(doc, 16);
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor(COLORS.slate)
          .text(cleanText(`• ${act.title}`), MARGIN + 56, doc.y, { width: CONTENT_W - 56 });
        doc.moveDown(0.2);
      }

      doc
        .moveDown(0.45)
        .strokeColor(COLORS.border)
        .lineWidth(0.5)
        .moveTo(MARGIN, doc.y)
        .lineTo(PAGE_W - MARGIN, doc.y)
        .stroke();
      doc.moveDown(0.6);
    }
  }

  // --- Inclusions & Exclusions ---
  if (quotation.inclusions?.length || quotation.exclusions?.length) {
    drawSectionHeading(doc, 'Inclusions & Exclusions');

    if (quotation.inclusions?.length) {
      ensureSpace(doc, 24);
      doc.font('Helvetica-Bold').fontSize(9).fillColor(COLORS.emerald).text('Inclusions', MARGIN, doc.y);
      doc.moveDown(0.3);
      for (const inc of quotation.inclusions) {
        ensureSpace(doc, 16);
        doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.slate).text(cleanText(`+  ${inc}`), MARGIN + 8, doc.y, { width: CONTENT_W - 12 });
        doc.moveDown(0.2);
      }
      doc.moveDown(0.5);
    }

    if (quotation.exclusions?.length) {
      ensureSpace(doc, 24);
      doc.font('Helvetica-Bold').fontSize(9).fillColor(COLORS.muted).text('Exclusions', MARGIN, doc.y);
      doc.moveDown(0.3);
      for (const exc of quotation.exclusions) {
        ensureSpace(doc, 16);
        doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.slate).text(cleanText(`-  ${exc}`), MARGIN + 8, doc.y, { width: CONTENT_W - 12 });
        doc.moveDown(0.2);
      }
      doc.moveDown(0.5);
    }
  }

  // --- Terms & Conditions (placeholder/general notice — no fabricated company details) ---
  drawSectionHeading(doc, 'Terms & Conditions');
  const terms = [
    'All quoted prices are indicative and subject to room and transport availability until confirmed with an advance payment.',
    'Payment terms and cancellation charges will be confirmed at the time of booking.',
    `Quotation validity: ${formatDateLabel(quotation.validUntil)}.`,
  ];
  for (const line of terms) {
    ensureSpace(doc, 18);
    doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted).text(`• ${line}`, MARGIN, doc.y, { width: CONTENT_W });
    doc.moveDown(0.25);
  }

  finalizeDocument(doc, `Quotation ${quotation.number}${versionLabel}`);
  const buffer = await docToBuffer(doc);
  const vSuffix = versionNumber ? `-v${versionNumber}` : '';
  return {
    buffer,
    filename: `PV-Holidays-${safeFilename(quotation.number)}${vSuffix}.pdf`,
  };
}

async function fetchCustomerSafeItinerary(itineraryId) {
  if (!itineraryId) return null;
  return prisma.itinerary.findUnique({
    where: { id: itineraryId },
    select: {
      title: true,
      summary: true,
      days: {
        orderBy: { dayNumber: 'asc' },
        select: {
          dayNumber: true,
          title: true,
          hotelName: true,
          transport: true,
          meals: true,
          items: {
            orderBy: { sortOrder: 'asc' },
            select: { title: true },
          },
        },
      },
    },
  });
}

/**
 * Generates a customer-safe, multi-page A4 PDF for the latest version of a single quotation.
 */
export async function generateSingleQuotationPdf(quotationId) {
  const quotation = await getCustomerQuotationById(quotationId);
  const qtMeta = await prisma.quotation.findUnique({
    where: { id: quotationId },
    select: { itineraryId: true },
  });
  const itinerary = await fetchCustomerSafeItinerary(qtMeta?.itineraryId);
  return renderSingleQuotationPdf(quotation, itinerary);
}

/**
 * Generates a customer-safe A4 PDF strictly from a historical QuotationVersion snapshot.
 * Guarantees that sent/approved PDFs never change when later revisions are drafted.
 */
export async function generateRevisionPdf(quotationId, versionNumber) {
  const revision = await getCustomerQuotationRevision(quotationId, versionNumber);
  const itinerary = await fetchCustomerSafeItinerary(revision.itineraryId);
  return renderSingleQuotationPdf(revision, itinerary, {
    versionNumber: revision.versionNumber,
  });
}

/**
 * Generates a customer-safe A4 comparison PDF for a 3-option group (Budget, Comfort, Premium).
 */
export async function generateComparisonPdf(groupId) {
  const group = await getCustomerQuotationGroup(groupId);

  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    info: {
      Title: `PV Holidays Comparison — ${group.customerName}`,
      Author: 'PV Holidays & Trips',
    },
  });

  // Header Band
  doc.rect(0, 0, PAGE_W, 86).fill(COLORS.navy);
  doc.rect(0, 86, PAGE_W, 4).fill(COLORS.primary);
  doc.font('Helvetica-Bold').fontSize(19).fillColor(COLORS.white).text('PV Holidays & Trips', MARGIN, 26);
  doc.font('Helvetica').fontSize(9).fillColor('#CBD5E1').text('Package Comparison — Budget, Comfort & Premium Options', MARGIN, 52);
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#93C5FD').text('3-OPTION PROPOSAL', MARGIN, 26, { width: CONTENT_W, align: 'right' });
  doc.font('Helvetica').fontSize(8.5).fillColor('#CBD5E1').text(`Valid until: ${formatDateLabel(group.validUntil)}`, MARGIN, 44, { width: CONTENT_W, align: 'right' });

  doc.y = 110;

  // Trip summary
  doc.roundedRect(MARGIN, doc.y, CONTENT_W, 48, 6).fillAndStroke(COLORS.surface, COLORS.border);
  const sY = doc.y;
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(COLORS.navy).text(
    `${group.customerName}  ·  ${group.destination}`,
    MARGIN + 14,
    sY + 11
  );
  doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.muted).text(
    `${formatDateRange(group.travelDate, group.returnDate)}  ·  ${group.travellers} Travellers`,
    MARGIN + 14,
    sY + 27
  );
  doc.y = sY + 58;

  // Important note: alternatives, not cumulative
  doc
    .roundedRect(MARGIN, doc.y, CONTENT_W, 24, 4)
    .fillAndStroke(COLORS.blueSoft, '#BFDBFE');
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor(COLORS.primary)
    .text(
      'Note: The three prices below represent alternative package options for the same trip, not cumulative charges.',
      MARGIN + 10,
      doc.y + 8,
      { width: CONTENT_W - 20 }
    );
  doc.moveDown(1.6);

  // Separate readable section for each option (avoids cramped wide A4 table)
  for (const alt of group.alternatives) {
    ensureSpace(doc, 165);
    const startY = doc.y;
    const isSelected = Boolean(alt.selectedForGroup);
    const accent = isSelected ? COLORS.primary : COLORS.border;

    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(isSelected ? COLORS.primary : COLORS.muted)
      .text(
        `${alt.optionType || 'OPTION'}${isSelected ? '  [SELECTED]' : ''}  ·  ${alt.number}`,
        MARGIN,
        startY
      );
    doc.y = startY + 13;

    const headY = doc.y;
    doc
      .roundedRect(MARGIN, headY, CONTENT_W, 40, 5)
      .fillAndStroke(isSelected ? COLORS.blueSoft : COLORS.surface, accent);
    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor(COLORS.navy)
      .text(alt.optionTitle || alt.optionType, MARGIN + 12, headY + 9, { width: CONTENT_W - 140 });
    if (alt.customerDescription) {
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(alt.customerDescription, MARGIN + 12, headY + 25, { width: CONTENT_W - 150 });
    }
    doc
      .font('Helvetica-Bold')
      .fontSize(14)
      .fillColor(isSelected ? COLORS.primary : COLORS.navy)
      .text(formatInr(alt.totalAmount), MARGIN, headY + 12, {
        width: CONTENT_W - 12,
        align: 'right',
      });

    doc.y = headY + 48;

    if (alt.items?.length) {
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(COLORS.navy).text('Included Services', MARGIN + 4, doc.y);
      doc.moveDown(0.2);
      for (const item of alt.items) {
        ensureSpace(doc, 15);
        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor(COLORS.slate)
          .text(`• ${item.category}: ${item.description}`, MARGIN + 10, doc.y, { width: CONTENT_W - 14 });
        doc.moveDown(0.15);
      }
      doc.moveDown(0.3);
    }

    if (alt.inclusions?.length) {
      ensureSpace(doc, 18);
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLORS.emerald)
        .text(`Inclusions: ${alt.inclusions.join(' · ')}`, MARGIN + 4, doc.y, { width: CONTENT_W - 8 });
      doc.moveDown(0.25);
    }

    if (alt.exclusions?.length) {
      ensureSpace(doc, 18);
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(`Exclusions: ${alt.exclusions.join(' · ')}`, MARGIN + 4, doc.y, { width: CONTENT_W - 8 });
      doc.moveDown(0.25);
    }

    doc
      .moveDown(0.5)
      .strokeColor(COLORS.border)
      .lineWidth(0.75)
      .moveTo(MARGIN, doc.y)
      .lineTo(PAGE_W - MARGIN, doc.y)
      .stroke();
    doc.moveDown(0.8);
  }

  finalizeDocument(doc, `Comparison — ${group.customerName}`);
  const buffer = await docToBuffer(doc);
  return {
    buffer,
    filename: `PV-Holidays-Comparison-${safeFilename(group.customerName)}.pdf`,
  };
}
