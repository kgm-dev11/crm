import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { requirePermission } from '../auth/auth.middleware.js';
import { dateToIsoDate } from '../../utils/enumMappers.js';

const router = Router();

function computeReadinessStatus(tasks) {
  if (!tasks.length) return 'Not Started';
  const done = tasks.filter((t) => t.isDone).length;
  if (done === 0) return 'Not Started';
  if (done === tasks.length) return 'Ready';
  return 'In Progress';
}

function formatOperation(b) {
  const done = b.operationalTasks.filter((t) => t.isDone).length;
  const total = b.operationalTasks.length;
  const hotel = b.hotelReservations[0] || null;
  const vehicle = b.vehicleAssignments[0] || null;

  return {
    id: b.id,
    bookingId: b.id,
    bookingRef: b.bookingReference,
    customerName: b.customer?.fullName || '—',
    destination: b.trip?.destination || '—',
    travelDate: dateToIsoDate(b.trip?.startDate),
    returnDate: dateToIsoDate(b.trip?.endDate),
    travellers: b.trip ? b.trip.adultsCount + b.trip.childrenCount : 0,
    readinessStatus: computeReadinessStatus(b.operationalTasks),
    readinessPercent: total > 0 ? Math.round((done / total) * 100) : 0,
    hotelName: hotel?.hotelName || 'Pending assignment',
    hotelStatus: hotel?.status || 'PENDING',
    hotelConfirmationNo: hotel?.confirmationNumber || '—',
    transportVehicle: vehicle ? `${vehicle.vehicleType}${vehicle.vehicleNumber ? ` (${vehicle.vehicleNumber})` : ''}` : 'Pending assignment',
    driverName: vehicle?.driverName || '—',
    driverPhone: vehicle?.driverPhone || '',
    pickupInfo: vehicle?.pickupDetails || '—',
    dropInfo: vehicle?.dropDetails || '—',
    checklist: b.operationalTasks.map((t) => ({
      id: t.id,
      label: t.label,
      done: t.isDone,
    })),
  };
}

router.get(
  '/',
  requirePermission('operation.view'),
  asyncHandler(async (_req, res) => {
    const bookings = await prisma.booking.findMany({
      where: { status: { in: ['PENDING', 'CONFIRMED', 'IN_PROGRESS'] } },
      include: {
        customer: { select: { fullName: true } },
        trip: true,
        hotelReservations: { orderBy: { createdAt: 'desc' } },
        vehicleAssignments: { orderBy: { createdAt: 'desc' } },
        operationalTasks: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ success: true, data: bookings.map(formatOperation) });
  })
);

router.post(
  '/:bookingId/hotel',
  requirePermission('operation.manage'),
  validate({
    params: z.object({ bookingId: z.string().uuid() }),
    body: z.object({
      hotelName: z.string().min(2),
      roomCategory: z.string().optional(),
      roomsCount: z.coerce.number().int().min(1).default(1),
      confirmationNumber: z.string().optional(),
      status: z.enum(['PENDING', 'REQUESTED', 'CONFIRMED', 'CANCELLED']).default('CONFIRMED'),
      notes: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.bookingId } });
    if (!booking) throw new ApiError(404, 'Booking not found');

    const hotel = await prisma.hotelReservation.create({
      data: {
        bookingId: booking.id,
        hotelName: req.body.hotelName,
        roomCategory: req.body.roomCategory || null,
        roomsCount: req.body.roomsCount,
        confirmationNumber: req.body.confirmationNumber || null,
        status: req.body.status,
        notes: req.body.notes || null,
      },
    });
    res.status(201).json({ success: true, data: hotel });
  })
);

router.post(
  '/:bookingId/vehicle',
  requirePermission('operation.manage'),
  validate({
    params: z.object({ bookingId: z.string().uuid() }),
    body: z.object({
      vehicleType: z.string().min(2),
      vehicleNumber: z.string().optional(),
      driverName: z.string().optional(),
      driverPhone: z.string().optional(),
      pickupDetails: z.string().optional(),
      dropDetails: z.string().optional(),
      notes: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.bookingId } });
    if (!booking) throw new ApiError(404, 'Booking not found');

    const vehicle = await prisma.vehicleAssignment.create({
      data: {
        bookingId: booking.id,
        vehicleType: req.body.vehicleType,
        vehicleNumber: req.body.vehicleNumber || null,
        driverName: req.body.driverName || null,
        driverPhone: req.body.driverPhone || null,
        pickupDetails: req.body.pickupDetails || null,
        dropDetails: req.body.dropDetails || null,
        notes: req.body.notes || null,
      },
    });
    res.status(201).json({ success: true, data: vehicle });
  })
);

router.post(
  '/:bookingId/tasks',
  requirePermission('operation.manage'),
  validate({
    params: z.object({ bookingId: z.string().uuid() }),
    body: z.object({ label: z.string().min(2) }),
  }),
  asyncHandler(async (req, res) => {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.bookingId } });
    if (!booking) throw new ApiError(404, 'Booking not found');
    const count = await prisma.operationalTask.count({ where: { bookingId: booking.id } });

    const task = await prisma.operationalTask.create({
      data: {
        bookingId: booking.id,
        label: req.body.label,
        sortOrder: count + 1,
      },
    });
    res.status(201).json({ success: true, data: task });
  })
);

router.patch(
  '/tasks/:taskId/toggle',
  requirePermission('operation.manage'),
  validate({ params: z.object({ taskId: z.string().uuid() }) }),
  asyncHandler(async (req, res) => {
    const existing = await prisma.operationalTask.findUnique({ where: { id: req.params.taskId } });
    if (!existing) throw new ApiError(404, 'Operational task not found');

    const updated = await prisma.operationalTask.update({
      where: { id: existing.id },
      data: {
        isDone: !existing.isDone,
        completedAt: !existing.isDone ? new Date() : null,
      },
    });
    res.status(200).json({ success: true, data: updated });
  })
);

export default router;
