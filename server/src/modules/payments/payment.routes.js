import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { requirePermission } from '../auth/auth.middleware.js';
import { dateToIsoDate, decimalToNumber } from '../../utils/enumMappers.js';

const router = Router();

const METHOD_MAP = {
  upi: 'UPI',
  bank_transfer: 'BANK_TRANSFER',
  'bank transfer': 'BANK_TRANSFER',
  credit_card: 'CREDIT_CARD',
  'credit card': 'CREDIT_CARD',
  debit_card: 'DEBIT_CARD',
  'debit card': 'DEBIT_CARD',
  cash: 'CASH',
  cheque: 'CHEQUE',
  other: 'OTHER',
};

const createPaymentSchema = z.object({
  bookingId: z.string().uuid(),
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  method: z.string().default('UPI'),
  transactionRef: z.string().optional().nullable(),
  paidAt: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

function formatPayment(p) {
  return {
    id: p.id,
    receiptNumber: p.receiptNumber,
    bookingId: p.bookingId,
    bookingRef: p.booking?.bookingReference || '',
    customerId: p.booking?.customerId || null,
    customerName: p.booking?.customer?.fullName || '—',
    amount: decimalToNumber(p.amount),
    method: p.method,
    reference: p.transactionRef || '',
    date: dateToIsoDate(p.paidAt),
    status: p.status,
    notes: p.notes || '',
  };
}

router.get(
  '/',
  requirePermission('payment.view'),
  asyncHandler(async (req, res) => {
    const where = req.query.bookingId ? { bookingId: String(req.query.bookingId) } : {};
    const rows = await prisma.payment.findMany({
      where,
      include: {
        booking: {
          include: { customer: { select: { id: true, fullName: true } } },
        },
      },
      orderBy: { paidAt: 'desc' },
    });
    res.status(200).json({ success: true, data: rows.map(formatPayment) });
  })
);

router.get(
  '/:id/receipt',
  requirePermission('payment.view'),
  validate({ params: z.object({ id: z.string().uuid() }) }),
  asyncHandler(async (req, res) => {
    const payment = await prisma.payment.findUnique({
      where: { id: req.params.id },
      include: {
        booking: {
          include: {
            customer: { select: { fullName: true, customerCode: true, phone: true, email: true } },
            trip: { select: { destination: true, startDate: true, endDate: true } },
            payments: true,
          },
        },
      },
    });
    if (!payment) throw new ApiError(404, 'Payment not found');

    const totalBooking = decimalToNumber(payment.booking.totalAmount);
    const totalPaid = payment.booking.payments
      .filter((p) => p.status !== 'REFUNDED' && p.status !== 'FAILED')
      .reduce((s, p) => s + decimalToNumber(p.amount), 0);

    res.status(200).json({
      success: true,
      data: {
        ...formatPayment(payment),
        bookingTotal: totalBooking,
        totalPaidToDate: totalPaid,
        remainingBalance: Math.max(0, totalBooking - totalPaid),
        customer: payment.booking.customer,
        destination: payment.booking.trip?.destination || '',
      },
    });
  })
);

/**
 * Records an immutable payment transaction using Prisma.Decimal validation.
 * Rejects overpayments exceeding the booking's remaining balance.
 */
router.post(
  '/',
  requirePermission('payment.record'),
  validate({ body: createPaymentSchema }),
  asyncHandler(async (req, res) => {
    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: req.body.bookingId },
        include: {
          customer: { select: { id: true, fullName: true } },
          payments: true,
          invoices: true,
        },
      });
      if (!booking) throw new ApiError(404, 'Booking not found');
      if (booking.status === 'CANCELLED') {
        throw new ApiError(400, 'Cannot record a payment against a cancelled booking.');
      }

      const amount = new Prisma.Decimal(req.body.amount);
      const totalAmount = new Prisma.Decimal(booking.totalAmount);
      const alreadyPaid = booking.payments
        .filter((p) => p.status !== 'REFUNDED' && p.status !== 'FAILED')
        .reduce((acc, p) => acc.add(new Prisma.Decimal(p.amount)), new Prisma.Decimal(0));
      const remaining = totalAmount.sub(alreadyPaid);

      if (amount.gt(remaining)) {
        throw new ApiError(
          400,
          `Payment of ₹${amount.toString()} exceeds remaining balance of ₹${remaining.toString()}.`
        );
      }

      const count = await tx.payment.count();
      const receiptNumber = `PAY-2026-${String(92 + count).padStart(4, '0')}`;
      const normalizedMethod =
        METHOD_MAP[String(req.body.method).trim().toLowerCase()] || 'UPI';

      const linkedInvoice = booking.invoices[0] || null;

      const payment = await tx.payment.create({
        data: {
          receiptNumber,
          bookingId: booking.id,
          invoiceId: linkedInvoice?.id || null,
          amount,
          method: normalizedMethod,
          status: 'VERIFIED',
          transactionRef: req.body.transactionRef || null,
          paidAt: req.body.paidAt ? new Date(req.body.paidAt) : new Date(),
          notes: req.body.notes || null,
        },
        include: {
          booking: {
            include: { customer: { select: { id: true, fullName: true } } },
          },
        },
      });

      const newPaid = alreadyPaid.add(amount);
      const newBalance = totalAmount.sub(newPaid);

      if (linkedInvoice) {
        await tx.invoice.update({
          where: { id: linkedInvoice.id },
          data: {
            status: newBalance.lte(0) ? 'PAID' : 'PARTIALLY_PAID',
          },
        });
      }

      await tx.activity.create({
        data: {
          type: 'payment',
          title: 'Payment recorded',
          detail: `₹${amount.toString()} via ${normalizedMethod} for ${booking.bookingReference} (${booking.customer.fullName})`,
          entityType: 'Payment',
          entityId: payment.id,
          customerId: booking.customerId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user?.id || null,
          entityType: 'Payment',
          entityId: payment.id,
          action: 'PAYMENT_RECORDED',
          changes: {
            bookingReference: booking.bookingReference,
            amount: amount.toString(),
            newPaid: newPaid.toString(),
            remainingBalance: newBalance.toString(),
          },
          ipAddress: req.ip,
        },
      });

      return {
        payment: formatPayment(payment),
        summary: {
          bookingTotal: decimalToNumber(totalAmount),
          totalPaid: decimalToNumber(newPaid),
          remainingBalance: decimalToNumber(newBalance),
        },
      };
    });

    res.status(201).json({ success: true, data: result.payment, summary: result.summary });
  })
);

export default router;
