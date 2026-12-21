import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp } from '../src/app.js';
import { disconnectDatabase, prisma } from '../src/config/database.js';
import { hashPassword } from '../src/modules/auth/auth.service.js';

const app = createApp();
const server = app.listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;
const tag = crypto.randomBytes(4).toString('hex');

const cleanupIds = {
  users: [],
  customers: [],
  trips: [],
  packages: [],
  quotations: [],
  bookings: [],
};

function getSessionCookie(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const found = list.find((c) => c.startsWith('pv_crm_session='));
  return found ? found.split(';')[0] : '';
}

async function createAndLogin(roleName) {
  const email = `p7b-${roleName.toLowerCase()}-${tag}@example.test`;
  const password = crypto.randomBytes(12).toString('base64url') + '!A1';
  const passwordHash = await hashPassword(password);
  const role = await prisma.role.upsert({
    where: { name: roleName },
    update: {},
    create: { name: roleName, description: `Role ${roleName}` },
  });
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: `P7B ${roleName}`,
      isActive: true,
      roleAssignments: { create: { roleId: role.id } },
    },
  });
  cleanupIds.users.push(user.id);

  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200);
  const cookie = getSessionCookie(res);
  const csrf = (await res.json()).data.csrfToken;
  return { user, cookie, csrf };
}

async function req(auth, method, path, body) {
  const headers = { Cookie: auth.cookie };
  if (body) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) {
    headers['X-CSRF-Token'] = auth.csrf;
  }
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function main() {
  try {
    const owner = await createAndLogin('OWNER');
    const sales = await createAndLogin('SALES');

    // Create temp customer with linked trip
    const cRes = await req(owner, 'POST', '/api/customers', {
      fullName: `Archive Cust ${tag}`,
      phone: `+91 91111 ${Math.floor(10000 + Math.random() * 89999)}`,
      email: `cust-${tag}@example.test`,
      city: 'Chennai',
    });
    assert.equal(cRes.status, 201);
    const cust = cRes.json.data;
    cleanupIds.customers.push(cust.id);

    const tRes = await req(owner, 'POST', '/api/trips', {
      title: `Trip ${tag}`,
      destination: 'Munnar',
      customerId: cust.id,
      adultsCount: 2,
    });
    assert.equal(tRes.status, 201);
    const trip = tRes.json.data;
    cleanupIds.trips.push(trip.id);

    // 1. Authorized customer archive
    const archC = await req(owner, 'POST', `/api/customers/${cust.id}/archive`);
    assert.equal(archC.status, 200);
    assert.equal(archC.json.data.isArchived, true);
    const activeCusts = await req(owner, 'GET', '/api/customers');
    assert.equal(activeCusts.json.data.some((c) => c.id === cust.id), false);
    const archivedCusts = await req(owner, 'GET', '/api/customers?archived=true');
    assert.equal(archivedCusts.json.data.some((c) => c.id === cust.id), true);
    console.log('PASS [1]: Authorized customer archive hides from active list');

    // 1b. Duplicate warning when archived customer already exists
    const dupC = await req(owner, 'POST', '/api/customers', {
      fullName: 'Duplicate Attempt',
      phone: cust.phone,
      email: cust.email,
    });
    assert.equal(dupC.status, 409);

    // 2. Customer with trips cannot be permanently deleted
    const delC = await req(owner, 'DELETE', `/api/customers/${cust.id}`);
    assert.equal(delC.status, 409);
    console.log('PASS [2]: Customer with linked trip blocked from hard delete (409)');

    // 3. Customer restoration
    const restC = await req(owner, 'POST', `/api/customers/${cust.id}/restore`);
    assert.equal(restC.status, 200);
    assert.equal(restC.json.data.isArchived, false);
    console.log('PASS [3]: Customer restored successfully');

    // 4. Unused package permanent deletion
    const pUnusedRes = await req(owner, 'POST', '/api/packages', {
      name: `Unused Pkg ${tag}`,
      destination: 'Kodaikanal',
      category: 'Family',
      durationDays: 3,
      durationNights: 2,
      startingPrice: 9500,
    });
    assert.equal(pUnusedRes.status, 201);
    const pUnused = pUnusedRes.json.data;
    const delPkgOk = await req(owner, 'DELETE', `/api/packages/${pUnused.id}`);
    assert.equal(delPkgOk.status, 200);
    console.log('PASS [4]: Unused package permanently deleted');

    // 5. Package referenced by trip cannot be hard-deleted -> archived instead
    const pUsedRes = await req(owner, 'POST', '/api/packages', {
      name: `Used Pkg ${tag}`,
      destination: 'Munnar',
      category: 'Family',
      durationDays: 4,
      durationNights: 3,
      startingPrice: 12000,
    });
    const pUsed = pUsedRes.json.data;
    cleanupIds.packages.push(pUsed.id);
    const tUsedRes = await req(owner, 'POST', '/api/trips', {
      title: `Pkg Trip ${tag}`,
      destination: 'Munnar',
      customerId: cust.id,
      packageId: pUsed.id,
    });
    cleanupIds.trips.push(tUsedRes.json.data.id);

    const delUsedPkg = await req(owner, 'DELETE', `/api/packages/${pUsed.id}`);
    assert.equal(delUsedPkg.status, 409);
    const archPkg = await req(owner, 'POST', `/api/packages/${pUsed.id}/archive`);
    assert.equal(archPkg.status, 200);
    assert.equal(archPkg.json.data.isArchived, true);
    console.log('PASS [5]: Referenced package blocked from hard delete (409) & archived');

    // 6. Package restoration
    const restPkg = await req(owner, 'POST', `/api/packages/${pUsed.id}/restore`);
    assert.equal(restPkg.status, 200);
    assert.equal(restPkg.json.data.isArchived, false);
    console.log('PASS [6]: Package restored successfully');

    // 7. Unconverted DRAFT quotation permanent deletion
    const qDraftRes = await req(owner, 'POST', '/api/quotations', {
      customerId: cust.id,
      tripId: trip.id,
      items: [{ category: 'Hotel', description: 'Draft Stay', quantity: 1, multiplier: 2, supplierCostPerUnit: 3000 }],
    });
    const qDraft = qDraftRes.json.data;
    const delDraft = await req(owner, 'DELETE', `/api/quotations/${qDraft.id}`);
    assert.equal(delDraft.status, 200);
    // Underlying customer & trip still exist!
    assert.ok(await prisma.customer.findUnique({ where: { id: cust.id } }));
    assert.ok(await prisma.trip.findUnique({ where: { id: trip.id } }));
    console.log('PASS [7]: Unconverted DRAFT quotation deleted; customer & trip preserved');

    // 8. SENT quotation cannot be hard-deleted -> archived safely
    const qSentRes = await req(owner, 'POST', '/api/quotations', {
      customerId: cust.id,
      tripId: trip.id,
      items: [{ category: 'Hotel', description: 'Sent Stay', quantity: 1, multiplier: 2, supplierCostPerUnit: 4000 }],
    });
    const qSent = qSentRes.json.data;
    cleanupIds.quotations.push(qSent.id);
    await req(owner, 'PATCH', `/api/quotations/${qSent.id}/status`, { status: 'SENT' });
    const delSent = await req(owner, 'DELETE', `/api/quotations/${qSent.id}`);
    assert.equal(delSent.status, 409);
    const archQt = await req(owner, 'POST', `/api/quotations/${qSent.id}/archive`);
    assert.equal(archQt.status, 200);
    assert.equal(archQt.json.data.isArchived, true);
    console.log('PASS [8]: SENT quotation blocked from delete (409) & archived');

    // 9. Booked quotation cannot be permanently deleted
    await req(owner, 'POST', `/api/quotations/${qSent.id}/restore`);
    await req(owner, 'POST', `/api/quotations/${qSent.id}/approve`);
    const bkRes = await req(owner, 'POST', `/api/quotations/${qSent.id}/convert-to-booking`);
    cleanupIds.bookings.push(bkRes.json.data.id);
    const delBooked = await req(owner, 'DELETE', `/api/quotations/${qSent.id}`);
    assert.equal(delBooked.status, 409);
    console.log('PASS [9]: Booked quotation blocked from hard delete (409)');

    // 10. Historical quotation versions remain intact
    const vers = await prisma.quotationVersion.findMany({ where: { quotationId: qSent.id } });
    assert.ok(vers.length >= 1);
    console.log('PASS [10]: Historical QuotationVersion records intact');

    // 11. Unauthorized deletion returns 403 for SALES
    assert.equal((await req(sales, 'POST', `/api/customers/${cust.id}/archive`)).status, 403);
    assert.equal((await req(sales, 'DELETE', `/api/customers/${cust.id}`)).status, 403);
    assert.equal((await req(sales, 'POST', `/api/packages/${pUsed.id}/archive`)).status, 403);
    assert.equal((await req(sales, 'DELETE', `/api/packages/${pUsed.id}`)).status, 403);
    assert.equal((await req(sales, 'POST', `/api/quotations/${qSent.id}/archive`)).status, 403);
    assert.equal((await req(sales, 'DELETE', `/api/quotations/${qSent.id}`)).status, 403);
    console.log('PASS [11]: Unauthorized SALES archive/delete attempts return 403');

    // 12. Repeated archive request is idempotent
    const archAgain1 = await req(owner, 'POST', `/api/customers/${cust.id}/archive`);
    const archAgain2 = await req(owner, 'POST', `/api/customers/${cust.id}/archive`);
    assert.equal(archAgain1.status, 200);
    assert.equal(archAgain2.status, 200);
    console.log('PASS [12]: Repeated archive requests handled idempotently');

    // 13 & 14. Audit logs record archive / restore / delete actions
    const logs = await prisma.auditLog.findMany({
      where: {
        actorId: owner.user.id,
        action: {
          in: [
            'CUSTOMER_ARCHIVED',
            'CUSTOMER_RESTORED',
            'PACKAGE_ARCHIVED',
            'PACKAGE_RESTORED',
            'PACKAGE_DELETED',
            'QUOTATION_ARCHIVED',
            'QUOTATION_RESTORED',
            'QUOTATION_DELETED',
          ],
        },
      },
    });
    const actions = new Set(logs.map((l) => l.action));
    assert.ok(actions.has('CUSTOMER_ARCHIVED') && actions.has('CUSTOMER_RESTORED'));
    assert.ok(actions.has('PACKAGE_ARCHIVED') && actions.has('PACKAGE_RESTORED') && actions.has('PACKAGE_DELETED'));
    assert.ok(actions.has('QUOTATION_ARCHIVED') && actions.has('QUOTATION_RESTORED') && actions.has('QUOTATION_DELETED'));
    console.log('PASS [13–14]: Audit logs recorded all archive, restore & delete actions');

    console.log('\nALL 14 PHASE 7B TESTS PASSED!');
  } finally {
    for (const bId of cleanupIds.bookings) {
      await prisma.operationalTask.deleteMany({ where: { bookingId: bId } });
      await prisma.bookingStatusHistory.deleteMany({ where: { bookingId: bId } });
      await prisma.bookingTraveller.deleteMany({ where: { bookingId: bId } });
      await prisma.booking.deleteMany({ where: { id: bId } });
    }
    for (const qId of cleanupIds.quotations) {
      await prisma.quotationVersion.deleteMany({ where: { quotationId: qId } });
      await prisma.quotationItem.deleteMany({ where: { quotationId: qId } });
      await prisma.quotation.deleteMany({ where: { id: qId } });
    }
    for (const tId of cleanupIds.trips) {
      await prisma.trip.deleteMany({ where: { id: tId } });
    }
    for (const pId of cleanupIds.packages) {
      await prisma.travelPackage.deleteMany({ where: { id: pId } });
    }
    for (const cId of cleanupIds.customers) {
      await prisma.activity.deleteMany({ where: { customerId: cId } });
      await prisma.customer.deleteMany({ where: { id: cId } });
    }
    for (const uId of cleanupIds.users) {
      await prisma.auditLog.deleteMany({ where: { actorId: uId } });
      await prisma.auditLog.deleteMany({ where: { entityId: uId } });
      await prisma.userSession.deleteMany({ where: { userId: uId } });
      await prisma.userRoleAssignment.deleteMany({ where: { userId: uId } });
      await prisma.user.deleteMany({ where: { id: uId } });
    }
    console.log('CLEANUP: OK');
    server.close();
    await disconnectDatabase();
  }
}

await main();
