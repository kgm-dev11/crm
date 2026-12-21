import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import { getDesignerPayload, MEDIA_ROOT_DIR } from './designer.service.js';

const CHROME_CANDIDATES = [
  process.env.CHROME_EXECUTABLE_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function findBrowserExecutable() {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(amount) {
  const n = Number(amount) || 0;
  return `₹${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
  }).format(n)}`;
}

function formatDate(d) {
  if (!d) return '—';
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return String(d);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Safely embeds uploaded media assets as inline data URIs strictly inside the
 * ephemeral PDF HTML (NEVER stored as base64 in PostgreSQL).
 */
async function buildMediaDataUriMap(quotationId) {
  const assets = await prisma.quotationMediaAsset.findMany({
    where: { quotationId },
    select: { id: true, storageKey: true, mimeType: true },
  });
  const map = new Map();
  for (const asset of assets) {
    const fullPath = path.resolve(MEDIA_ROOT_DIR, asset.storageKey);
    if (!fullPath.startsWith(MEDIA_ROOT_DIR) || !fs.existsSync(fullPath)) continue;
    const b64 = fs.readFileSync(fullPath).toString('base64');
    map.set(`/api/quotation-designer/media/${asset.id}`, `data:${asset.mimeType};base64,${b64}`);
    map.set(asset.id, `data:${asset.mimeType};base64,${b64}`);
  }
  return map;
}

function resolveMediaUrlsInHtml(html, mediaMap) {
  if (!html) return '';
  let out = String(html);
  for (const [url, dataUri] of mediaMap.entries()) {
    if (url.startsWith('/api/')) {
      out = out.split(url).join(dataUri);
    }
  }
  return out;
}

function sanitizeRichHtml(html) {
  // Strip script tags & inline event handlers before headless PDF rendering
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

function renderPricingTable(quotation, templateId) {
  const accent =
    templateId === 'luxury-magazine'
      ? '#B45309'
      : templateId === 'holiday-explorer'
        ? '#0D9488'
        : '#2563EB';
  const softBg =
    templateId === 'luxury-magazine'
      ? '#FAF8F5'
      : templateId === 'holiday-explorer'
        ? '#F0FDFA'
        : '#EFF6FF';

  return `
    <div class="pricing-box" style="background:${softBg};border:1px solid ${accent}33;">
      <div class="pricing-row"><span>Package Subtotal (${escapeHtml(quotation.travellers)} Travellers)</span><strong>${formatInr(quotation.subtotalAmount)}</strong></div>
      ${quotation.discountAmount > 0 ? `<div class="pricing-row discount"><span>Special Discount</span><strong>- ${formatInr(quotation.discountAmount)}</strong></div>` : ''}
      <div class="pricing-row"><span>Taxable Amount</span><strong>${formatInr(quotation.taxableAmount)}</strong></div>
      <div class="pricing-row"><span>Taxes &amp; GST</span><strong>${formatInr(quotation.taxAmount)}</strong></div>
      <div class="pricing-total" style="border-top:2px solid ${accent};color:${accent};">
        <span>Total Package Price</span>
        <span>${formatInr(quotation.totalAmount)}</span>
      </div>
    </div>
  `;
}

function renderImagesGrid(images = [], mediaMap, layout = 'grid-2') {
  if (!Array.isArray(images) || images.length === 0) return '';
  const cols = layout === 'grid-3' ? 3 : layout === 'full' ? 1 : 2;
  const cells = images
    .map((img) => {
      const src = mediaMap.get(img.assetId) || mediaMap.get(img.url) || '';
      if (!src) return '';
      const widthPct = Number(img.widthPct) > 0 && Number(img.widthPct) <= 100 ? Number(img.widthPct) : 100;
      const heightPx = Number(img.heightPx) >= 80 && Number(img.heightPx) <= 460 ? Number(img.heightPx) : (cols === 1 ? 260 : 165);
      return `
        <figure class="media-card" style="width:${widthPct}%;">
          <img src="${src}" alt="${escapeHtml(img.caption || 'Travel photo')}" style="height:${heightPx}px;" />
          ${img.caption ? `<figcaption>${escapeHtml(img.caption)}</figcaption>` : ''}
        </figure>
      `;
    })
    .filter(Boolean)
    .join('');

  if (!cells) return '';
  return `<div class="media-grid cols-${cols}">${cells}</div>`;
}

function buildTemplateCss(template) {
  const p = template.palette;
  const f = template.fonts;

  const coverStyles =
    template.id === 'luxury-magazine'
      ? `
        .cover {
          background: linear-gradient(155deg, #1E293B 0%, #0F172A 100%);
          color: #FFFFFF;
          padding: 58px 44px;
          border-bottom: 6px solid ${p.accent};
          min-height: 290px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .cover .brand { color: #FCD34D; letter-spacing: 3px; text-transform: uppercase; font-size: 10px; font-weight: 600; }
        .cover h1 { font-family: ${f.heading}; font-size: 36px; line-height: 1.15; margin: 14px 0 8px; font-weight: 400; }
        .cover .sub { color: #E2E8F0; font-size: 13px; }
        .cover-meta { display: flex; gap: 28px; margin-top: 28px; border-top: 1px solid #334155; padding-top: 16px; font-size: 11px; color: #CBD5E1; }
      `
      : template.id === 'holiday-explorer'
        ? `
          .cover {
            background: linear-gradient(125deg, #0D9488 0%, #0F766E 65%, #F59E0B 145%);
            color: #FFFFFF;
            padding: 46px 40px;
            border-radius: 0 0 18px 18px;
          }
          .cover .brand { background: rgba(255,255,255,0.2); display: inline-block; padding: 4px 12px; border-radius: 99px; font-size: 10px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
          .cover h1 { font-family: ${f.heading}; font-size: 32px; margin: 14px 0 8px; font-weight: 800; }
          .cover .sub { font-size: 13px; opacity: 0.95; }
          .cover-meta { display: flex; gap: 20px; margin-top: 22px; flex-wrap: wrap; }
          .cover-meta div { background: rgba(255,255,255,0.16); padding: 8px 14px; border-radius: 8px; font-size: 11px; }
        `
        : `
          .cover {
            background: #FFFFFF;
            color: ${p.text};
            padding: 36px 40px 26px;
            border-top: 6px solid ${p.primary};
            border-bottom: 1px solid ${p.border};
          }
          .cover .brand { color: ${p.primary}; font-weight: 700; font-size: 12px; letter-spacing: 0.5px; text-transform: uppercase; }
          .cover h1 { font-family: ${f.heading}; font-size: 28px; margin: 10px 0 6px; font-weight: 700; }
          .cover .sub { color: ${p.muted}; font-size: 12px; }
          .cover-meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 20px; background: ${p.surface}; border: 1px solid ${p.border}; border-radius: 8px; padding: 12px 14px; font-size: 10.5px; }
        `;

  return `
    @page { size: A4; margin: 16mm 14mm 18mm 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: ${f.body};
      color: ${p.text};
      font-size: 10.5pt;
      line-height: 1.55;
      background: #FFFFFF;
    }
    ${coverStyles}
    .doc-body { padding: 18px 0 8px; }
    .section-block {
      margin-bottom: 18px;
      page-break-inside: avoid;
      padding: ${template.id === 'holiday-explorer' ? '14px 16px' : '12px 0'};
      ${template.id === 'holiday-explorer' ? `background: ${p.surface}; border: 1px solid ${p.border}; border-radius: 10px;` : `border-bottom: 1px solid ${p.border};`}
    }
    .section-block h2 {
      font-family: ${f.heading};
      font-size: ${template.id === 'luxury-magazine' ? '17px' : '14px'};
      color: ${template.id === 'luxury-magazine' ? p.primary : p.primary};
      margin: 0 0 8px;
      padding-bottom: 4px;
      border-bottom: ${template.id === 'luxury-magazine' ? `1px solid ${p.accent}66` : 'none'};
    }
    .rich-content h3 { font-size: 11.5pt; color: ${p.text}; margin: 10px 0 4px; }
    .rich-content p { margin: 0 0 6px; color: #334155; }
    .rich-content ul, .rich-content ol { margin: 4px 0 8px 18px; padding: 0; color: #334155; }
    .rich-content li { margin-bottom: 3px; }
    .rich-content img { max-width: 100%; border-radius: 6px; display: block; margin: 8px 0; }
    .page-break { page-break-before: always; break-before: page; }
    .media-grid { display: grid; gap: 10px; margin-top: 10px; }
    .media-grid.cols-1 { grid-template-columns: 1fr; }
    .media-grid.cols-2 { grid-template-columns: 1fr 1fr; }
    .media-grid.cols-3 { grid-template-columns: repeat(3, 1fr); }
    .media-card { margin: 0; }
    .media-card img { width: 100%; object-fit: cover; border-radius: 6px; border: 1px solid ${p.border}; }
    .media-card figcaption { font-size: 8.5pt; color: ${p.muted}; margin-top: 3px; font-style: italic; }
    .pricing-box { border-radius: 8px; padding: 14px 16px; margin-top: 8px; }
    .pricing-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 10pt; border-bottom: 1px dashed #CBD5E1; }
    .pricing-row.discount { color: #047857; }
    .pricing-total { display: flex; justify-content: space-between; padding-top: 10px; margin-top: 6px; font-size: 14pt; font-weight: 700; }
  `;
}

function buildFullHtml(payload, mediaMap) {
  const { template, quotation, document } = payload;
  const sections = Array.isArray(document.sections) ? document.sections : [];
  const visible = sections.filter((s) => s.visible !== false);

  const cover = visible.find((s) => s.type === 'cover');
  const coverImage =
    cover?.images?.[0] && (mediaMap.get(cover.images[0].assetId) || mediaMap.get(cover.images[0].url));

  const coverBgStyle =
    coverImage && template.id === 'luxury-magazine'
      ? `style="background-image:linear-gradient(155deg,rgba(15,23,42,0.72),rgba(15,23,42,0.88)),url('${coverImage}');background-size:cover;background-position:center;"`
      : '';

  const coverHtml = cover
    ? `
      <header class="cover" ${coverBgStyle}>
        <div>
          <div class="brand">PV Holidays &amp; Trips · ${escapeHtml(template.name)}</div>
          <h1>${escapeHtml(cover.title || `${quotation.destination} Proposal`)}</h1>
          <div class="sub">${resolveMediaUrlsInHtml(sanitizeRichHtml(cover.html || ''), mediaMap)}</div>
        </div>
        <div class="cover-meta">
          <div><strong>Guest</strong><br/>${escapeHtml(quotation.customerName)}</div>
          <div><strong>Reference</strong><br/>${escapeHtml(quotation.number)}</div>
          <div><strong>Dates</strong><br/>${formatDate(quotation.travelDate)} – ${formatDate(quotation.returnDate)}</div>
          <div><strong>Package Price</strong><br/>${formatInr(quotation.totalAmount)}</div>
        </div>
      </header>
    `
    : '';

  const bodyHtml = visible
    .filter((s) => s.type !== 'cover')
    .map((sec) => {
      if (sec.type === 'page_break') {
        return '<div class="page-break"></div>';
      }
      if (sec.type === 'pricing') {
        return `
          <section class="section-block">
            <h2>${escapeHtml(sec.title || 'Price Summary')}</h2>
            ${renderPricingTable(quotation, template.id)}
          </section>
        `;
      }
      return `
        <section class="section-block">
          <h2>${escapeHtml(sec.title || '')}</h2>
          <div class="rich-content">${resolveMediaUrlsInHtml(sanitizeRichHtml(sec.html || ''), mediaMap)}</div>
          ${renderImagesGrid(sec.images || [], mediaMap, sec.layout || 'grid-2')}
        </section>
      `;
    })
    .join('\n');

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(quotation.number)} — ${escapeHtml(template.name)}</title>
        <style>${buildTemplateCss(template)}</style>
      </head>
      <body>
        ${coverHtml}
        <main class="doc-body">${bodyHtml}</main>
      </body>
    </html>
  `;
}

function safeFilename(raw) {
  return String(raw || 'quotation')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Generates a customer-safe A4 PDF for a specific quotation design template using
 * puppeteer-core + locally installed Google Chrome (zero paid APIs).
 */
export async function generateDesignerPdf(quotationId, templateId) {
  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    throw new ApiError(
      500,
      'Local Google Chrome / Edge executable not found. Set CHROME_EXECUTABLE_PATH in server/.env.'
    );
  }

  const payload = await getDesignerPayload(quotationId, templateId);
  const mediaMap = await buildMediaDataUriMap(quotationId);
  const html = buildFullHtml(payload, mediaMap);

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdfUint8 = await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width:100%;font-size:8px;color:#64748B;padding:0 14mm;display:flex;justify-content:space-between;font-family:sans-serif;">
          <span>PV Holidays &amp; Trips · ${escapeHtml(payload.quotation.number)} (${escapeHtml(payload.template.name)})</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `,
      margin: { top: '12mm', bottom: '16mm', left: '12mm', right: '12mm' },
    });

    const buffer = Buffer.from(pdfUint8);
    const filename = `PV-Holidays-${safeFilename(payload.quotation.number)}-${safeFilename(templateId)}.pdf`;
    return { buffer, filename };
  } finally {
    await browser.close();
  }
}
