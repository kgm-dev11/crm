import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import { nextSequenceCode } from '../../utils/sequence.js';
import {
  decimalToNumber,
  LABEL_TO_PACKAGE_STATUS,
  normalizeEnumInput,
  PACKAGE_STATUS_TO_LABEL,
} from '../../utils/enumMappers.js';

function formatPackage(p) {
  return {
    id: p.id,
    code: p.packageCode,
    name: p.name,
    destination: p.destination,
    category: p.category,
    durationDays: p.durationDays,
    durationNights: p.durationNights,
    startingPrice: decimalToNumber(p.startingPrice),
    priceUnit: p.priceUnit,
    accommodation: p.accommodation || '',
    transportation: p.transportation || '',
    activities: p.highlights || [],
    description: p.description || '',
    status: PACKAGE_STATUS_TO_LABEL[p.status] || p.status,
    rawStatus: p.status,
    isArchived: p.status === 'ARCHIVED',
    usageCount: (p._count?.trips || 0) + (p._count?.itineraries || 0),
  };
}

export async function listPackages({ search, category, status, archived = 'false' }) {
  const where = {};
  if (category && category !== 'All') where.category = category;
  const archivedMode = String(archived).toLowerCase();
  if (status && status !== 'All') {
    where.status = normalizeEnumInput(status, LABEL_TO_PACKAGE_STATUS, 'ACTIVE');
  } else if (archivedMode === 'true' || archivedMode === 'only') {
    where.status = 'ARCHIVED';
  } else if (archivedMode !== 'all') {
    where.status = { not: 'ARCHIVED' };
  }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { destination: { contains: search, mode: 'insensitive' } },
      { packageCode: { contains: search, mode: 'insensitive' } },
    ];
  }

  const rows = await prisma.travelPackage.findMany({
    where,
    include: { _count: { select: { trips: true, itineraries: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map(formatPackage);
}

export async function getPackageById(id) {
  const pkg = await prisma.travelPackage.findUnique({
    where: { id },
    include: { _count: { select: { trips: true, itineraries: true } } },
  });
  if (!pkg) throw new ApiError(404, 'Travel package not found');
  return formatPackage(pkg);
}

export async function createPackage(payload) {
  const code = await nextSequenceCode(prisma, 'travelPackage', 'packageCode', 'PVP-2026-', 10, 3);

  const created = await prisma.travelPackage.create({
    data: {
      packageCode: code,
      name: payload.name,
      destination: payload.destination,
      category: payload.category || 'Family',
      durationDays: payload.durationDays ?? 4,
      durationNights: payload.durationNights ?? 3,
      startingPrice: String(payload.startingPrice ?? 0),
      priceUnit: payload.priceUnit || 'per person',
      accommodation: payload.accommodation || null,
      transportation: payload.transportation || null,
      highlights: payload.activities || [],
      description: payload.description || null,
      status: normalizeEnumInput(payload.status, LABEL_TO_PACKAGE_STATUS, 'ACTIVE'),
    },
  });

  return formatPackage(created);
}

export async function updatePackage(id, payload) {
  const existing = await prisma.travelPackage.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Travel package not found');

  const data = {};
  if (payload.name !== undefined) data.name = payload.name;
  if (payload.destination !== undefined) data.destination = payload.destination;
  if (payload.category !== undefined) data.category = payload.category;
  if (payload.durationDays !== undefined) data.durationDays = payload.durationDays;
  if (payload.durationNights !== undefined) data.durationNights = payload.durationNights;
  if (payload.startingPrice !== undefined) data.startingPrice = String(payload.startingPrice);
  if (payload.priceUnit !== undefined) data.priceUnit = payload.priceUnit;
  if (payload.accommodation !== undefined) data.accommodation = payload.accommodation || null;
  if (payload.transportation !== undefined) data.transportation = payload.transportation || null;
  if (payload.activities !== undefined) data.highlights = payload.activities;
  if (payload.description !== undefined) data.description = payload.description || null;
  if (payload.status !== undefined) {
    data.status = normalizeEnumInput(payload.status, LABEL_TO_PACKAGE_STATUS, existing.status);
  }

  const updated = await prisma.travelPackage.update({ where: { id }, data });
  return formatPackage(updated);
}

export async function archivePackage(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.travelPackage.findUnique({
    where: { id },
    include: { _count: { select: { trips: true, itineraries: true } } },
  });
  if (!existing) throw new ApiError(404, 'Travel package not found');
  if (existing.status === 'ARCHIVED') {
    return formatPackage(existing); // Idempotent
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.travelPackage.update({
      where: { id },
      data: { status: 'ARCHIVED' },
      include: { _count: { select: { trips: true, itineraries: true } } },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'TravelPackage',
        entityId: id,
        action: 'PACKAGE_ARCHIVED',
        changes: { packageCode: row.packageCode, name: row.name, previousStatus: existing.status },
        ipAddress,
      },
    });
    return row;
  });

  return formatPackage(updated);
}

export async function restorePackage(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.travelPackage.findUnique({
    where: { id },
    include: { _count: { select: { trips: true, itineraries: true } } },
  });
  if (!existing) throw new ApiError(404, 'Travel package not found');
  if (existing.status !== 'ARCHIVED') {
    return formatPackage(existing); // Idempotent
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.travelPackage.update({
      where: { id },
      data: { status: 'ACTIVE' },
      include: { _count: { select: { trips: true, itineraries: true } } },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'TravelPackage',
        entityId: id,
        action: 'PACKAGE_RESTORED',
        changes: { packageCode: row.packageCode, name: row.name },
        ipAddress,
      },
    });
    return row;
  });

  return formatPackage(updated);
}

export async function deletePackage(id, { actorId = null, ipAddress = null } = {}) {
  const existing = await prisma.travelPackage.findUnique({
    where: { id },
    include: {
      trips: { select: { id: true }, take: 1 },
      itineraries: { select: { id: true }, take: 1 },
    },
  });
  if (!existing) throw new ApiError(404, 'Travel package not found');

  if (existing.trips.length > 0 || existing.itineraries.length > 0) {
    throw new ApiError(
      409,
      'This travel package is referenced by existing trips or itineraries and cannot be permanently deleted. Archive it instead.'
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.travelPackage.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorId,
        entityType: 'TravelPackage',
        entityId: id,
        action: 'PACKAGE_DELETED',
        changes: { packageCode: existing.packageCode, name: existing.name },
        ipAddress,
      },
    });
  });

  return { deleted: true, id };
}
