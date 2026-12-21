import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { nextSequenceCode } from '../../utils/sequence.js';
import { requirePermission } from '../auth/auth.middleware.js';
import { dateToIsoDate } from '../../utils/enumMappers.js';

const router = Router();

const createTripSchema = z.object({
  title: z.string().trim().min(2).max(160),
  destination: z.string().trim().min(2).max(120),
  customerId: z.string().uuid(),
  leadId: z.string().uuid().optional().nullable(),
  packageId: z.string().uuid().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  adultsCount: z.coerce.number().int().min(1).default(1),
  childrenCount: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(2000).optional().nullable(),
});

function formatTrip(t) {
  return {
    id: t.id,
    tripCode: t.tripCode,
    title: t.title,
    destination: t.destination,
    startDate: dateToIsoDate(t.startDate),
    endDate: dateToIsoDate(t.endDate),
    adultsCount: t.adultsCount,
    childrenCount: t.childrenCount,
    totalTravellers: t.adultsCount + t.childrenCount,
    status: t.status,
    notes: t.notes || '',
    customerId: t.customerId,
    customerName: t.customer?.fullName || '—',
    leadId: t.leadId,
    packageId: t.packageId,
  };
}

router.get(
  '/',
  requirePermission('trip.view'),
  asyncHandler(async (req, res) => {
    const where = req.query.customerId ? { customerId: String(req.query.customerId) } : {};
    const rows = await prisma.trip.findMany({
      where,
      include: { customer: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ success: true, data: rows.map(formatTrip) });
  })
);

router.get(
  '/:id',
  requirePermission('trip.view'),
  asyncHandler(async (req, res) => {
    const trip = await prisma.trip.findUnique({
      where: { id: req.params.id },
      include: {
        customer: { select: { id: true, fullName: true, customerCode: true } },
        itineraries: { include: { days: { include: { items: true }, orderBy: { dayNumber: 'asc' } } } },
        quotations: true,
        bookings: true,
      },
    });
    if (!trip) throw new ApiError(404, 'Trip not found');
    res.status(200).json({ success: true, data: formatTrip(trip) });
  })
);

router.post(
  '/',
  requirePermission('trip.create'),
  validate({ body: createTripSchema }),
  asyncHandler(async (req, res) => {
    const tripCode = await nextSequenceCode(prisma, 'trip', 'tripCode', 'TRP-2026-', 201, 4);
    const created = await prisma.trip.create({
      data: {
        tripCode,
        title: req.body.title,
        destination: req.body.destination,
        customerId: req.body.customerId,
        leadId: req.body.leadId || null,
        packageId: req.body.packageId || null,
        startDate: req.body.startDate ? new Date(req.body.startDate) : null,
        endDate: req.body.endDate ? new Date(req.body.endDate) : null,
        adultsCount: req.body.adultsCount,
        childrenCount: req.body.childrenCount,
        notes: req.body.notes || null,
      },
      include: { customer: { select: { fullName: true } } },
    });
    res.status(201).json({ success: true, data: formatTrip(created) });
  })
);

export default router;
