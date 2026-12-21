import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import { nextSequenceCode } from '../../utils/sequence.js';
import { dateToIsoDate, decimalToNumber } from '../../utils/enumMappers.js';

function formatCustomer(c) {
  const totalPaid = (c.bookings || []).reduce(
    (sum, b) => sum + (b.payments || []).reduce((ps, p) => ps + decimalToNumber(p.amount), 0),
    0
  );
  const totalBooked = (c.bookings || []).reduce((sum, b) => sum + decimalToNumber(b.totalAmount), 0);

  return {
    id: c.id,
    code: c.customerCode,
    name: c.fullName,
    fullName: c.fullName,
    phone: c.phone,
    email: c.email || '',
    city: c.city || '',
    state: c.state || '',
    country: c.country || 'India',
    preferredDestination: c.preferredDestination || '',
    preferences: c.preferences || '',
    notes: c.notes?.[0]?.content || '',
    archivedAt: c.archivedAt ? c.archivedAt.toISOString() : null,
    isArchived: Boolean(c.archivedAt),
    createdAt: dateToIsoDate(c.createdAt),
    travellers: (c.travellers || []).map((t) => ({
      id: t.id,
      name: t.fullName,
      age: t.age ?? '',
      gender: t.gender || '—',
      relation: t.relation || 'Traveller',
      idProof: t.idProofStatus || 'Pending',
    })),
    bookingsCount: c.bookings?.length || 0,
    totalBooked,
    totalPaid,
  };
}

const CUSTOMER_INCLUDE = {
  travellers: { orderBy: { createdAt: 'asc' } },
  notes: { orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }], take: 1 },
  bookings: {
    include: { payments: true },
  },
};

export async function listCustomers({
  search,
  page = 1,
  limit = 50,
  archived = 'false',
}) {
  const archivedMode = String(archived).toLowerCase();
  const archiveFilter =
    archivedMode === 'true' || archivedMode === 'only'
      ? { archivedAt: { not: null } }
      : archivedMode === 'all'
        ? {}
        : { archivedAt: null };

  const searchFilter = search
    ? {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { customerCode: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { city: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {};

  const where = { ...archiveFilter, ...searchFilter };

  const [rows, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      include: CUSTOMER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    data: rows.map(formatCustomer),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getCustomerById(id) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      ...CUSTOMER_INCLUDE,
      leads: { include: { source: true }, orderBy: { createdAt: 'desc' } },
      quotations: { include: { trip: true }, orderBy: { createdAt: 'desc' } },
      bookings: {
        include: { trip: true, payments: true },
        orderBy: { createdAt: 'desc' },
      },
      activities: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });

  if (!customer) throw new ApiError(404, 'Customer not found');

  return {
    ...formatCustomer(customer),
    quotations: customer.quotations.map((q) => ({
      id: q.id,
      number: q.quotationNumber,
      destination: q.trip?.destination || '—',
      totalAmount: decimalToNumber(q.totalAmount),
      status: q.status,
      validUntil: dateToIsoDate(q.validUntil),
    })),
    bookings: customer.bookings.map((b) => {
      const paid = b.payments.reduce((s, p) => s + decimalToNumber(p.amount), 0);
      const total = decimalToNumber(b.totalAmount);
      return {
        id: b.id,
        ref: b.bookingReference,
        destination: b.trip?.destination || '—',
        totalAmount: total,
        advancePaid: paid,
        balance: Math.max(0, total - paid),
        status: b.status,
      };
    }),
    activities: customer.activities.map((a) => ({
      id: a.id,
      type: a.type,
      title: a.title,
      detail: a.detail || '',
      time: a.createdAt.toISOString(),
    })),
  };
}

export async function createCustomer(payload) {
  // Warn instead of duplicating if an archived customer already exists with same email/phone
  const orChecks = [{ phone: payload.phone }];
  if (payload.email) orChecks.push({ email: payload.email });
  const existingMatch = await prisma.customer.findFirst({ where: { OR: orChecks } });
  if (existingMatch?.archivedAt) {
    throw new ApiError(
      409,
      `An archived customer (${existingMatch.customerCode} — ${existingMatch.fullName}) already exists with this phone or email. Restore that profile instead of creating a duplicate.`
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const code = await nextSequenceCode(tx, 'customer', 'customerCode', 'PVC-2026-', 42, 4);
    const cust = await tx.customer.create({
      data: {
        customerCode: code,
        fullName: payload.fullName,
        phone: payload.phone,
        email: payload.email ? payload.email : null,
        whatsappNumber: payload.whatsappNumber || null,
        address: payload.address || null,
        city: payload.city || null,
        state: payload.state || null,
        country: payload.country || 'India',
        preferredDestination: payload.preferredDestination || null,
        preferences: payload.preferences || null,
      },
      include: CUSTOMER_INCLUDE,
    });

    if (payload.note) {
      await tx.customerNote.create({
        data: { customerId: cust.id, content: payload.note, isPinned: true },
      });
    }

    await tx.activity.create({
      data: {
        type: 'customer',
        title: 'Customer profile created',
        detail: `${cust.customerCode} — ${cust.fullName}`,
        entityType: 'Customer',
        entityId: cust.id,
        customerId: cust.id,
      },
    });

    return cust;
  });

  return formatCustomer(created);
}

export async function updateCustomer(id, payload) {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Customer not found');

  const updated = await prisma.customer.update({
    where: { id },
    data: {
      ...(payload.fullName !== undefined ? { fullName: payload.fullName } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
      ...(payload.email !== undefined ? { email: payload.email || null } : {}),
      ...(payload.whatsappNumber !== undefined ? { whatsappNumber: payload.whatsappNumber || null } : {}),
      ...(payload.address !== undefined ? { address: payload.address || null } : {}),
      ...(payload.city !== undefined ? { city: payload.city || null } : {}),
      ...(payload.state !== undefined ? { state: payload.state || null } : {}),
      ...(payload.country !== undefined ? { country: payload.country } : {}),
      ...(payload.preferredDestination !== undefined ? { preferredDestination: payload.preferredDestination || null } : {}),
      ...(payload.preferences !== undefined ? { preferences: payload.preferences || null } : {}),
    },
    include: CUSTOMER_INCLUDE,
  });

  if (payload.note !== undefined) {
    await prisma.customerNote.create({
      data: { customerId: id, content: payload.note, isPinned: false },
    });
  }

  return formatCustomer(updated);
}

export async function archiveCustomer(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.customer.findUnique({ where: { id }, include: CUSTOMER_INCLUDE });
  if (!existing) throw new ApiError(404, 'Customer not found');
  if (existing.archivedAt) {
    return formatCustomer(existing); // Idempotent
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.customer.update({
      where: { id },
      data: { archivedAt: new Date(), archivedById: actorId },
      include: CUSTOMER_INCLUDE,
    });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'Customer',
        entityId: id,
        action: 'CUSTOMER_ARCHIVED',
        changes: { customerCode: row.customerCode, fullName: row.fullName },
        ipAddress,
      },
    });
    return row;
  });

  return formatCustomer(updated);
}

export async function restoreCustomer(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.customer.findUnique({ where: { id }, include: CUSTOMER_INCLUDE });
  if (!existing) throw new ApiError(404, 'Customer not found');
  if (!existing.archivedAt) {
    return formatCustomer(existing); // Idempotent
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.customer.update({
      where: { id },
      data: { archivedAt: null, archivedById: null },
      include: CUSTOMER_INCLUDE,
    });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'Customer',
        entityId: id,
        action: 'CUSTOMER_RESTORED',
        changes: { customerCode: row.customerCode, fullName: row.fullName },
        ipAddress,
      },
    });
    return row;
  });

  return formatCustomer(updated);
}

export async function deleteCustomer(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.customer.findUnique({
    where: { id },
    include: {
      leads: { select: { id: true }, take: 1 },
      trips: { select: { id: true }, take: 1 },
      quotations: { select: { id: true }, take: 1 },
      bookings: { select: { id: true }, take: 1 },
      invoices: { select: { id: true }, take: 1 },
      tasks: { select: { id: true }, take: 1 },
      documents: { select: { id: true }, take: 1 },
      feedbacks: { select: { id: true }, take: 1 },
      reviews: { select: { id: true }, take: 1 },
    },
  });
  if (!existing) throw new ApiError(404, 'Customer not found');

  const blockers = [];
  if (existing.leads.length) blockers.push('leads');
  if (existing.trips.length) blockers.push('trips');
  if (existing.quotations.length) blockers.push('quotations');
  if (existing.bookings.length) blockers.push('bookings');
  if (existing.invoices.length) blockers.push('invoices');
  if (existing.tasks.length) blockers.push('tasks');
  if (existing.documents.length) blockers.push('documents');
  if (existing.feedbacks.length || existing.reviews.length) blockers.push('feedback');

  if (blockers.length > 0) {
    throw new ApiError(
      409,
      `Customer has linked historical records (${blockers.join(', ')}) and cannot be permanently deleted. Archive the customer instead.`
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.customer.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'Customer',
        entityId: id,
        action: 'CUSTOMER_DELETED',
        changes: { customerCode: existing.customerCode, fullName: existing.fullName },
        ipAddress,
      },
    });
  });

  return { deleted: true, id };
}
