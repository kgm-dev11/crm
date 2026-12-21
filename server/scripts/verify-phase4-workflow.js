import { createApp } from '../src/app.js';
import { disconnectDatabase, prisma } from '../src/config/database.js';

const app = createApp();
const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

async function req(method, path, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

let ids = {};

try {
  // 1. Create Lead (Arun Kumar E2E Test)
  const lead = await req('POST', '/api/leads', {
    customerName: 'Arun Kumar E2E',
    phone: '+91 99999 48000',
    email: 'arun.e2e@example.in',
    destination: 'Munnar',
    travelDate: '2026-12-26',
    returnDate: '2026-12-29',
    adults: 3,
    children: 1,
    budget: 48000,
    source: 'WhatsApp',
    notes: '4D/3N Munnar family trip E2E workflow test',
  });
  ids.leadId = lead.json.data.id;
  console.log('STEP_1_CREATE_LEAD:', lead.status, lead.json.data.ref);

  // 2. Add Lead follow-up task
  const task = await req('POST', '/api/tasks', {
    title: 'Follow up Arun Kumar E2E on WhatsApp',
    type: 'WhatsApp',
    priority: 'High',
    dueDate: '2026-12-20',
    leadId: ids.leadId,
  });
  ids.taskId = task.json.data.id;
  console.log('STEP_2_CREATE_TASK:', task.status, task.json.data.status);

  // 3. Convert Lead -> Customer + Trip
  const conv = await req('POST', `/api/leads/${ids.leadId}/convert`);
  ids.customerId = conv.json.data.customer.id;
  ids.tripId = conv.json.data.trip.id;
  console.log('STEP_3_CONVERT_LEAD:', conv.status, conv.json.data.customer.code, conv.json.data.trip.code);

  // 3b. Verify duplicate conversion prevention (409)
  const dupConv = await req('POST', `/api/leads/${ids.leadId}/convert`);
  console.log('GUARD_DUPLICATE_LEAD_CONVERT:', dupConv.status, dupConv.json.success);

  // 4. Create Itinerary (4 days / 3 nights)
  const itin = await req('POST', '/api/itineraries', {
    title: 'Munnar E2E 4D/3N Itinerary',
    tripId: ids.tripId,
    days: [
      { dayNumber: 1, title: 'Arrival & Munnar Drive', hotelName: 'Tea County', items: [{ title: 'Airport Pickup', type: 'TRANSFER' }] },
      { dayNumber: 2, title: 'Eravikulam & Tea Museum', hotelName: 'Tea County', items: [{ title: 'Eravikulam Park', type: 'SIGHTSEEING' }] },
      { dayNumber: 3, title: 'Top Station & Spice Walk', hotelName: 'Tea County', items: [{ title: 'Top Station', type: 'SIGHTSEEING' }] },
      { dayNumber: 4, title: 'Return Transfer', items: [{ title: 'Cochin Drop', type: 'TRANSFER' }] },
    ],
  });
  ids.itineraryId = itin.json.data.id;
  console.log('STEP_4_CREATE_ITINERARY:', itin.status, 'days=', itin.json.data.durationDays);

  // 5. Create Quotation (backend Decimal calculation -> EXACT ₹48,000!)
  const qt = await req('POST', '/api/quotations', {
    customerId: ids.customerId,
    tripId: ids.tripId,
    itineraryId: ids.itineraryId,
    marginAmount: 8000,
    discountAmount: 0,
    taxAmount: 2000,
    items: [
      { category: 'Hotel', description: 'Tea County Munnar 3N (2 Rooms)', quantity: 1, unitCost: 20000 },
      { category: 'Transport', description: 'Private AC Innova Crysta 4D', quantity: 1, unitCost: 10000 },
      { category: 'Activities', description: 'Eravikulam & Boating', quantity: 1, unitCost: 6000 },
      { category: 'Other', description: 'Permits & Misc', quantity: 1, unitCost: 2000 },
    ],
  });
  ids.quotationId = qt.json.data.id;
  console.log('STEP_5_CREATE_QUOTATION:', qt.status, qt.json.data.number, 'total=', qt.json.data.totalAmount);

  // 5b. Guard: block booking conversion while DRAFT
  const unapprovedBk = await req('POST', `/api/quotations/${ids.quotationId}/convert-to-booking`);
  console.log('GUARD_UNAPPROVED_BOOKING:', unapprovedBk.status, unapprovedBk.json.success);

  // 6. Send & Approve Quotation
  const sent = await req('PATCH', `/api/quotations/${ids.quotationId}/status`, { status: 'SENT' });
  console.log('STEP_6_SEND_QUOTATION:', sent.status, sent.json.data.status);

  const approved = await req('POST', `/api/quotations/${ids.quotationId}/approve`);
  console.log('STEP_7_APPROVE_QUOTATION:', approved.status, approved.json.data.status);

  // 7b. Guard: invalid transition APPROVED -> DRAFT
  const invalidTrans = await req('PATCH', `/api/quotations/${ids.quotationId}/status`, { status: 'DRAFT' });
  console.log('GUARD_INVALID_TRANSITION:', invalidTrans.status, invalidTrans.json.success);

  // 8. Convert Approved Quotation -> Booking
  const bk = await req('POST', `/api/quotations/${ids.quotationId}/convert-to-booking`);
  ids.bookingId = bk.json.data.id;
  console.log('STEP_8_CONVERT_BOOKING:', bk.status, bk.json.data.bookingReference, 'total=', bk.json.data.totalAmount);

  // 8b. Guard: duplicate booking conversion (409)
  const dupBk = await req('POST', `/api/quotations/${ids.quotationId}/convert-to-booking`);
  console.log('GUARD_DUPLICATE_BOOKING:', dupBk.status, dupBk.json.success);

  // 9. Record ₹15,000 advance payment & verify ₹33,000 balance
  const pay = await req('POST', '/api/payments', {
    bookingId: ids.bookingId,
    amount: 15000,
    method: 'UPI',
    transactionRef: 'UPI/E2E-TEST-15000',
  });
  ids.paymentId = pay.json.data.id;
  console.log('STEP_9_ADVANCE_PAYMENT:', pay.status, 'paid=', pay.json.summary.totalPaid, 'balance=', pay.json.summary.remainingBalance);

  // 9b. Guard: overpayment > ₹33,000 rejected (400)
  const overPay = await req('POST', '/api/payments', {
    bookingId: ids.bookingId,
    amount: 34000,
    method: 'UPI',
  });
  console.log('GUARD_OVERPAYMENT:', overPay.status, overPay.json.success);

  // 10. Receipt check
  const receipt = await req('GET', `/api/payments/${ids.paymentId}/receipt`);
  console.log('STEP_10_RECEIPT:', receipt.status, 'remaining=', receipt.json.data.remainingBalance);

  // 11. Operations: add hotel + vehicle + toggle 1 task
  const hotel = await req('POST', `/api/operations/${ids.bookingId}/hotel`, {
    hotelName: 'Tea County Munnar',
    confirmationNumber: 'TCM-E2E-001',
    status: 'CONFIRMED',
  });
  console.log('STEP_11_HOTEL_RES:', hotel.status, hotel.json.data.confirmationNumber);

  const vehicle = await req('POST', `/api/operations/${ids.bookingId}/vehicle`, {
    vehicleType: 'Innova Crysta',
    vehicleNumber: 'KL-06-G-9999',
    driverName: 'Suresh Babu',
    pickupDetails: 'Cochin Airport 09:30 AM',
  });
  console.log('STEP_12_VEHICLE:', vehicle.status, vehicle.json.data.vehicleNumber);

  const bkDetail = await req('GET', `/api/bookings/${ids.bookingId}`);
  const firstOpsTask = bkDetail.json.data.operationalTasks[0];
  const toggled = await req('PATCH', `/api/operations/tasks/${firstOpsTask.id}/toggle`);
  console.log('STEP_13_TOGGLE_OPS_TASK:', toggled.status, 'isDone=', toggled.json.data.isDone);
} finally {
  // Clean up E2E test records cleanly
  try {
    if (ids.paymentId) await prisma.payment.delete({ where: { id: ids.paymentId } });
    if (ids.bookingId) await prisma.booking.delete({ where: { id: ids.bookingId } });
    if (ids.quotationId) await prisma.quotation.delete({ where: { id: ids.quotationId } });
    if (ids.itineraryId) await prisma.itinerary.delete({ where: { id: ids.itineraryId } });
    if (ids.taskId) await prisma.task.delete({ where: { id: ids.taskId } });
    if (ids.tripId) await prisma.trip.delete({ where: { id: ids.tripId } });
    if (ids.leadId) await prisma.lead.delete({ where: { id: ids.leadId } });
    if (ids.customerId) await prisma.customer.delete({ where: { id: ids.customerId } });
    await prisma.activity.deleteMany({ where: { detail: { contains: 'E2E' } } });
    await prisma.auditLog.deleteMany({
      where: { entityId: { in: Object.values(ids).filter(Boolean) } },
    });
    console.log('CLEANUP: OK');
  } catch (cleanupErr) {
    console.error('CLEANUP_WARN:', cleanupErr.message);
  }
  server.close();
  await disconnectDatabase();
}
