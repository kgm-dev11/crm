import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  dateToIsoDate,
  decimalToNumber,
  LABEL_TO_LEAD_STATUS,
  LEAD_STATUS_TO_LABEL,
  normalizeEnumInput,
} from '../../utils/enumMappers.js';

function formatLead(l) {
  return {
    id: l.id,
    ref: l.referenceCode,
    customerId: l.customerId,
    customerName: l.customerName,
    phone: l.phone,
    email: l.email || '',
    destination: l.destination,
    travelDate: dateToIsoDate(l.travelDate),
    returnDate: dateToIsoDate(l.returnDate),
    adults: l.adultsCount,
    children: l.childrenCount,
    budget: decimalToNumber(l.budgetAmount),
    source: l.source?.name || 'WhatsApp',
    assignedTo: l.assignedToId || null,
    assignedToName: l.assignedTo?.fullName || 'Unassigned',
    status: LEAD_STATUS_TO_LABEL[l.status] || l.status,
    notes: l.notes || '',
    createdAt: dateToIsoDate(l.createdAt),
  };
}

const LEAD_INCLUDE = {
  source: true,
  assignedTo: { select: { id: true, fullName: true } },
};

async function resolveSourceId(sourceName) {
  if (!sourceName) return null;
  const code = sourceName.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const existing = await prisma.leadSource.findFirst({
    where: {
      OR: [{ code }, { name: { equals: sourceName.trim(), mode: 'insensitive' } }],
    },
  });
  if (existing) return existing.id;
  const created = await prisma.leadSource.create({
    data: { name: sourceName.trim(), code },
  });
  return created.id;
}

export async function listLeads({ search, status, source, assignedTo, page = 1, limit = 50 }) {
  const where = {};

  if (status && status !== 'All') {
    where.status = normalizeEnumInput(status, LABEL_TO_LEAD_STATUS, 'NEW');
  }
  if (assignedTo && assignedTo !== 'All') {
    where.assignedToId = assignedTo;
  }
  if (source && source !== 'All') {
    where.source = { name: { equals: source, mode: 'insensitive' } };
  }
  if (search) {
    where.OR = [
      { customerName: { contains: search, mode: 'insensitive' } },
      { destination: { contains: search, mode: 'insensitive' } },
      { referenceCode: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [rows, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: LEAD_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.lead.count({ where }),
  ]);

  return {
    data: rows.map(formatLead),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getLeadById(id) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      ...LEAD_INCLUDE,
      activities: { orderBy: { createdAt: 'desc' } },
      customer: { select: { id: true, customerCode: true, fullName: true } },
    },
  });
  if (!lead) throw new ApiError(404, 'Lead not found');
  return formatLead(lead);
}

export async function createLead(payload) {
  const count = await prisma.lead.count();
  const ref = `LD-2026-${String(421 + count).padStart(4, '0')}`;
  const sourceId = await resolveSourceId(payload.source);
  const status = normalizeEnumInput(payload.status, LABEL_TO_LEAD_STATUS, 'NEW');

  const lead = await prisma.$transaction(async (tx) => {
    const created = await tx.lead.create({
      data: {
        referenceCode: ref,
        customerName: payload.customerName,
        phone: payload.phone,
        email: payload.email || null,
        destination: payload.destination,
        travelDate: payload.travelDate ? new Date(payload.travelDate) : null,
        returnDate: payload.returnDate ? new Date(payload.returnDate) : null,
        adultsCount: payload.adults ?? 1,
        childrenCount: payload.children ?? 0,
        budgetAmount: String(payload.budget ?? 0),
        status,
        notes: payload.notes || null,
        sourceId,
        customerId: payload.customerId || null,
        assignedToId: payload.assignedTo || null,
      },
      include: LEAD_INCLUDE,
    });

    await tx.leadActivity.create({
      data: {
        leadId: created.id,
        type: 'CREATED',
        summary: `Lead created from ${created.source?.name || 'Direct'}`,
        details: `${created.destination} · ${created.adultsCount}A/${created.childrenCount}C`,
      },
    });

    if (created.assignedToId) {
      await tx.leadAssignment.create({
        data: {
          leadId: created.id,
          assignedToId: created.assignedToId,
          reason: 'Initial assignment',
        },
      });
    }

    await tx.activity.create({
      data: {
        type: 'lead',
        title: 'New lead created',
        detail: `${created.referenceCode} — ${created.customerName} · ${created.destination}`,
        entityType: 'Lead',
        entityId: created.id,
        customerId: created.customerId,
      },
    });

    return created;
  });

  return formatLead(lead);
}

export async function updateLead(id, payload) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Lead not found');

  const data = {};
  if (payload.customerName !== undefined) data.customerName = payload.customerName;
  if (payload.phone !== undefined) data.phone = payload.phone;
  if (payload.email !== undefined) data.email = payload.email || null;
  if (payload.destination !== undefined) data.destination = payload.destination;
  if (payload.travelDate !== undefined) data.travelDate = payload.travelDate ? new Date(payload.travelDate) : null;
  if (payload.returnDate !== undefined) data.returnDate = payload.returnDate ? new Date(payload.returnDate) : null;
  if (payload.adults !== undefined) data.adultsCount = payload.adults;
  if (payload.children !== undefined) data.childrenCount = payload.children;
  if (payload.budget !== undefined) data.budgetAmount = String(payload.budget);
  if (payload.notes !== undefined) data.notes = payload.notes || null;
  if (payload.customerId !== undefined) data.customerId = payload.customerId || null;
  if (payload.assignedTo !== undefined) data.assignedToId = payload.assignedTo || null;
  if (payload.source !== undefined) data.sourceId = await resolveSourceId(payload.source);
  if (payload.status !== undefined) {
    data.status = normalizeEnumInput(payload.status, LABEL_TO_LEAD_STATUS, existing.status);
  }

  const updated = await prisma.lead.update({
    where: { id },
    data,
    include: LEAD_INCLUDE,
  });

  return formatLead(updated);
}

export async function updateLeadStatus(id, statusInput) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Lead not found');

  const nextStatus = normalizeEnumInput(statusInput, LABEL_TO_LEAD_STATUS, null);
  if (!nextStatus) throw new ApiError(400, `Invalid lead status: ${statusInput}`);

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.lead.update({
      where: { id },
      data: { status: nextStatus },
      include: LEAD_INCLUDE,
    });

    await tx.leadActivity.create({
      data: {
        leadId: id,
        type: 'STATUS_CHANGE',
        summary: `Status changed to ${LEAD_STATUS_TO_LABEL[nextStatus]}`,
      },
    });

    await tx.activity.create({
      data: {
        type: 'lead',
        title: `Lead moved to ${LEAD_STATUS_TO_LABEL[nextStatus]}`,
        detail: `${row.referenceCode} — ${row.customerName} (${row.destination})`,
        entityType: 'Lead',
        entityId: row.id,
        customerId: row.customerId,
      },
    });

    return row;
  });

  return formatLead(updated);
}

export async function deleteLead(id) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Lead not found');

  await prisma.lead.delete({ where: { id } });
  return { deleted: true, id };
}

export async function getLeadActivities(leadId) {
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true } });
  if (!lead) throw new ApiError(404, 'Lead not found');

  const rows = await prisma.leadActivity.findMany({
    where: { leadId },
    include: { actor: { select: { fullName: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    summary: r.summary,
    details: r.details || '',
    actor: r.actor?.fullName || 'System',
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function addLeadActivity(leadId, { type = 'NOTE', summary, details = '' }) {
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new ApiError(404, 'Lead not found');

  const created = await prisma.leadActivity.create({
    data: { leadId, type, summary, details: details || null },
  });

  return {
    id: created.id,
    type: created.type,
    summary: created.summary,
    details: created.details || '',
    createdAt: created.createdAt.toISOString(),
  };
}

/**
 * Converts a lead to a linked Customer + Trip in a single Prisma transaction.
 * Prevents duplicate customers (matches by email/phone) and duplicate conversions.
 */
export async function convertLead(leadId, { createTrip = true } = {}) {
  return prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findUnique({
      where: { id: leadId },
      include: { trips: { select: { id: true, tripCode: true } } },
    });
    if (!lead) throw new ApiError(404, 'Lead not found');
    if (lead.status === 'CONVERTED' && lead.customerId && lead.trips.length > 0) {
      throw new ApiError(409, 'Lead has already been converted to a customer and trip.');
    }

    // 1. Find explicitly linked customer, or match existing active customer safely.
    // Never silently link to a different customer's profile just because a phone number is reused.
    let customer = null;
    if (lead.customerId) {
      customer = await tx.customer.findUnique({ where: { id: lead.customerId } });
    }
    if (!customer && lead.email) {
      const emailMatch = await tx.customer.findFirst({
        where: { email: { equals: lead.email, mode: 'insensitive' } },
      });
      if (emailMatch) {
        const sameName =
          emailMatch.fullName.trim().toLowerCase() === lead.customerName.trim().toLowerCase();
        if (sameName && !emailMatch.archivedAt) {
          customer = emailMatch;
        } else {
          throw new ApiError(
            409,
            `Email ${lead.email} already belongs to existing customer "${emailMatch.fullName}" (${emailMatch.customerCode}). Use a unique email for "${lead.customerName}" or link them explicitly.`
          );
        }
      }
    }
    if (!customer && lead.phone) {
      customer = await tx.customer.findFirst({
        where: {
          archivedAt: null,
          phone: lead.phone,
          fullName: { equals: lead.customerName.trim(), mode: 'insensitive' },
        },
      });
    }

    let customerCreated = false;
    if (!customer) {
      const custCount = await tx.customer.count();
      const customerCode = `PVC-2026-${String(custCount + 42).padStart(4, '0')}`;
      customer = await tx.customer.create({
        data: {
          customerCode,
          fullName: lead.customerName,
          phone: lead.phone,
          email: lead.email || null,
          preferredDestination: lead.destination,
        },
      });
      await tx.traveller.create({
        data: {
          customerId: customer.id,
          fullName: lead.customerName,
          relation: 'Primary',
          idProofStatus: 'Pending',
        },
      });
      customerCreated = true;
    }

    // 2. Link & mark lead CONVERTED
    const updatedLead = await tx.lead.update({
      where: { id: lead.id },
      data: { customerId: customer.id, status: 'CONVERTED' },
      include: LEAD_INCLUDE,
    });

    // 3. Create Trip if requested and not already present
    let trip = lead.trips[0] || null;
    if (createTrip && !trip) {
      const tripCount = await tx.trip.count();
      const tripCode = `TRP-2026-${String(tripCount + 201).padStart(4, '0')}`;
      trip = await tx.trip.create({
        data: {
          tripCode,
          title: `${lead.destination} — ${customer.fullName}`,
          destination: lead.destination,
          startDate: lead.travelDate,
          endDate: lead.returnDate,
          adultsCount: lead.adultsCount,
          childrenCount: lead.childrenCount,
          status: 'PLANNING',
          notes: lead.notes,
          customerId: customer.id,
          leadId: lead.id,
        },
      });
    }

    // 4. Activity & Audit logs
    await tx.leadActivity.create({
      data: {
        leadId: lead.id,
        type: 'CONVERSION',
        summary: customerCreated
          ? `Converted to new customer ${customer.customerCode}`
          : `Linked to existing customer ${customer.customerCode}`,
        details: trip ? `Trip ${trip.tripCode} initialized.` : null,
      },
    });

    await tx.activity.create({
      data: {
        type: 'conversion',
        title: 'Lead converted to customer & trip',
        detail: `${lead.referenceCode} → ${customer.fullName}${trip ? ` (${trip.tripCode})` : ''}`,
        entityType: 'Lead',
        entityId: lead.id,
        customerId: customer.id,
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Lead',
        entityId: lead.id,
        action: 'LEAD_CONVERTED',
        changes: {
          customerId: customer.id,
          customerCreated,
          tripId: trip?.id || null,
        },
      },
    });

    return {
      lead: formatLead(updatedLead),
      customer: {
        id: customer.id,
        code: customer.customerCode,
        name: customer.fullName,
        created: customerCreated,
      },
      trip: trip
        ? { id: trip.id, code: trip.tripCode, title: trip.title, destination: trip.destination }
        : null,
    };
  });
}
