import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp } from '../src/app.js';
import { disconnectDatabase, prisma } from '../src/config/database.js';
import { hashPassword } from '../src/modules/auth/auth.service.js';

const app = createApp();
const server = app.listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

const runTag = crypto.randomBytes(4).toString('hex');
let authCookie = '';
let csrfToken = '';
let tempUserId = null;

function extractSessionCookie(res) {
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const line = setCookies.find((c) => c.startsWith('pv_crm_session='));
  return line ? line.split(';')[0] : '';
}

async function req(method, path, body) {
  const headers = {};
  if (authCookie) headers.Cookie = authCookie;
  if (body) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

let createdIds = { quotationIds: [], bookingId: null, groupId: null, tripId: null, leadId: null, customerId: null };

try {
  // 0a. Create temporary OWNER test account & authenticate via real /api/auth/login
  const email = `alt-test-${runTag}@example.test`;
  const password = crypto.randomBytes(12).toString('base64url') + '!A1';
  const passwordHash = await hashPassword(password);
  const ownerRole = await prisma.role.upsert({
    where: { name: 'OWNER' },
    update: {},
    create: { name: 'OWNER', description: 'Complete CRM access' },
  });
  const tempUser = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: 'Temp Alternatives Test Owner',
      isActive: true,
      roleAssignments: { create: { roleId: ownerRole.id } },
    },
  });
  tempUserId = tempUser.id;

  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loginRes.status, 200, 'Temp OWNER login failed');
  authCookie = extractSessionCookie(loginRes);
  const loginJson = await loginRes.json();
  csrfToken = loginJson.data.csrfToken;
  assert.ok(authCookie && csrfToken, 'Missing session cookie or CSRF token');

  // 0b. Create isolated test customer & trip
  const lead = await req('POST', '/api/leads', {
    customerName: 'Arun 5B3 Test',
    phone: '+91 98888 55503',
    destination: 'Munnar',
    adults: 4,
    source: 'WhatsApp',
  });
  createdIds.leadId = lead.json.data.id;
  const conv = await req('POST', `/api/leads/${createdIds.leadId}/convert`);
  createdIds.customerId = conv.json.data.customer.id;
  createdIds.tripId = conv.json.data.trip.id;

  // 1. Create 3-option comparison group
  const groupRes = await req('POST', '/api/quotations/alternatives', {
    customerId: createdIds.customerId,
    tripId: createdIds.tripId,
    validUntil: '2026-12-31',
    options: [
      {
        optionType: 'BUDGET',
        optionTitle: 'Budget — Standard Stay',
        customerDescription: 'Essential private trip',
        marginAmount: 4500,
        taxRate: 5,
        items: [
          { category: 'Hotel', description: '3★ Hotel 3N', unitType: 'PER_ROOM', quantity: 2, multiplier: 3, supplierCostPerUnit: 2000 },
          { category: 'Transport', description: 'AC Sedan 4D', unitType: 'PER_VEHICLE', quantity: 1, multiplier: 4, supplierCostPerUnit: 1800 },
        ],
      },
      {
        optionType: 'COMFORT',
        optionTitle: 'Comfort — Tea County',
        customerDescription: 'Deluxe resort + Innova',
        marginAmount: 7000,
        taxRate: 5,
        items: [
          { category: 'Hotel', description: 'Tea County 3N', unitType: 'PER_ROOM', quantity: 2, multiplier: 3, supplierCostPerUnit: 3000 },
          { category: 'Transport', description: 'Innova 4D', unitType: 'PER_VEHICLE', quantity: 1, multiplier: 4, supplierCostPerUnit: 2500 },
        ],
      },
      {
        optionType: 'PREMIUM',
        optionTitle: 'Premium — Luxury Resort',
        customerDescription: '5★ valley suite',
        marginAmount: 12000,
        taxRate: 5,
        items: [
          { category: 'Hotel', description: '5★ Suite 3N', unitType: 'PER_ROOM', quantity: 2, multiplier: 3, supplierCostPerUnit: 5500 },
          { category: 'Transport', description: 'VIP Innova 4D', unitType: 'PER_VEHICLE', quantity: 1, multiplier: 4, supplierCostPerUnit: 3200 },
        ],
      },
    ],
  });
  assert.equal(groupRes.status, 201);
  createdIds.groupId = groupRes.json.data.groupId;
  const alts = groupRes.json.data.alternatives;
  createdIds.quotationIds = alts.map((a) => a.id);
  const [budget, comfort, premium] = alts;

  assert.equal(budget.totalAmount, 24885);
  assert.equal(comfort.totalAmount, 36750);
  assert.equal(premium.totalAmount, 60690);
  console.log('PASS_1_CREATE_3_OPTIONS:', budget.totalAmount, comfort.totalAmount, premium.totalAmount);

  // 2. Customer-safe comparison leaks ZERO internal fields
  const cv = await req('GET', `/api/quotations/groups/${createdIds.groupId}/customer-view`);
  assert.equal(cv.status, 200);
  for (const a of cv.json.data.alternatives) {
    assert.equal('supplierCostTotal' in a, false);
    assert.equal('marginAmount' in a, false);
    assert.equal('netProfit' in a, false);
    assert.equal('unitCost' in a.items[0], false);
  }
  console.log('PASS_2_CUSTOMER_VIEW_SAFE: true');

  // 3. Select Comfort as preferred option
  const sel = await req('POST', `/api/quotations/groups/${createdIds.groupId}/select`, {
    quotationId: comfort.id,
  });
  assert.equal(sel.status, 200);
  assert.equal(sel.json.data.selectedQuotationId, comfort.id);
  console.log('PASS_3_SELECT_COMFORT:', sel.json.data.selectedOptionType);

  // 4. Approve Comfort & Convert to Booking
  const appRes = await req('POST', `/api/quotations/${comfort.id}/approve`);
  assert.equal(appRes.status, 200);
  assert.equal(appRes.json.data.status, 'Approved');

  const bk = await req('POST', `/api/quotations/${comfort.id}/convert-to-booking`);
  assert.equal(bk.status, 201);
  createdIds.bookingId = bk.json.data.id;
  console.log('PASS_4_BOOK_COMFORT:', bk.json.data.bookingReference, 'total=', bk.json.data.totalAmount);

  // 5. Duplicate booking of Comfort blocked (409)
  const dup = await req('POST', `/api/quotations/${comfort.id}/convert-to-booking`);
  assert.equal(dup.status, 409);
  console.log('PASS_5_DUPLICATE_BLOCKED:', dup.status);

  // 6. Sibling booking (Premium) blocked (409) even if approved!
  await req('POST', `/api/quotations/${premium.id}/approve`);
  const sib = await req('POST', `/api/quotations/${premium.id}/convert-to-booking`);
  assert.equal(sib.status, 409);
  console.log('PASS_6_SIBLING_BLOCKED:', sib.status);

  // 7. Existing legacy single quotation QT-2026-0301 still intact (₹48,000)
  const list = await req('GET', '/api/quotations');
  const arun = list.json.data.find((q) => q.number === 'QT-2026-0301');
  assert.equal(arun?.totalAmount, 48000);
  console.log('PASS_7_LEGACY_INTACT:', arun.number, arun.totalAmount);
} finally {
  if (createdIds.bookingId) await prisma.booking.delete({ where: { id: createdIds.bookingId } });
  if (createdIds.quotationIds.length) {
    await prisma.quotation.deleteMany({ where: { id: { in: createdIds.quotationIds } } });
  }
  if (createdIds.tripId) await prisma.trip.delete({ where: { id: createdIds.tripId } });
  if (createdIds.leadId) await prisma.lead.delete({ where: { id: createdIds.leadId } });
  if (createdIds.customerId) await prisma.customer.delete({ where: { id: createdIds.customerId } });
  await prisma.activity.deleteMany({
    where: {
      OR: [
        { detail: { contains: '5B3' } },
        { entityId: createdIds.groupId || 'none' },
      ],
    },
  });
  await prisma.auditLog.deleteMany({
    where: {
      OR: [
        { entityId: { in: [...createdIds.quotationIds, createdIds.groupId, createdIds.bookingId, createdIds.leadId].filter(Boolean) } },
        ...(tempUserId ? [{ actorId: tempUserId }, { entityId: tempUserId }] : []),
      ],
    },
  });
  if (tempUserId) {
    await prisma.userSession.deleteMany({ where: { userId: tempUserId } });
    await prisma.userRoleAssignment.deleteMany({ where: { userId: tempUserId } });
    await prisma.user.deleteMany({ where: { id: tempUserId } });
  }
  console.log('CLEANUP: OK');
  server.close();
  await disconnectDatabase();
}
