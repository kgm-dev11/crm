import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import 'dotenv/config';
import { prisma } from '../src/config/database.js';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/modules/auth/auth.service.js';

const runTag = crypto.randomBytes(4).toString('hex');
const createdUserIds = [];
const createdLeadIds = [];
const createdCustomerIds = [];
const createdTripIds = [];
const createdQuotationIds = [];
const createdBookingIds = [];
const createdPaymentIds = [];

function parseCookies(setCookieHeaders = []) {
  const jar = {};
  for (const h of setCookieHeaders) {
    const [pair] = h.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) {
      jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
    }
  }
  return jar;
}

function cookieHeader(jar) {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

async function req(baseUrl, path, { method = 'GET', body, cookies = {}, csrfToken = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const c = cookieHeader(cookies);
  if (c) headers.Cookie = c;
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const setCookie = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const nextCookies = { ...cookies, ...parseCookies(setCookie) };
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/pdf')
    ? Buffer.from(await res.arrayBuffer())
    : await res.json().catch(() => ({}));

  return { status: res.status, headers: res.headers, cookies: nextCookies, data };
}

async function createTempUser(roleName, isActive = true) {
  const stateTag = isActive ? 'active' : 'inactive';
  const email = `p6a-${roleName.toLowerCase()}-${stateTag}-${runTag}@example.test`;
  const password = crypto.randomBytes(12).toString('base64url') + '!A1';
  const passwordHash = await hashPassword(password);

  const role = await prisma.role.upsert({
    where: { name: roleName },
    update: {},
    create: { name: roleName, description: `Phase 6A role ${roleName}` },
  });

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: `Test ${roleName}`,
      department: roleName,
      jobTitle: roleName,
      isActive,
      roleAssignments: { create: { roleId: role.id } },
    },
  });
  createdUserIds.push(user.id);
  return { user, email, password };
}

async function cleanup() {
  for (const pId of createdPaymentIds) {
    await prisma.payment.deleteMany({ where: { id: pId } });
  }
  for (const bId of createdBookingIds) {
    await prisma.operationalTask.deleteMany({ where: { bookingId: bId } });
    await prisma.bookingStatusHistory.deleteMany({ where: { bookingId: bId } });
    await prisma.bookingTraveller.deleteMany({ where: { bookingId: bId } });
    await prisma.payment.deleteMany({ where: { bookingId: bId } });
    await prisma.booking.deleteMany({ where: { id: bId } });
  }
  for (const qId of createdQuotationIds) {
    await prisma.quotationVersion.deleteMany({ where: { quotationId: qId } });
    await prisma.quotationItem.deleteMany({ where: { quotationId: qId } });
    await prisma.quotation.deleteMany({ where: { id: qId } });
  }
  for (const tId of createdTripIds) {
    await prisma.trip.deleteMany({ where: { id: tId } });
  }
  for (const lId of createdLeadIds) {
    await prisma.leadActivity.deleteMany({ where: { leadId: lId } });
    await prisma.leadAssignment.deleteMany({ where: { leadId: lId } });
    await prisma.lead.deleteMany({ where: { id: lId } });
  }
  for (const cId of createdCustomerIds) {
    await prisma.activity.deleteMany({ where: { customerId: cId } });
    await prisma.customerNote.deleteMany({ where: { customerId: cId } });
    await prisma.traveller.deleteMany({ where: { customerId: cId } });
    await prisma.customer.deleteMany({ where: { id: cId } });
  }
  for (const uId of createdUserIds) {
    await prisma.auditLog.deleteMany({ where: { actorId: uId } });
    await prisma.auditLog.deleteMany({ where: { entityId: uId } });
    await prisma.userSession.deleteMany({ where: { userId: uId } });
    await prisma.userRoleAssignment.deleteMany({ where: { userId: uId } });
    await prisma.user.deleteMany({ where: { id: uId } });
  }
  await prisma.auditLog.deleteMany({ where: { entityId: { contains: runTag } } });
}

async function loginAs(baseUrl, email, password) {
  const res = await req(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.data)}`);
  assert(res.cookies.pv_crm_session, 'Missing HttpOnly session cookie');
  const csrf = res.data.data.csrfToken;
  assert(csrf, 'Missing CSRF token');
  return { cookies: res.cookies, csrf };
}

async function main() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Unauthenticated protected route -> 401
    const unauth = await req(baseUrl, '/api/quotations');
    assert.equal(unauth.status, 401);
    console.log('PASS [1]: Unauthenticated GET /api/quotations -> 401');

    // Create temp users for each role
    const owner = await createTempUser('OWNER', true);
    const admin = await createTempUser('ADMIN', true);
    const sales = await createTempUser('SALES', true);
    const ops = await createTempUser('OPERATIONS', true);
    const accounts = await createTempUser('ACCOUNTS', true);
    const inactive = await createTempUser('SALES', false);

    // 2. Reject incorrect credentials (generic message)
    const badPw = await req(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: sales.email, password: 'wrong-password-123' },
    });
    const noEmail = await req(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: `missing-${runTag}@example.test`, password: 'wrong-password-123' },
    });
    assert.equal(badPw.status, 401);
    assert.equal(noEmail.status, 401);
    assert.equal(badPw.data.error.message, noEmail.data.error.message);
    console.log('PASS [2]: Generic 401 for wrong password and unknown email');

    // 3. Reject inactive employee -> 403
    const inactiveLogin = await req(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: inactive.email, password: inactive.password },
    });
    assert.equal(inactiveLogin.status, 403);
    console.log('PASS [3]: Inactive employee blocked (403)');

    // 4. Login all 5 active roles
    const ownerAuth = await loginAs(baseUrl, owner.email, owner.password);
    const adminAuth = await loginAs(baseUrl, admin.email, admin.password);
    const salesAuth = await loginAs(baseUrl, sales.email, sales.password);
    const opsAuth = await loginAs(baseUrl, ops.email, ops.password);
    const acctAuth = await loginAs(baseUrl, accounts.email, accounts.password);
    console.log('PASS [4]: All 5 roles logged in with HttpOnly session cookie + CSRF');

    // 5. CSRF protection on state-changing request
    const noCsrf = await req(baseUrl, '/api/leads', {
      method: 'POST',
      cookies: salesAuth.cookies,
      body: { customerName: 'No CSRF Test', phone: '9000000000', destination: 'Munnar' },
    });
    assert.equal(noCsrf.status, 403);
    console.log('PASS [5]: Missing CSRF token blocked (403)');

    // 6. SALES creates lead & converts -> customer + trip
    const leadRes = await req(baseUrl, '/api/leads', {
      method: 'POST',
      cookies: salesAuth.cookies,
      csrfToken: salesAuth.csrf,
      body: {
        customerName: `P6A Customer ${runTag}`,
        phone: '+91 90001 12345',
        email: `cust-${runTag}@example.test`,
        destination: 'Munnar',
        adults: 2,
        children: 0,
        budget: 45000,
        source: 'WhatsApp',
      },
    });
    assert.equal(leadRes.status, 201);
    const leadId = leadRes.data.data.id;
    createdLeadIds.push(leadId);

    const convRes = await req(baseUrl, `/api/leads/${leadId}/convert`, {
      method: 'POST',
      cookies: salesAuth.cookies,
      csrfToken: salesAuth.csrf,
    });
    assert.equal(convRes.status, 200);
    const customerId = convRes.data.data.customer.id;
    const tripId = convRes.data.data.trip.id;
    createdCustomerIds.push(customerId);
    createdTripIds.push(tripId);
    console.log('PASS [6]: SALES created and converted lead -> customer & trip');

    // 7. SALES creates quotation -> internal costs & profit REDACTED in response
    const qtRes = await req(baseUrl, '/api/quotations', {
      method: 'POST',
      cookies: salesAuth.cookies,
      csrfToken: salesAuth.csrf,
      body: {
        customerId,
        tripId,
        taxRate: 5,
        items: [
          {
            category: 'Hotel Accommodation',
            description: 'Munnar Test Stay',
            unitType: 'PER_ROOM',
            quantity: 1,
            multiplier: 2,
            supplierCostPerUnit: 5000,
            markupType: 'FIXED',
            markupValue: 2000,
            isTaxable: true,
          },
        ],
      },
    });
    assert.equal(qtRes.status, 201);
    const qt = qtRes.data.data;
    createdQuotationIds.push(qt.id);
    assert.equal(qt.supplierCostTotal, undefined, 'SALES must not receive supplierCostTotal');
    assert.equal(qt.marginAmount, undefined, 'SALES must not receive marginAmount');
    assert.equal(qt.netProfit, undefined, 'SALES must not receive netProfit');
    assert.equal(qt.pricingConfig, undefined, 'SALES must not receive pricingConfig');
    console.log('PASS [7]: SALES quotation response redacts supplier cost & profit');

    // 8. SALES blocked from approve, status->APPROVED, convert-booking, internal snapshot, payments
    assert.equal(
      (await req(baseUrl, `/api/quotations/${qt.id}/approve`, { method: 'POST', cookies: salesAuth.cookies, csrfToken: salesAuth.csrf })).status,
      403
    );
    assert.equal(
      (await req(baseUrl, `/api/quotations/${qt.id}/status`, { method: 'PATCH', cookies: salesAuth.cookies, csrfToken: salesAuth.csrf, body: { status: 'APPROVED' } })).status,
      403
    );
    assert.equal(
      (await req(baseUrl, `/api/quotations/${qt.id}/convert-to-booking`, { method: 'POST', cookies: salesAuth.cookies, csrfToken: salesAuth.csrf })).status,
      403
    );
    assert.equal(
      (await req(baseUrl, `/api/quotations/${qt.id}/revisions/1`, { cookies: salesAuth.cookies })).status,
      403
    );
    assert.equal(
      (await req(baseUrl, '/api/payments', { method: 'POST', cookies: salesAuth.cookies, csrfToken: salesAuth.csrf, body: { bookingId: '00000000-0000-0000-0000-000000000000', amount: 1000 } })).status,
      403
    );
    console.log('PASS [8]: SALES blocked from approve/status-bypass/booking/internal-snapshot/payment (403)');

    // 9. OPERATIONS blocked from payments, approve, audit logs
    assert.equal(
      (await req(baseUrl, '/api/payments', { cookies: opsAuth.cookies })).status,
      403
    );
    assert.equal(
      (await req(baseUrl, `/api/quotations/${qt.id}/approve`, { method: 'POST', cookies: opsAuth.cookies, csrfToken: opsAuth.csrf })).status,
      403
    );
    assert.equal(
      (await req(baseUrl, '/api/employees/audit-logs', { cookies: opsAuth.cookies })).status,
      403
    );
    console.log('PASS [9]: OPERATIONS blocked from finance, approval & audit logs (403)');

    // 10. ACCOUNTS blocked from employee admin & operations; CAN view internal cost & profit
    assert.equal(
      (await req(baseUrl, '/api/employees', { method: 'POST', cookies: acctAuth.cookies, csrfToken: acctAuth.csrf, body: { fullName: 'Hack', email: `hack-${runTag}@example.test`, role: 'ADMIN', password: 'Password123!' } })).status,
      403
    );
    assert.equal(
      (await req(baseUrl, '/api/operations', { cookies: acctAuth.cookies })).status,
      403
    );
    const acctQt = await req(baseUrl, `/api/quotations/${qt.id}`, { cookies: acctAuth.cookies });
    assert.equal(acctQt.status, 200);
    assert.equal(typeof acctQt.data.data.supplierCostTotal, 'number');
    assert.equal(typeof acctQt.data.data.marginAmount, 'number');
    console.log('PASS [10]: ACCOUNTS blocked from admin/ops (403), sees cost & profit');

    // 11. ADMIN cannot escalate/create OWNER
    const escalate = await req(baseUrl, '/api/employees', {
      method: 'POST',
      cookies: adminAuth.cookies,
      csrfToken: adminAuth.csrf,
      body: {
        fullName: 'Fake Owner',
        email: `fakeowner-${runTag}@example.test`,
        role: 'OWNER',
        password: 'StrongPassword123!',
      },
    });
    assert.equal(escalate.status, 403);
    console.log('PASS [11]: ADMIN cannot create OWNER account (403)');

    // 12. Full workflow: SALES downloads PDF -> OWNER approves & converts -> ACCOUNTS records payment
    const pdfRes = await req(baseUrl, `/api/quotations/${qt.id}/pdf`, { cookies: salesAuth.cookies });
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.data.subarray(0, 4).toString(), '%PDF');

    const apprRes = await req(baseUrl, `/api/quotations/${qt.id}/approve`, {
      method: 'POST',
      cookies: ownerAuth.cookies,
      csrfToken: ownerAuth.csrf,
    });
    assert.equal(apprRes.status, 200);

    const bkRes = await req(baseUrl, `/api/quotations/${qt.id}/convert-to-booking`, {
      method: 'POST',
      cookies: ownerAuth.cookies,
      csrfToken: ownerAuth.csrf,
    });
    assert.equal(bkRes.status, 201);
    const bookingId = bkRes.data.data.id;
    createdBookingIds.push(bookingId);

    const payRes = await req(baseUrl, '/api/payments', {
      method: 'POST',
      cookies: acctAuth.cookies,
      csrfToken: acctAuth.csrf,
      body: { bookingId, amount: 5000, method: 'UPI', transactionRef: `TXN-${runTag}` },
    });
    assert.equal(payRes.status, 201);
    createdPaymentIds.push(payRes.data.data.id);
    console.log('PASS [12]: End-to-end authorized PDF -> approve -> booking -> payment');

    // 13. OWNER accesses audit logs & existing historical QT-2026-0301
    const auditRes = await req(baseUrl, '/api/employees/audit-logs', { cookies: ownerAuth.cookies });
    assert.equal(auditRes.status, 200);
    assert(auditRes.data.data.length > 0);
    const qtsOwner = await req(baseUrl, '/api/quotations', { cookies: ownerAuth.cookies });
    assert(qtsOwner.data.data.some((row) => row.number === 'QT-2026-0301'));
    console.log('PASS [13]: OWNER accesses audit logs & historical QT-2026-0301');

    // 14. Logout invalidates session cookie
    await req(baseUrl, '/api/auth/logout', { method: 'POST', cookies: opsAuth.cookies });
    const afterLogout = await req(baseUrl, '/api/bookings', { cookies: opsAuth.cookies });
    assert.equal(afterLogout.status, 401);
    console.log('PASS [14]: Logged-out session rejected with 401');

    // 15. Deactivating employee immediately revokes active session
    const deactivate = await req(baseUrl, `/api/employees/${sales.user.id}/status`, {
      method: 'PATCH',
      cookies: ownerAuth.cookies,
      csrfToken: ownerAuth.csrf,
      body: { isActive: false },
    });
    assert.equal(deactivate.status, 200);
    const afterDeactivate = await req(baseUrl, '/api/leads', { cookies: salesAuth.cookies });
    assert.equal(afterDeactivate.status, 401);
    console.log('PASS [15]: Deactivated employee session immediately revoked (401)');

    // 16. Expired session rejected with 401
    await prisma.userSession.updateMany({
      where: { userId: accounts.user.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const afterExpire = await req(baseUrl, '/api/payments', { cookies: acctAuth.cookies });
    assert.equal(afterExpire.status, 401);
    console.log('PASS [16]: Expired session rejected with 401');

    // 17. Rate limiting returns 429
    let got429 = false;
    for (let i = 0; i < 15; i += 1) {
      const rl = await req(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: `rl-${runTag}@example.test`, password: 'nope' },
      });
      if (rl.status === 429) {
        got429 = true;
        break;
      }
    }
    assert(got429, 'Expected login rate limiter to return 429');
    console.log('PASS [17]: Login rate limiter returned 429');

    console.log('\nALL 17 PHASE 6A SECURITY & RBAC TESTS PASSED!');
  } finally {
    server.close();
    await cleanup();
    await prisma.$disconnect();
    console.log('CLEANUP: OK');
  }
}

await main();
