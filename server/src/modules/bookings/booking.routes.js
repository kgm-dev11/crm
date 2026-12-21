import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { requirePermission } from '../auth/auth.middleware.js';
import {
  BOOKING_STATUS_TO_LABEL,
  dateToIsoDate,
  decimalToNumber,
} from '../../utils/enumMappers.js';

const router = Router();

const BOOKING_INCLUDE = {
  customer: { select: { id: true, fullName: true, customerCode: true, phone: true, email: true, city: true, state: true } },
  trip: { select: { id: true, tripCode: true, destination: true, startDate: true, endDate: true, adultsCount: true, childrenCount: true } },
  quotation: { select: { id: true, quotationNumber: true, totalAmount: true } },
  payments: { orderBy: { paidAt: 'desc' } },
  hotelReservations: { orderBy: { createdAt: 'desc' } },
  vehicleAssignments: { orderBy: { createdAt: 'desc' } },
  operationalTasks: { orderBy: { sortOrder: 'asc' } },
  statusHistory: { orderBy: { changedAt: 'desc' } },
};

function formatBooking(b) {
  const totalAmount = decimalToNumber(b.totalAmount);
  const advancePaid = b.payments
    .filter((p) => p.status !== 'REFUNDED' && p.status !== 'FAILED')
    .reduce((sum, p) => sum + decimalToNumber(p.amount), 0);
  const balance = Math.max(0, totalAmount - advancePaid);
  const paymentStatus =
    advancePaid <= 0 ? 'Pending' : balance === 0 ? 'Paid' : 'Partially Paid';

  const opsDone = b.operationalTasks.filter((t) => t.isDone).length;
  const opsTotal = b.operationalTasks.length;

  return {
    id: b.id,
    ref: b.bookingReference,
    customerId: b.customerId,
    customerName: b.customer?.fullName || '—',
    customer: b.customer,
    quotationId: b.quotationId,
    quotationNumber: b.quotation?.quotationNumber || '—',
    tripId: b.tripId,
    destination: b.trip?.destination || '—',
    travelDate: dateToIsoDate(b.trip?.startDate),
    returnDate: dateToIsoDate(b.trip?.endDate),
    travellers: b.trip ? b.trip.adultsCount + b.trip.childrenCount : 0,
    totalAmount,
    advancePaid,
    balance,
    paymentStatus,
    status: BOOKING_STATUS_TO_LABEL[b.status] || b.status,
    notes: b.notes || '',
    createdAt: dateToIsoDate(b.createdAt),
    payments: b.payments.map((p) => ({
      id: p.id,
      receiptNumber: p.receiptNumber,
      amount: decimalToNumber(p.amount),
      method: p.method,
      reference: p.transactionRef || '',
      date: dateToIsoDate(p.paidAt),
      status: p.status,
      notes: p.notes || '',
    })),
    readiness: {
      done: opsDone,
      total: opsTotal,
      percent: opsTotal > 0 ? Math.round((opsDone / opsTotal) * 100) : 0,
    },
    hotelReservations: b.hotelReservations,
    vehicleAssignments: b.vehicleAssignments,
    operationalTasks: b.operationalTasks,
  };
}

router.get(
  '/',
  requirePermission('booking.view'),
  asyncHandler(async (_req, res) => {
    const rows = await prisma.booking.findMany({
      include: BOOKING_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ success: true, data: rows.map(formatBooking) });
  })
);

router.get(
  '/:id',
  requirePermission('booking.view'),
  validate({ params: z.object({ id: z.string().uuid() }) }),
  asyncHandler(async (req, res) => {
    const row = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: BOOKING_INCLUDE,
    });
    if (!row) throw new ApiError(404, 'Booking not found');
    res.status(200).json({ success: true, data: formatBooking(row) });
  })
);

router.patch(
  '/:id/status',
  requirePermission('booking.update_status'),
  validate({
    params: z.object({ id: z.string().uuid() }),
    body: z.object({ status: z.string().min(1), note: z.string().optional() }),
  }),
  asyncHandler(async (req, res) => {
    const nextStatus = req.body.status.trim().toUpperCase().replace(/\s+/g, '_');
    const existing = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new ApiError(404, 'Booking not found');

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.booking.update({
        where: { id: existing.id },
        data: { status: nextStatus },
        include: BOOKING_INCLUDE,
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: existing.id,
          fromStatus: existing.status,
          toStatus: nextStatus,
          note: req.body.note || null,
        },
      });

      return row;
    });

    res.status(200).json({ success: true, data: formatBooking(updated) });
  })
);

export default router;
