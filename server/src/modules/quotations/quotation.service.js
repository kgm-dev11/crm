import crypto from 'node:crypto';
import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  dateToIsoDate,
  decimalToNumber,
  LABEL_TO_QUOTATION_STATUS,
  normalizeEnumInput,
  QUOTATION_STATUS_TO_LABEL,
} from '../../utils/enumMappers.js';
import { calculateQuotationPricing, toCustomerSafeQuotation } from './pricing.service.js';

const QUOTATION_TRANSITIONS = {
  DRAFT: ['SENT', 'APPROVED', 'REJECTED', 'EXPIRED'],
  SENT: ['VIEWED', 'APPROVED', 'REJECTED', 'EXPIRED'],
  VIEWED: ['APPROVED', 'REJECTED', 'EXPIRED'],
  APPROVED: [],
  REJECTED: ['DRAFT'],
  EXPIRED: ['DRAFT'],
};

const QUOTATION_INCLUDE = {
  customer: { select: { id: true, fullName: true, customerCode: true, phone: true, city: true } },
  trip: { select: { id: true, tripCode: true, destination: true, startDate: true, endDate: true, adultsCount: true, childrenCount: true } },
  items: { orderBy: { createdAt: 'asc' } },
  versions: { orderBy: { versionNumber: 'desc' } },
  bookings: { select: { id: true, bookingReference: true, status: true } },
};

function formatQuotation(q) {
  const subtotalAmount = decimalToNumber(q.subtotalAmount);
  const discountAmount = decimalToNumber(q.discountAmount);
  const taxAmount = decimalToNumber(q.taxAmount);
  const totalAmount = decimalToNumber(q.totalAmount);
  const marginAmount = decimalToNumber(q.marginAmount);
  const taxableAmount = Math.max(0, Number((subtotalAmount - discountAmount).toFixed(2)));
  const supplierCostTotal = Math.max(0, Number((subtotalAmount - marginAmount).toFixed(2)));
  const netProfit = Number((marginAmount - discountAmount).toFixed(2));
  const profitMarginPercent =
    taxableAmount > 0 ? Number(((netProfit / taxableAmount) * 100).toFixed(2)) : 0;

  const latestSnapshot = q.versions?.[0]?.snapshot || {};
  const comparisonGroupId = latestSnapshot.comparisonGroupId || null;
  const optionType = latestSnapshot.optionType || null;
  const optionTitle = latestSnapshot.optionTitle || q.optionLabel || 'Standard Option';
  const customerDescription = latestSnapshot.customerDescription || '';
  const selectedForGroup = Boolean(latestSnapshot.selectedForGroup);

  return {
    id: q.id,
    number: q.quotationNumber,
    comparisonGroupId,
    optionType,
    optionTitle,
    customerDescription,
    selectedForGroup,
    customerId: q.customerId,
    customerName: q.customer?.fullName || '—',
    customerCode: q.customer?.customerCode || '',
    tripId: q.tripId,
    tripCode: q.trip?.tripCode || '',
    itineraryId: q.itineraryId,
    destination: q.trip?.destination || '—',
    travelDate: dateToIsoDate(q.trip?.startDate),
    returnDate: dateToIsoDate(q.trip?.endDate),
    travellers: q.trip ? q.trip.adultsCount + q.trip.childrenCount : 0,
    supplierCostTotal,
    subtotalAmount,
    marginAmount,
    netProfit,
    profitMarginPercent,
    discountAmount,
    taxableAmount,
    taxAmount,
    totalAmount,
    currentVersion: q.currentVersion,
    versionCount: q.versions?.length || 1,
    status: QUOTATION_STATUS_TO_LABEL[q.status] || q.status,
    rawStatus: q.status,
    validUntil: dateToIsoDate(q.validUntil),
    createdDate: dateToIsoDate(q.createdAt),
    archivedAt: q.archivedAt ? q.archivedAt.toISOString() : null,
    isArchived: Boolean(q.archivedAt),
    inclusions: q.inclusions || [],
    exclusions: q.exclusions || [],
    termsNotes: q.termsNotes || '',
    // Latest pricing configuration for edit/revision prefill (internal only)
    pricingConfig: {
      taxRate: latestSnapshot.taxRate ?? null,
      taxInclusive: Boolean(latestSnapshot.taxInclusive),
      discountType: latestSnapshot.discountType || 'NONE',
      discountValue: latestSnapshot.discountValue ?? discountAmount,
      overallMargin: latestSnapshot.overallMargin ?? null,
      items: Array.isArray(latestSnapshot.items) ? latestSnapshot.items : null,
    },
    items: (q.items || []).map((item) => ({
      id: item.id,
      category: item.category,
      description: item.description,
      quantity: item.quantity,
      unitCost: decimalToNumber(item.unitCost),
      totalCost: decimalToNumber(item.totalCost),
    })),
    booking: q.bookings?.[0]
      ? { id: q.bookings[0].id, ref: q.bookings[0].bookingReference, status: q.bookings[0].status }
      : null,
  };
}

function buildVersionSnapshot({
  pricing,
  quotation,
  status = 'DRAFT',
  comparisonGroupId = null,
  optionType = null,
  optionTitle = null,
  customerDescription = '',
  selectedForGroup = false,
  inclusions = [],
  exclusions = [],
  termsNotes = null,
  validUntil = null,
  overallMargin = null,
  discountValue = null,
}) {
  const {
    sellingSubtotal,
    totalMarginBeforeDiscount,
    discountAmount,
    taxAmount,
    totalAmount,
    supplierCostTotal,
    taxableAmount,
    netProfit,
  } = pricing.decimals;

  return {
    pricingEngine: '5B.1',
    status,
    quotationNumber: quotation?.quotationNumber || null,
    optionLabel: quotation?.optionLabel || optionTitle || 'Standard Option',
    comparisonGroupId,
    optionType,
    optionTitle: optionTitle || quotation?.optionLabel || 'Standard Option',
    customerDescription: customerDescription || '',
    selectedForGroup: Boolean(selectedForGroup),
    customerName: quotation?.customer?.fullName || null,
    customerCode: quotation?.customer?.customerCode || null,
    destination: quotation?.trip?.destination || null,
    travelDate: dateToIsoDate(quotation?.trip?.startDate),
    returnDate: dateToIsoDate(quotation?.trip?.endDate),
    travellers: quotation?.trip
      ? quotation.trip.adultsCount + quotation.trip.childrenCount
      : 0,
    validUntil: validUntil ? dateToIsoDate(new Date(validUntil)) : dateToIsoDate(quotation?.validUntil),
    inclusions: Array.isArray(inclusions) ? inclusions : [],
    exclusions: Array.isArray(exclusions) ? exclusions : [],
    termsNotes: termsNotes ?? null,
    taxRate: pricing.taxRate,
    taxInclusive: pricing.taxInclusive,
    discountType: pricing.discountType,
    discountValue: discountValue !== null && discountValue !== undefined
      ? Number(discountValue)
      : Number(discountAmount.toString()),
    overallMargin: overallMargin !== null && overallMargin !== undefined
      ? Number(overallMargin)
      : null,
    supplierCostTotal: supplierCostTotal.toString(),
    subtotal: sellingSubtotal.toString(),
    margin: totalMarginBeforeDiscount.toString(),
    netProfit: netProfit.toString(),
    discount: discountAmount.toString(),
    taxableAmount: taxableAmount.toString(),
    tax: taxAmount.toString(),
    total: totalAmount.toString(),
    items: pricing.internal.items,
  };
}

async function generateUniqueQuotationNumber(tx) {
  const existing = await tx.quotation.findMany({
    select: { quotationNumber: true },
  });
  let maxSeq = 305;
  for (const row of existing) {
    const match = String(row.quotationNumber || '').match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `QT-2026-${String(maxSeq + 1).padStart(4, '0')}`;
}

export async function listQuotations({ archived = 'false' } = {}) {
  const mode = String(archived).toLowerCase();
  const where =
    mode === 'true' || mode === 'only'
      ? { archivedAt: { not: null } }
      : mode === 'all'
        ? {}
        : { archivedAt: null };

  const rows = await prisma.quotation.findMany({
    where,
    include: QUOTATION_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(formatQuotation);
}

export async function getQuotationById(id) {
  const row = await prisma.quotation.findUnique({ where: { id }, include: QUOTATION_INCLUDE });
  if (!row) throw new ApiError(404, 'Quotation not found');
  return formatQuotation(row);
}

export async function getCustomerQuotationById(id) {
  const formatted = await getQuotationById(id);
  return toCustomerSafeQuotation(formatted);
}

export async function createQuotation(payload) {
  const pricing = calculateQuotationPricing(payload);
  const {
    sellingSubtotal,
    totalMarginBeforeDiscount,
    discountAmount,
    taxAmount,
    totalAmount,
    supplierCostTotal,
    taxableAmount,
    netProfit,
  } = pricing.decimals;

  const computedDbItems = pricing.items.map((item) => ({
    category: item.category,
    description: item.description,
    quantity: item.effectiveUnits,
    unitCost: item.supplierCostPerUnit,
    totalCost: item.supplierCostTotal,
  }));

  const created = await prisma.$transaction(async (tx) => {
    const uniqueNumber = await generateUniqueQuotationNumber(tx);
    const qt = await tx.quotation.create({
      data: {
        quotationNumber: uniqueNumber,
        optionLabel: payload.optionLabel || 'Standard Option',
        status: 'DRAFT',
        subtotalAmount: sellingSubtotal,
        marginAmount: totalMarginBeforeDiscount,
        discountAmount,
        taxAmount,
        totalAmount,
        validUntil: payload.validUntil ? new Date(payload.validUntil) : null,
        inclusions: payload.inclusions || [],
        exclusions: payload.exclusions || [],
        termsNotes: payload.termsNotes || null,
        customerId: payload.customerId,
        tripId: payload.tripId,
        itineraryId: payload.itineraryId || null,
        items: { create: computedDbItems },
      },
      include: QUOTATION_INCLUDE,
    });

    await tx.quotationVersion.create({
      data: {
        quotationId: qt.id,
        versionNumber: 1,
        totalAmount,
        snapshot: buildVersionSnapshot({
          pricing,
          quotation: qt,
          status: 'DRAFT',
          optionTitle: qt.optionLabel,
          inclusions: qt.inclusions,
          exclusions: qt.exclusions,
          termsNotes: qt.termsNotes,
          validUntil: payload.validUntil,
          overallMargin: payload.marginAmount ?? null,
          discountValue: payload.discountValue ?? null,
        }),
        changeNote: 'Initial quotation created',
      },
    });

    await tx.activity.create({
      data: {
        type: 'quotation',
        title: 'Quotation generated',
        detail: `${qt.quotationNumber} — ₹${totalAmount.toString()}`,
        entityType: 'Quotation',
        entityId: qt.id,
        customerId: qt.customerId,
      },
    });

    return tx.quotation.findUnique({ where: { id: qt.id }, include: QUOTATION_INCLUDE });
  });

  return formatQuotation(created);
}

export async function updateQuotationStatus(id, nextStatusInput) {
  const nextStatus = normalizeEnumInput(nextStatusInput, LABEL_TO_QUOTATION_STATUS, null);
  if (!nextStatus) {
    throw new ApiError(400, `Invalid quotation status: ${nextStatusInput}`);
  }
  const existing = await prisma.quotation.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Quotation not found');

  if (existing.status !== nextStatus) {
    const allowed = QUOTATION_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new ApiError(400, `Cannot transition quotation from ${existing.status} to ${nextStatus}.`);
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.quotation.update({
      where: { id },
      data: { status: nextStatus },
      include: QUOTATION_INCLUDE,
    });

    // Stamp the status onto the latest QuotationVersion snapshot so revision history stays accurate
    const latestVer = await tx.quotationVersion.findFirst({
      where: { quotationId: id },
      orderBy: { versionNumber: 'desc' },
    });
    if (latestVer) {
      await tx.quotationVersion.update({
        where: { id: latestVer.id },
        data: {
          snapshot: {
            ...(latestVer.snapshot || {}),
            status: nextStatus,
          },
        },
      });
    }

    await tx.auditLog.create({
      data: {
        entityType: 'Quotation',
        entityId: id,
        action: `QUOTATION_${nextStatus}`,
        changes: { from: existing.status, to: nextStatus, version: existing.currentVersion },
      },
    });

    return tx.quotation.findUnique({ where: { id }, include: QUOTATION_INCLUDE });
  });

  return formatQuotation(updated);
}

/**
 * Duplicate-proof transactional conversion from Approved Quotation -> Booking.
 */
export async function convertQuotationToBooking(quotationId, { notes = '' } = {}) {
  return prisma.$transaction(async (tx) => {
    const quotation = await tx.quotation.findUnique({
      where: { id: quotationId },
      include: {
        customer: { include: { travellers: true } },
        trip: true,
        bookings: true,
      },
    });
    if (!quotation) throw new ApiError(404, 'Quotation not found');
    if (quotation.status !== 'APPROVED') {
      throw new ApiError(400, `Only APPROVED quotations can be converted to bookings (current: ${quotation.status}).`);
    }
    if (quotation.bookings.length > 0) {
      throw new ApiError(409, `Quotation already converted to booking ${quotation.bookings[0].bookingReference}.`);
    }

    // Group-level guard: prevent converting multiple alternatives in the same Budget/Comfort/Premium group
    const latestVer = await tx.quotationVersion.findFirst({
      where: { quotationId: quotation.id },
      orderBy: { versionNumber: 'desc' },
    });
    const groupId = latestVer?.snapshot?.comparisonGroupId || null;
    if (groupId) {
      const siblingVersions = await tx.quotationVersion.findMany({
        where: {
          quotationId: { not: quotation.id },
        },
        include: {
          quotation: {
            include: { bookings: { select: { bookingReference: true } } },
          },
        },
      });
      const bookedSibling = siblingVersions.find(
        (sv) =>
          sv.snapshot?.comparisonGroupId === groupId &&
          sv.quotation?.bookings?.length > 0
      );
      if (bookedSibling) {
        throw new ApiError(
          409,
          `Another alternative (${bookedSibling.quotation.optionLabel || bookedSibling.quotation.quotationNumber}) in this comparison group has already been converted to booking ${bookedSibling.quotation.bookings[0].bookingReference}.`
        );
      }
    }

    const bkCount = await tx.booking.count();
    const bookingReference = `PVB-2026-${String(185 + bkCount).padStart(4, '0')}`;

    const booking = await tx.booking.create({
      data: {
        bookingReference,
        status: 'CONFIRMED',
        totalAmount: quotation.totalAmount,
        confirmedAt: new Date(),
        notes: notes || `Converted from approved quotation ${quotation.quotationNumber}.`,
        customerId: quotation.customerId,
        tripId: quotation.tripId,
        quotationId: quotation.id,
      },
    });

    // Attach customer travellers to booking
    if (quotation.customer.travellers.length > 0) {
      await tx.bookingTraveller.createMany({
        data: quotation.customer.travellers.map((t, idx) => ({
          bookingId: booking.id,
          travellerId: t.id,
          isPrimary: idx === 0,
        })),
      });
    }

    await tx.bookingStatusHistory.create({
      data: {
        bookingId: booking.id,
        fromStatus: null,
        toStatus: 'CONFIRMED',
        note: `Converted from ${quotation.quotationNumber}`,
      },
    });

    await tx.trip.update({
      where: { id: quotation.tripId },
      data: { status: 'CONFIRMED' },
    });

    // Seed initial operational readiness checklist
    await tx.operationalTask.createMany({
      data: [
        { bookingId: booking.id, label: 'Confirm hotel reservation & voucher number', sortOrder: 1 },
        { bookingId: booking.id, label: 'Assign vehicle & driver details', sortOrder: 2 },
        { bookingId: booking.id, label: 'Verify traveller ID proofs', sortOrder: 3 },
        { bookingId: booking.id, label: 'Collect remaining balance before departure', sortOrder: 4 },
        { bookingId: booking.id, label: 'Share final travel pack & vouchers', sortOrder: 5 },
      ],
    });

    await tx.activity.create({
      data: {
        type: 'booking',
        title: 'Quotation converted to booking',
        detail: `${quotation.quotationNumber} → ${bookingReference} (₹${quotation.totalAmount.toString()})`,
        entityType: 'Booking',
        entityId: booking.id,
        customerId: quotation.customerId,
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Booking',
        entityId: booking.id,
        action: 'BOOKING_CREATED_FROM_QUOTATION',
        changes: {
          quotationId: quotation.id,
          quotationNumber: quotation.quotationNumber,
          totalAmount: quotation.totalAmount.toString(),
        },
      },
    });

    return {
      id: booking.id,
      bookingReference: booking.bookingReference,
      status: booking.status,
      totalAmount: decimalToNumber(booking.totalAmount),
      quotationNumber: quotation.quotationNumber,
      customerId: booking.customerId,
      tripId: booking.tripId,
    };
  });
}

// =========================================================================
// Phase 5B.3 — Budget, Comfort & Premium Quotation Alternatives
// Uses shared `comparisonGroupId` in QuotationVersion.snapshot (zero migration)
// =========================================================================

const OPTION_ORDER = { BUDGET: 1, COMFORT: 2, PREMIUM: 3 };

function sortAlternatives(list) {
  return [...list].sort(
    (a, b) => (OPTION_ORDER[a.optionType] || 99) - (OPTION_ORDER[b.optionType] || 99)
  );
}

export async function createQuotationAlternatives(payload) {
  const { customerId, tripId, itineraryId, validUntil, options } = payload;
  if (!Array.isArray(options) || options.length !== 3) {
    throw new ApiError(400, 'Three-option quotation requires exactly 3 alternatives (BUDGET, COMFORT, PREMIUM).');
  }

  const groupId = crypto.randomUUID();
  const baseCount = await prisma.quotation.count();

  // Calculate ALL 3 alternatives independently via the authoritative pricing engine before writing
  const computedOptions = options.map((opt) => ({
    opt,
    pricing: calculateQuotationPricing(opt),
  }));

  const createdList = await prisma.$transaction(async (tx) => {
    const results = [];

    for (let i = 0; i < computedOptions.length; i += 1) {
      const { opt, pricing } = computedOptions[i];
      const optionType = String(opt.optionType || ['BUDGET', 'COMFORT', 'PREMIUM'][i]).toUpperCase();
      const quotationNumber = `QT-2026-${String(306 + baseCount + i).padStart(4, '0')}`;

      const {
        sellingSubtotal,
        totalMarginBeforeDiscount,
        discountAmount,
        taxAmount,
        totalAmount,
        supplierCostTotal,
        taxableAmount,
        netProfit,
      } = pricing.decimals;

      const computedDbItems = pricing.items.map((item) => ({
        category: item.category,
        description: item.description,
        quantity: item.effectiveUnits,
        unitCost: item.supplierCostPerUnit,
        totalCost: item.supplierCostTotal,
      }));

      const qt = await tx.quotation.create({
        data: {
          quotationNumber,
          optionLabel: optionType,
          status: 'DRAFT',
          subtotalAmount: sellingSubtotal,
          marginAmount: totalMarginBeforeDiscount,
          discountAmount,
          taxAmount,
          totalAmount,
          validUntil: validUntil ? new Date(validUntil) : null,
          inclusions: opt.inclusions || [],
          exclusions: opt.exclusions || [],
          termsNotes: opt.termsNotes || null,
          customerId,
          tripId,
          itineraryId: itineraryId || null,
          items: { create: computedDbItems },
        },
        include: QUOTATION_INCLUDE,
      });

      await tx.quotationVersion.create({
        data: {
          quotationId: qt.id,
          versionNumber: 1,
          totalAmount,
          snapshot: {
            pricingEngine: '5B.1',
            comparisonGroupId: groupId,
            optionType,
            optionTitle: opt.optionTitle || `${optionType} Package`,
            customerDescription: opt.customerDescription || '',
            selectedForGroup: false,
            taxRate: pricing.taxRate,
            taxInclusive: pricing.taxInclusive,
            discountType: pricing.discountType,
            supplierCostTotal: supplierCostTotal.toString(),
            subtotal: sellingSubtotal.toString(),
            margin: totalMarginBeforeDiscount.toString(),
            netProfit: netProfit.toString(),
            discount: discountAmount.toString(),
            taxableAmount: taxableAmount.toString(),
            tax: taxAmount.toString(),
            total: totalAmount.toString(),
            items: pricing.internal.items,
          },
          changeNote: `Created as ${optionType} alternative in comparison group`,
        },
      });

      results.push(qt);
    }

    await tx.activity.create({
      data: {
        type: 'quotation',
        title: '3-option quotation created',
        detail: `Budget, Comfort & Premium alternatives created (${results.map((r) => r.quotationNumber).join(', ')})`,
        entityType: 'QuotationGroup',
        entityId: groupId,
        customerId,
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'QuotationGroup',
        entityId: groupId,
        action: 'QUOTATION_GROUP_CREATED',
        changes: {
          quotationIds: results.map((r) => r.id),
          quotationNumbers: results.map((r) => r.quotationNumber),
        },
      },
    });

    // Re-fetch with latest version snapshot attached
    return Promise.all(
      results.map((r) =>
        tx.quotation.findUnique({ where: { id: r.id }, include: QUOTATION_INCLUDE })
      )
    );
  }, { timeout: 15000 });

  return {
    groupId,
    alternatives: sortAlternatives(createdList.map(formatQuotation)),
  };
}

export async function getQuotationGroup(groupId) {
  const all = await prisma.quotation.findMany({
    include: QUOTATION_INCLUDE,
    orderBy: { createdAt: 'asc' },
  });
  const matching = all
    .map(formatQuotation)
    .filter((q) => q.comparisonGroupId === groupId);

  if (matching.length === 0) {
    throw new ApiError(404, 'Quotation comparison group not found.');
  }

  const ordered = sortAlternatives(matching);
  const selected = ordered.find((q) => q.selectedForGroup) || null;
  const booked = ordered.find((q) => Boolean(q.booking)) || null;

  return {
    groupId,
    customerId: ordered[0].customerId,
    customerName: ordered[0].customerName,
    destination: ordered[0].destination,
    travelDate: ordered[0].travelDate,
    returnDate: ordered[0].returnDate,
    travellers: ordered[0].travellers,
    validUntil: ordered[0].validUntil,
    selectedQuotationId: selected?.id || null,
    selectedOptionType: selected?.optionType || null,
    bookedQuotationId: booked?.id || null,
    alternatives: ordered,
  };
}

export async function getCustomerQuotationGroup(groupId) {
  const group = await getQuotationGroup(groupId);
  return {
    groupId: group.groupId,
    customerName: group.customerName,
    destination: group.destination,
    travelDate: group.travelDate,
    returnDate: group.returnDate,
    travellers: group.travellers,
    validUntil: group.validUntil,
    selectedQuotationId: group.selectedQuotationId,
    selectedOptionType: group.selectedOptionType,
    bookedQuotationId: group.bookedQuotationId,
    alternatives: group.alternatives.map((alt) => ({
      ...toCustomerSafeQuotation(alt),
      comparisonGroupId: alt.comparisonGroupId,
      optionType: alt.optionType,
      optionTitle: alt.optionTitle,
      customerDescription: alt.customerDescription,
      selectedForGroup: alt.selectedForGroup,
      booking: alt.booking,
    })),
  };
}

export async function selectGroupOption(groupId, quotationId) {
  const group = await getQuotationGroup(groupId);
  const target = group.alternatives.find((q) => q.id === quotationId);
  if (!target) {
    throw new ApiError(404, 'Quotation does not belong to this comparison group.');
  }
  if (group.bookedQuotationId && group.bookedQuotationId !== quotationId) {
    throw new ApiError(409, 'Another option in this group has already been booked.');
  }

  await prisma.$transaction(async (tx) => {
    for (const alt of group.alternatives) {
      const latestVer = await tx.quotationVersion.findFirst({
        where: { quotationId: alt.id },
        orderBy: { versionNumber: 'desc' },
      });
      if (!latestVer) continue;
      const nextSnapshot = {
        ...(latestVer.snapshot || {}),
        selectedForGroup: alt.id === quotationId,
      };
      await tx.quotationVersion.update({
        where: { id: latestVer.id },
        data: { snapshot: nextSnapshot },
      });
    }

    await tx.auditLog.create({
      data: {
        entityType: 'QuotationGroup',
        entityId: groupId,
        action: 'QUOTATION_OPTION_SELECTED',
        changes: {
          selectedQuotationId: quotationId,
          optionType: target.optionType,
          quotationNumber: target.number,
        },
      },
    });
  });

  return getQuotationGroup(groupId);
}

// =========================================================================
// Phase 5B.5 — Draft Editing, Immutable Revision History & Duplication
// =========================================================================

/**
 * Edit a DRAFT quotation in place. Strictly blocked for SENT, VIEWED,
 * APPROVED, or booked quotations so sent/approved history is never overwritten.
 */
export async function updateDraftQuotation(id, payload) {
  const existing = await prisma.quotation.findUnique({
    where: { id },
    include: {
      bookings: { select: { id: true, bookingReference: true } },
      versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
    },
  });
  if (!existing) throw new ApiError(404, 'Quotation not found');

  if (existing.bookings.length > 0) {
    throw new ApiError(
      409,
      `Quotation is already linked to booking ${existing.bookings[0].bookingReference} and cannot be edited directly.`
    );
  }
  if (existing.status !== 'DRAFT') {
    throw new ApiError(
      409,
      `Only DRAFT quotations can be edited directly (current status: ${existing.status}). Use Create Revision to preserve the previous version.`
    );
  }

  const pricing = calculateQuotationPricing(payload);
  const { sellingSubtotal, totalMarginBeforeDiscount, discountAmount, taxAmount, totalAmount } =
    pricing.decimals;

  const computedDbItems = pricing.items.map((item) => ({
    category: item.category,
    description: item.description,
    quantity: item.effectiveUnits,
    unitCost: item.supplierCostPerUnit,
    totalCost: item.supplierCostTotal,
  }));

  const latestVer = existing.versions[0];
  const prevSnap = latestVer?.snapshot || {};

  const updated = await prisma.$transaction(async (tx) => {
    await tx.quotationItem.deleteMany({ where: { quotationId: id } });

    const qt = await tx.quotation.update({
      where: { id },
      data: {
        optionLabel: payload.optionLabel ?? existing.optionLabel,
        subtotalAmount: sellingSubtotal,
        marginAmount: totalMarginBeforeDiscount,
        discountAmount,
        taxAmount,
        totalAmount,
        validUntil:
          payload.validUntil !== undefined
            ? payload.validUntil
              ? new Date(payload.validUntil)
              : null
            : existing.validUntil,
        inclusions: payload.inclusions ?? existing.inclusions,
        exclusions: payload.exclusions ?? existing.exclusions,
        termsNotes: payload.termsNotes !== undefined ? payload.termsNotes : existing.termsNotes,
        itineraryId:
          payload.itineraryId !== undefined ? payload.itineraryId || null : existing.itineraryId,
        items: { create: computedDbItems },
      },
      include: QUOTATION_INCLUDE,
    });

    const newSnapshot = buildVersionSnapshot({
      pricing,
      quotation: qt,
      status: 'DRAFT',
      comparisonGroupId: prevSnap.comparisonGroupId || null,
      optionType: prevSnap.optionType || null,
      optionTitle: payload.optionTitle || qt.optionLabel || prevSnap.optionTitle,
      customerDescription:
        payload.customerDescription !== undefined
          ? payload.customerDescription
          : prevSnap.customerDescription || '',
      selectedForGroup: Boolean(prevSnap.selectedForGroup),
      inclusions: qt.inclusions,
      exclusions: qt.exclusions,
      termsNotes: qt.termsNotes,
      validUntil: payload.validUntil !== undefined ? payload.validUntil : qt.validUntil,
      overallMargin: payload.marginAmount ?? null,
      discountValue: payload.discountValue ?? null,
    });

    if (latestVer) {
      await tx.quotationVersion.update({
        where: { id: latestVer.id },
        data: {
          totalAmount,
          snapshot: newSnapshot,
          changeNote: payload.changeNote || latestVer.changeNote || 'Draft updated',
        },
      });
    } else {
      await tx.quotationVersion.create({
        data: {
          quotationId: qt.id,
          versionNumber: qt.currentVersion,
          totalAmount,
          snapshot: newSnapshot,
          changeNote: payload.changeNote || 'Draft updated',
        },
      });
    }

    await tx.auditLog.create({
      data: {
        entityType: 'Quotation',
        entityId: qt.id,
        action: 'QUOTATION_DRAFT_UPDATED',
        changes: {
          version: qt.currentVersion,
          previousTotal: existing.totalAmount.toString(),
          newTotal: totalAmount.toString(),
        },
      },
    });

    return tx.quotation.findUnique({ where: { id: qt.id }, include: QUOTATION_INCLUDE });
  });

  return formatQuotation(updated);
}

/**
 * Create a new immutable revision for a SENT, VIEWED, or unbooked APPROVED quotation.
 * The previous QuotationVersion snapshot is NEVER modified or overwritten.
 * The new revision starts in DRAFT status and requires explicit re-send / re-approval.
 */
export async function createQuotationRevision(id, payload) {
  const existing = await prisma.quotation.findUnique({
    where: { id },
    include: {
      bookings: { select: { id: true, bookingReference: true } },
      versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
    },
  });
  if (!existing) throw new ApiError(404, 'Quotation not found');

  if (existing.bookings.length > 0) {
    throw new ApiError(
      409,
      `Quotation has already been converted to booking ${existing.bookings[0].bookingReference}. Create a duplicate quotation instead so the historical booked amount remains protected.`
    );
  }

  const pricing = calculateQuotationPricing(payload);
  const { sellingSubtotal, totalMarginBeforeDiscount, discountAmount, taxAmount, totalAmount } =
    pricing.decimals;

  const computedDbItems = pricing.items.map((item) => ({
    category: item.category,
    description: item.description,
    quantity: item.effectiveUnits,
    unitCost: item.supplierCostPerUnit,
    totalCost: item.supplierCostTotal,
  }));

  const prevVer = existing.versions[0];
  const prevSnap = prevVer?.snapshot || {};
  const nextVersionNumber = (existing.currentVersion || prevVer?.versionNumber || 1) + 1;

  const updated = await prisma.$transaction(async (tx) => {
    // Freeze previous version status inside its snapshot if not yet stamped
    if (prevVer && !prevSnap.status) {
      await tx.quotationVersion.update({
        where: { id: prevVer.id },
        data: { snapshot: { ...prevSnap, status: existing.status } },
      });
    }

    await tx.quotationItem.deleteMany({ where: { quotationId: id } });

    const qt = await tx.quotation.update({
      where: { id },
      data: {
        optionLabel: payload.optionLabel ?? existing.optionLabel,
        currentVersion: nextVersionNumber,
        status: 'DRAFT',
        subtotalAmount: sellingSubtotal,
        marginAmount: totalMarginBeforeDiscount,
        discountAmount,
        taxAmount,
        totalAmount,
        validUntil:
          payload.validUntil !== undefined
            ? payload.validUntil
              ? new Date(payload.validUntil)
              : null
            : existing.validUntil,
        inclusions: payload.inclusions ?? existing.inclusions,
        exclusions: payload.exclusions ?? existing.exclusions,
        termsNotes: payload.termsNotes !== undefined ? payload.termsNotes : existing.termsNotes,
        itineraryId:
          payload.itineraryId !== undefined ? payload.itineraryId || null : existing.itineraryId,
        items: { create: computedDbItems },
      },
      include: QUOTATION_INCLUDE,
    });

    await tx.quotationVersion.create({
      data: {
        quotationId: qt.id,
        versionNumber: nextVersionNumber,
        totalAmount,
        snapshot: buildVersionSnapshot({
          pricing,
          quotation: qt,
          status: 'DRAFT',
          comparisonGroupId: prevSnap.comparisonGroupId || null,
          optionType: prevSnap.optionType || null,
          optionTitle: payload.optionTitle || qt.optionLabel || prevSnap.optionTitle,
          customerDescription:
            payload.customerDescription !== undefined
              ? payload.customerDescription
              : prevSnap.customerDescription || '',
          selectedForGroup: Boolean(prevSnap.selectedForGroup),
          inclusions: qt.inclusions,
          exclusions: qt.exclusions,
          termsNotes: qt.termsNotes,
          validUntil: payload.validUntil !== undefined ? payload.validUntil : qt.validUntil,
          overallMargin: payload.marginAmount ?? null,
          discountValue: payload.discountValue ?? null,
        }),
        changeNote:
          payload.changeNote ||
          `Revision ${nextVersionNumber} created from v${nextVersionNumber - 1} (${existing.status})`,
      },
    });

    await tx.activity.create({
      data: {
        type: 'quotation',
        title: `Quotation revision v${nextVersionNumber} created`,
        detail: `${qt.quotationNumber} v${nextVersionNumber} (Draft) — ₹${totalAmount.toString()}`,
        entityType: 'Quotation',
        entityId: qt.id,
        customerId: qt.customerId,
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Quotation',
        entityId: qt.id,
        action: 'QUOTATION_REVISION_CREATED',
        changes: {
          previousVersion: nextVersionNumber - 1,
          previousStatus: existing.status,
          newVersion: nextVersionNumber,
          previousTotal: existing.totalAmount.toString(),
          newTotal: totalAmount.toString(),
        },
      },
    });

    return tx.quotation.findUnique({ where: { id: qt.id }, include: QUOTATION_INCLUDE });
  });

  return formatQuotation(updated);
}

function formatRevisionSummary(ver, quotation) {
  const snap = ver.snapshot || {};
  const rawStatus = snap.status || (ver.versionNumber === quotation.currentVersion ? quotation.status : 'SUPERSEDED');
  return {
    id: ver.id,
    quotationId: ver.quotationId,
    quotationNumber: snap.quotationNumber || quotation.quotationNumber,
    versionNumber: ver.versionNumber,
    status: QUOTATION_STATUS_TO_LABEL[rawStatus] || rawStatus,
    rawStatus,
    totalAmount: decimalToNumber(ver.totalAmount),
    subtotalAmount: Number(snap.subtotal ?? ver.totalAmount ?? 0),
    discountAmount: Number(snap.discount ?? 0),
    taxAmount: Number(snap.tax ?? 0),
    changeNote: ver.changeNote || '',
    createdAt: ver.createdAt,
  };
}

export async function getQuotationRevisions(id) {
  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: { versions: { orderBy: { versionNumber: 'desc' } } },
  });
  if (!quotation) throw new ApiError(404, 'Quotation not found');

  return quotation.versions.map((v) => formatRevisionSummary(v, quotation));
}

export async function getQuotationRevision(id, versionNumber) {
  const vNum = Number(versionNumber);
  if (!Number.isInteger(vNum) || vNum < 1) {
    throw new ApiError(400, 'Invalid revision version number');
  }
  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, fullName: true, customerCode: true } },
      trip: { select: { id: true, destination: true, startDate: true, endDate: true, adultsCount: true, childrenCount: true } },
    },
  });
  if (!quotation) throw new ApiError(404, 'Quotation not found');

  const ver = await prisma.quotationVersion.findUnique({
    where: { quotationId_versionNumber: { quotationId: id, versionNumber: vNum } },
  });
  if (!ver) throw new ApiError(404, `Revision v${vNum} not found for quotation ${quotation.quotationNumber}`);

  return {
    ...formatRevisionSummary(ver, quotation),
    snapshot: ver.snapshot,
  };
}

/**
 * Customer-safe projection strictly from a historical QuotationVersion snapshot.
 * NEVER leaks supplier cost, internal margin, net profit, or internal notes.
 */
export async function getCustomerQuotationRevision(id, versionNumber) {
  const vNum = Number(versionNumber);
  if (!Number.isInteger(vNum) || vNum < 1) {
    throw new ApiError(400, 'Invalid revision version number');
  }
  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: {
      customer: { select: { fullName: true, customerCode: true } },
      trip: { select: { destination: true, startDate: true, endDate: true, adultsCount: true, childrenCount: true } },
    },
  });
  if (!quotation) throw new ApiError(404, 'Quotation not found');

  const ver = await prisma.quotationVersion.findUnique({
    where: { quotationId_versionNumber: { quotationId: id, versionNumber: vNum } },
  });
  if (!ver) throw new ApiError(404, `Revision v${vNum} not found`);

  const snap = ver.snapshot || {};
  const rawStatus = snap.status || 'DRAFT';
  const subtotalAmount = Number(snap.subtotal ?? ver.totalAmount ?? 0);
  const discountAmount = Number(snap.discount ?? 0);
  const taxableAmount = Number(snap.taxableAmount ?? Math.max(0, subtotalAmount - discountAmount));
  const taxAmount = Number(snap.tax ?? 0);
  const totalAmount = Number(snap.total ?? decimalToNumber(ver.totalAmount));

  return {
    id: quotation.id,
    number: snap.quotationNumber || quotation.quotationNumber,
    versionNumber: ver.versionNumber,
    optionTitle: snap.optionTitle || quotation.optionLabel || 'Standard Option',
    customerDescription: snap.customerDescription || '',
    customerName: snap.customerName || quotation.customer?.fullName || '—',
    customerCode: snap.customerCode || quotation.customer?.customerCode || '',
    destination: snap.destination || quotation.trip?.destination || '—',
    travelDate: snap.travelDate || dateToIsoDate(quotation.trip?.startDate),
    returnDate: snap.returnDate || dateToIsoDate(quotation.trip?.endDate),
    travellers:
      snap.travellers ??
      (quotation.trip ? quotation.trip.adultsCount + quotation.trip.childrenCount : 0),
    validUntil: snap.validUntil || dateToIsoDate(quotation.validUntil),
    createdDate: dateToIsoDate(ver.createdAt),
    status: QUOTATION_STATUS_TO_LABEL[rawStatus] || rawStatus,
    subtotalAmount,
    discountAmount,
    taxableAmount,
    taxAmount,
    totalAmount,
    inclusions: Array.isArray(snap.inclusions) ? snap.inclusions : quotation.inclusions || [],
    exclusions: Array.isArray(snap.exclusions) ? snap.exclusions : quotation.exclusions || [],
    // Customer-safe line items only (NO supplierCost, NO margin, NO internalNotes)
    items: Array.isArray(snap.items)
      ? snap.items.map((item, idx) => ({
          id: `${ver.id}-${idx}`,
          category: item.category || 'Service',
          description: item.description || '',
          quantity: Number(item.effectiveUnits ?? item.quantity ?? 1),
        }))
      : [],
    itineraryId: quotation.itineraryId,
  };
}

/**
 * Rebuild a pricing payload from a QuotationVersion snapshot (or fallback QuotationItem rows)
 * for duplication or cloning.
 */
function snapshotToPricingPayload(quotation, latestSnapshot) {
  if (Array.isArray(latestSnapshot?.items) && latestSnapshot.items.length > 0) {
    return {
      marginAmount: latestSnapshot.overallMargin ?? 0,
      discountType: latestSnapshot.discountType || 'NONE',
      discountValue: latestSnapshot.discountValue ?? Number(latestSnapshot.discount ?? 0),
      taxRate: latestSnapshot.taxRate ?? null,
      taxInclusive: Boolean(latestSnapshot.taxInclusive),
      items: latestSnapshot.items.map((item) => ({
        category: item.category || 'Other Services',
        description: item.description || 'Service Item',
        unitType: item.unitType || 'FIXED_PACKAGE',
        quantity: Number(item.quantity || 1),
        multiplier: Number(item.multiplier || 1),
        supplierCostPerUnit: Number(item.supplierCostPerUnit ?? item.unitCost ?? 0),
        markupType: item.markupType || 'NONE',
        markupValue: Number(item.markupValue ?? 0),
        ...(item.markupType === 'MANUAL' && item.sellingPriceTotal !== undefined
          ? { manualSellingPrice: Number(item.sellingPriceTotal) }
          : {}),
        isTaxable: item.isTaxable !== false,
      })),
    };
  }

  return {
    marginAmount: decimalToNumber(quotation.marginAmount),
    discountType: decimalToNumber(quotation.discountAmount) > 0 ? 'FIXED' : 'NONE',
    discountValue: decimalToNumber(quotation.discountAmount),
    taxRate: null,
    taxAmount: decimalToNumber(quotation.taxAmount),
    taxInclusive: false,
    items: (quotation.items || []).map((item) => ({
      category: item.category || 'Other Services',
      description: item.description || 'Service Item',
      quantity: Math.max(1, Number(item.quantity || 1)),
      multiplier: 1,
      supplierCostPerUnit: decimalToNumber(item.unitCost),
      markupType: 'NONE',
      markupValue: 0,
      isTaxable: true,
    })),
  };
}

/**
 * Duplicate a single quotation into a brand-new DRAFT quotation with a unique reference.
 * NEVER copies bookings, payments, invoices, approval history, or comparison selection state.
 */
export async function duplicateQuotation(id, overrides = {}) {
  const source = await prisma.quotation.findUnique({
    where: { id },
    include: QUOTATION_INCLUDE,
  });
  if (!source) throw new ApiError(404, 'Quotation not found');

  const latestSnap = source.versions?.[0]?.snapshot || {};
  const pricingPayload = snapshotToPricingPayload(source, latestSnap);
  const pricing = calculateQuotationPricing(pricingPayload);
  const { sellingSubtotal, totalMarginBeforeDiscount, discountAmount, taxAmount, totalAmount } =
    pricing.decimals;

  const computedDbItems = pricing.items.map((item) => ({
    category: item.category,
    description: item.description,
    quantity: item.effectiveUnits,
    unitCost: item.supplierCostPerUnit,
    totalCost: item.supplierCostTotal,
  }));

  const targetCustomerId = overrides.customerId || source.customerId;
  const targetTripId = overrides.tripId || source.tripId;
  const targetItineraryId =
    overrides.itineraryId !== undefined ? overrides.itineraryId || null : source.itineraryId;

  const created = await prisma.$transaction(async (tx) => {
    const newNumber = await generateUniqueQuotationNumber(tx);
    const qt = await tx.quotation.create({
      data: {
        quotationNumber: newNumber,
        optionLabel: overrides.optionLabel || source.optionLabel || 'Standard Option',
        currentVersion: 1,
        status: 'DRAFT',
        subtotalAmount: sellingSubtotal,
        marginAmount: totalMarginBeforeDiscount,
        discountAmount,
        taxAmount,
        totalAmount,
        validUntil: overrides.validUntil ? new Date(overrides.validUntil) : source.validUntil,
        inclusions: source.inclusions || [],
        exclusions: source.exclusions || [],
        termsNotes: source.termsNotes || null,
        customerId: targetCustomerId,
        tripId: targetTripId,
        itineraryId: targetItineraryId,
        items: { create: computedDbItems },
      },
      include: QUOTATION_INCLUDE,
    });

    await tx.quotationVersion.create({
      data: {
        quotationId: qt.id,
        versionNumber: 1,
        totalAmount,
        snapshot: buildVersionSnapshot({
          pricing,
          quotation: qt,
          status: 'DRAFT',
          comparisonGroupId: null, // Never copy comparison group membership
          optionType: null,
          optionTitle: qt.optionLabel,
          customerDescription: latestSnap.customerDescription || '',
          selectedForGroup: false,
          inclusions: qt.inclusions,
          exclusions: qt.exclusions,
          termsNotes: qt.termsNotes,
          validUntil: overrides.validUntil || source.validUntil,
          overallMargin: pricingPayload.marginAmount ?? null,
          discountValue: pricingPayload.discountValue ?? null,
        }),
        changeNote: `Duplicated from ${source.quotationNumber} (v${source.currentVersion})`,
      },
    });

    await tx.activity.create({
      data: {
        type: 'quotation',
        title: 'Quotation duplicated',
        detail: `${source.quotationNumber} → ${newNumber} (Draft)`,
        entityType: 'Quotation',
        entityId: qt.id,
        customerId: targetCustomerId,
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Quotation',
        entityId: qt.id,
        action: 'QUOTATION_DUPLICATED',
        changes: {
          sourceQuotationId: source.id,
          sourceQuotationNumber: source.quotationNumber,
          newQuotationNumber: newNumber,
        },
      },
    });

    return tx.quotation.findUnique({ where: { id: qt.id }, include: QUOTATION_INCLUDE });
  });

  return formatQuotation(created);
}

/**
 * Duplicate a complete 3-option comparison group into a brand-new group with
 * 3 independent DRAFT alternatives and zero copied bookings/selection state.
 */
export async function duplicateQuotationGroup(groupId, overrides = {}) {
  const all = await prisma.quotation.findMany({
    include: QUOTATION_INCLUDE,
    orderBy: { createdAt: 'asc' },
  });
  const sources = all.filter((q) => q.versions?.[0]?.snapshot?.comparisonGroupId === groupId);
  if (sources.length === 0) {
    throw new ApiError(404, 'Quotation comparison group not found.');
  }

  const orderedSources = [...sources].sort(
    (a, b) =>
      (OPTION_ORDER[a.versions?.[0]?.snapshot?.optionType] || 99) -
      (OPTION_ORDER[b.versions?.[0]?.snapshot?.optionType] || 99)
  );

  const newGroupId = crypto.randomUUID();
  const targetCustomerId = overrides.customerId || orderedSources[0].customerId;
  const targetTripId = overrides.tripId || orderedSources[0].tripId;
  const targetItineraryId =
    overrides.itineraryId !== undefined ? overrides.itineraryId || null : orderedSources[0].itineraryId;

  const createdList = await prisma.$transaction(async (tx) => {
    const results = [];
    for (const source of orderedSources) {
      const latestSnap = source.versions?.[0]?.snapshot || {};
      const pricingPayload = snapshotToPricingPayload(source, latestSnap);
      const pricing = calculateQuotationPricing(pricingPayload);
      const { sellingSubtotal, totalMarginBeforeDiscount, discountAmount, taxAmount, totalAmount } =
        pricing.decimals;

      const computedDbItems = pricing.items.map((item) => ({
        category: item.category,
        description: item.description,
        quantity: item.effectiveUnits,
        unitCost: item.supplierCostPerUnit,
        totalCost: item.supplierCostTotal,
      }));

      const newNumber = await generateUniqueQuotationNumber(tx);
      const optionType = latestSnap.optionType || source.optionLabel || 'STANDARD';

      const qt = await tx.quotation.create({
        data: {
          quotationNumber: newNumber,
          optionLabel: optionType,
          currentVersion: 1,
          status: 'DRAFT',
          subtotalAmount: sellingSubtotal,
          marginAmount: totalMarginBeforeDiscount,
          discountAmount,
          taxAmount,
          totalAmount,
          validUntil: overrides.validUntil ? new Date(overrides.validUntil) : source.validUntil,
          inclusions: source.inclusions || [],
          exclusions: source.exclusions || [],
          termsNotes: source.termsNotes || null,
          customerId: targetCustomerId,
          tripId: targetTripId,
          itineraryId: targetItineraryId,
          items: { create: computedDbItems },
        },
        include: QUOTATION_INCLUDE,
      });

      await tx.quotationVersion.create({
        data: {
          quotationId: qt.id,
          versionNumber: 1,
          totalAmount,
          snapshot: buildVersionSnapshot({
            pricing,
            quotation: qt,
            status: 'DRAFT',
            comparisonGroupId: newGroupId,
            optionType,
            optionTitle: latestSnap.optionTitle || `${optionType} Package`,
            customerDescription: latestSnap.customerDescription || '',
            selectedForGroup: false,
            inclusions: qt.inclusions,
            exclusions: qt.exclusions,
            termsNotes: qt.termsNotes,
            validUntil: overrides.validUntil || source.validUntil,
            overallMargin: pricingPayload.marginAmount ?? null,
            discountValue: pricingPayload.discountValue ?? null,
          }),
          changeNote: `Duplicated from ${source.quotationNumber} (group copy)`,
        },
      });

      results.push(qt);
    }

    await tx.auditLog.create({
      data: {
        entityType: 'QuotationGroup',
        entityId: newGroupId,
        action: 'QUOTATION_GROUP_DUPLICATED',
        changes: {
          sourceGroupId: groupId,
          newQuotationNumbers: results.map((r) => r.quotationNumber),
        },
      },
    });

    return Promise.all(
      results.map((r) => tx.quotation.findUnique({ where: { id: r.id }, include: QUOTATION_INCLUDE }))
    );
  }, { timeout: 15000 });

  return {
    groupId: newGroupId,
    alternatives: sortAlternatives(createdList.map(formatQuotation)),
  };
}

// =========================================================================
// Phase 7B — Safe Delete, Archive & Restore for Quotations
// =========================================================================

export async function archiveQuotation(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.quotation.findUnique({ where: { id }, include: QUOTATION_INCLUDE });
  if (!existing) throw new ApiError(404, 'Quotation not found');
  if (existing.archivedAt) {
    return formatQuotation(existing); // Idempotent
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.quotation.update({
      where: { id },
      data: { archivedAt: new Date(), archivedById: actorId },
      include: QUOTATION_INCLUDE,
    });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'Quotation',
        entityId: id,
        action: 'QUOTATION_ARCHIVED',
        changes: {
          quotationNumber: row.quotationNumber,
          status: row.status,
          totalAmount: row.totalAmount.toString(),
        },
        ipAddress,
      },
    });
    return row;
  });

  return formatQuotation(updated);
}

export async function restoreQuotation(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.quotation.findUnique({ where: { id }, include: QUOTATION_INCLUDE });
  if (!existing) throw new ApiError(404, 'Quotation not found');
  if (!existing.archivedAt) {
    return formatQuotation(existing); // Idempotent
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.quotation.update({
      where: { id },
      data: { archivedAt: null, archivedById: null },
      include: QUOTATION_INCLUDE,
    });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'Quotation',
        entityId: id,
        action: 'QUOTATION_RESTORED',
        changes: { quotationNumber: row.quotationNumber, status: row.status },
        ipAddress,
      },
    });
    return row;
  });

  return formatQuotation(updated);
}

export async function deleteQuotation(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.quotation.findUnique({
    where: { id },
    include: { bookings: { select: { id: true, bookingReference: true } } },
  });
  if (!existing) throw new ApiError(404, 'Quotation not found');

  if (existing.bookings.length > 0) {
    throw new ApiError(
      409,
      `Quotation ${existing.quotationNumber} is linked to booking ${existing.bookings[0].bookingReference} and cannot be permanently deleted. Archive it instead.`
    );
  }

  if (existing.status !== 'DRAFT') {
    throw new ApiError(
      409,
      `Only unconverted DRAFT quotations can be permanently deleted (current status: ${existing.status}). Archive this quotation instead to preserve history.`
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.quotation.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'Quotation',
        entityId: id,
        action: 'QUOTATION_DELETED',
        changes: {
          quotationNumber: existing.quotationNumber,
          customerId: existing.customerId,
          tripId: existing.tripId,
          totalAmount: existing.totalAmount.toString(),
        },
        ipAddress,
      },
    });
  });

  return { deleted: true, id, quotationNumber: existing.quotationNumber };
}
