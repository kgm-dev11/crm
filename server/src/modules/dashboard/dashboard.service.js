import { prisma } from '../../config/database.js';
import {
  BOOKING_STATUS_TO_LABEL,
  dateToIsoDate,
  decimalToNumber,
} from '../../utils/enumMappers.js';

export async function getDashboardSummary() {
  const [leads, bookings, payments] = await Promise.all([
    prisma.lead.findMany({ select: { status: true } }),
    prisma.booking.findMany({
      where: { status: { not: 'CANCELLED' } },
      include: { payments: { select: { amount: true, status: true } } },
    }),
    prisma.payment.findMany({
      where: { status: { in: ['RECORDED', 'VERIFIED'] } },
      select: { amount: true },
    }),
  ]);

  const totalLeads = leads.length;
  const activeEnquiries = leads.filter((l) => !['CONVERTED', 'LOST'].includes(l.status)).length;
  const confirmedBookings = bookings.filter((b) =>
    ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED'].includes(b.status)
  ).length;
  const totalRevenue = payments.reduce((sum, p) => sum + decimalToNumber(p.amount), 0);

  const pendingPayments = bookings.reduce((sum, b) => {
    const paid = b.payments
      .filter((p) => p.status !== 'REFUNDED' && p.status !== 'FAILED')
      .reduce((ps, p) => ps + decimalToNumber(p.amount), 0);
    const total = decimalToNumber(b.totalAmount);
    return sum + Math.max(0, total - paid);
  }, 0);

  const funnel = [
    { stage: 'New', count: leads.filter((l) => l.status === 'NEW').length },
    { stage: 'Contacted', count: leads.filter((l) => l.status === 'CONTACTED').length },
    {
      stage: 'Qualified',
      count: leads.filter((l) => ['QUALIFIED', 'QUOTATION_PENDING'].includes(l.status)).length,
    },
    {
      stage: 'Quoted',
      count: leads.filter((l) => ['QUOTATION_SENT', 'NEGOTIATION'].includes(l.status)).length,
    },
    { stage: 'Converted', count: leads.filter((l) => l.status === 'CONVERTED').length },
  ];

  return {
    totalLeads,
    activeEnquiries,
    confirmedBookings,
    totalRevenue,
    pendingPayments,
    funnel,
  };
}

export async function getDashboardRevenue() {
  const [payments, bookings] = await Promise.all([
    prisma.payment.findMany({
      where: { status: { in: ['RECORDED', 'VERIFIED'] } },
      select: { amount: true, paidAt: true },
      orderBy: { paidAt: 'asc' },
    }),
    prisma.booking.findMany({
      include: { trip: { select: { destination: true } } },
    }),
  ]);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const revenueByMonth = {};
  for (const p of payments) {
    const d = new Date(p.paidAt);
    const key = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
    revenueByMonth[key] = (revenueByMonth[key] || 0) + decimalToNumber(p.amount);
  }

  const destCounts = {};
  for (const b of bookings) {
    const dest = b.trip?.destination || 'Other';
    destCounts[dest] = (destCounts[dest] || 0) + 1;
  }

  return {
    monthly: Object.entries(revenueByMonth).map(([month, revenue]) => ({
      month,
      revenue,
    })),
    popularDestinations: Object.entries(destCounts)
      .map(([name, count]) => ({ name, bookings: count }))
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 6),
  };
}

export async function getRecentActivities(limit = 10) {
  const rows = await prisma.activity.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { actor: { select: { fullName: true } } },
  });

  return rows.map((a) => ({
    id: a.id,
    type: a.type,
    title: a.title,
    detail: a.detail || '',
    actor: a.actor?.fullName || 'System',
    time: dateToIsoDate(a.createdAt),
    createdAt: a.createdAt.toISOString(),
  }));
}

export async function getUpcomingTrips(limit = 8) {
  const rows = await prisma.booking.findMany({
    where: { status: { in: ['PENDING', 'CONFIRMED', 'IN_PROGRESS'] } },
    include: {
      customer: { select: { id: true, fullName: true } },
      trip: { select: { destination: true, startDate: true, endDate: true, adultsCount: true, childrenCount: true } },
      payments: { select: { amount: true, status: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  return rows.map((b) => {
    const total = decimalToNumber(b.totalAmount);
    const paid = b.payments
      .filter((p) => p.status !== 'REFUNDED' && p.status !== 'FAILED')
      .reduce((s, p) => s + decimalToNumber(p.amount), 0);
    return {
      id: b.id,
      ref: b.bookingReference,
      customerId: b.customerId,
      customerName: b.customer?.fullName || '—',
      destination: b.trip?.destination || '—',
      travelDate: dateToIsoDate(b.trip?.startDate),
      returnDate: dateToIsoDate(b.trip?.endDate),
      travellers: (b.trip?.adultsCount || 0) + (b.trip?.childrenCount || 0),
      totalAmount: total,
      advancePaid: paid,
      balance: Math.max(0, total - paid),
      status: BOOKING_STATUS_TO_LABEL[b.status] || b.status,
    };
  });
}
