import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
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

async function reqRaw(method, path, body) {
  const headers = {};
  if (authCookie) headers.Cookie = authCookie;
  if (body) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  return fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function reqJson(method, path, body) {
  const res = await reqRaw(method, path, body);
  return { status: res.status, json: await res.json() };
}

let tempIds = { quotationIds: [], tripId: null, leadId: null, customerId: null, groupId: null };

try {
  // 0. Create temporary OWNER test account & authenticate via real /api/auth/login
  const email = `pdf-test-${runTag}@example.test`;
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
      fullName: 'Temp PDF Test Owner',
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

  // 1. Fetch existing Arun Kumar quotation QT-2026-0301
  const list = await reqJson('GET', '/api/quotations');
  const arunQt = list.json.data.find((q) => q.number === 'QT-2026-0301');
  assert.ok(arunQt, 'Expected QT-2026-0301 to exist');

  // 2. Download Single Quotation PDF
  const pdfRes = await reqRaw('GET', `/api/quotations/${arunQt.id}/pdf`);
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
  const disp = pdfRes.headers.get('content-disposition');
  assert.ok(disp.includes('PV-Holidays-QT-2026-0301.pdf'), `Unexpected disposition: ${disp}`);

  const singleBuf = Buffer.from(await pdfRes.arrayBuffer());
  const singleHeader = singleBuf.subarray(0, 8).toString('ascii');
  const singleTail = singleBuf.subarray(singleBuf.length - 16).toString('ascii');
  assert.ok(singleHeader.startsWith('%PDF-'), `Invalid PDF header: ${singleHeader}`);
  assert.ok(singleTail.includes('%%EOF'), `Missing EOF marker`);
  const pageCountSingle = (singleBuf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  console.log('SINGLE_PDF_OK:', singleBuf.length, 'bytes,', pageCountSingle, 'pages,', disp);

  // 3. Verify internal margin string absent
  const rawAscii = singleBuf.toString('latin1');
  assert.equal(rawAscii.includes('Service & Planning Fee'), false);
  assert.equal(rawAscii.includes('netProfit'), false);
  console.log('SINGLE_PDF_PRIVACY_OK: true');

  // 4. Invalid / missing ID error handling (authenticated)
  const badId = await reqRaw('GET', '/api/quotations/not-a-uuid/pdf');
  assert.equal(badId.status, 400);
  const missingId = await reqRaw('GET', '/api/quotations/00000000-0000-0000-0000-000000000000/pdf');
  assert.equal(missingId.status, 404);
  console.log('INVALID_AND_MISSING_PDF_ERRORS_OK:', badId.status, missingId.status);

  // 5. Create temp 3-option group -> select Comfort -> download Comparison PDF
  const lead = await reqJson('POST', '/api/leads', {
    customerName: 'Arun PDF Test',
    phone: '+91 97777 55504',
    destination: 'Munnar',
    adults: 4,
    source: 'WhatsApp',
  });
  tempIds.leadId = lead.json.data.id;
  const conv = await reqJson('POST', `/api/leads/${tempIds.leadId}/convert`);
  tempIds.customerId = conv.json.data.customer.id;
  tempIds.tripId = conv.json.data.trip.id;

  const grp = await reqJson('POST', '/api/quotations/alternatives', {
    customerId: tempIds.customerId,
    tripId: tempIds.tripId,
    validUntil: '2026-12-31',
    options: [
      {
        optionType: 'BUDGET',
        optionTitle: 'Budget — Standard Stay',
        customerDescription: 'Essential private trip',
        marginAmount: 4500,
        taxRate: 5,
        inclusions: ['3N 3-star hotel', 'Private AC sedan'],
        exclusions: ['Lunch & dinner'],
        items: [{ category: 'Hotel', description: '3-star Stay 3N', quantity: 2, multiplier: 3, supplierCostPerUnit: 2000 }],
      },
      {
        optionType: 'COMFORT',
        optionTitle: 'Comfort — Deluxe Resort',
        customerDescription: 'Upgraded stay with Innova',
        marginAmount: 7000,
        taxRate: 5,
        inclusions: ['3N Tea County Deluxe', 'Private Innova Crysta'],
        exclusions: ['Airfare'],
        items: [{ category: 'Hotel', description: 'Deluxe Stay 3N', quantity: 2, multiplier: 3, supplierCostPerUnit: 3000 }],
      },
      {
        optionType: 'PREMIUM',
        optionTitle: 'Premium — Luxury Suite',
        customerDescription: '5-star valley suite & all meals',
        marginAmount: 12000,
        taxRate: 5,
        inclusions: ['3N Luxury Suite', 'All meals + guided tour'],
        exclusions: ['Spa & shopping'],
        items: [{ category: 'Hotel', description: '5-star Suite 3N', quantity: 2, multiplier: 3, supplierCostPerUnit: 5500 }],
      },
    ],
  });
  tempIds.groupId = grp.json.data.groupId;
  tempIds.quotationIds = grp.json.data.alternatives.map((a) => a.id);
  const comfort = grp.json.data.alternatives.find((a) => a.optionType === 'COMFORT');
  await reqJson('POST', `/api/quotations/groups/${tempIds.groupId}/select`, {
    quotationId: comfort.id,
  });

  const cmpRes = await reqRaw('GET', `/api/quotations/groups/${tempIds.groupId}/pdf`);
  assert.equal(cmpRes.status, 200);
  assert.equal(cmpRes.headers.get('content-type'), 'application/pdf');
  const cmpBuf = Buffer.from(await cmpRes.arrayBuffer());
  assert.ok(cmpBuf.subarray(0, 8).toString('ascii').startsWith('%PDF-'));
  assert.ok(cmpBuf.subarray(cmpBuf.length - 16).toString('ascii').includes('%%EOF'));
  const pageCountCmp = (cmpBuf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  console.log('COMPARISON_PDF_OK:', cmpBuf.length, 'bytes,', pageCountCmp, 'pages,', cmpRes.headers.get('content-disposition'));

  // Write temporary files inside scratch dir only, not repo
  const scratchDir = 'C:\\Users\\gowth\\.gemini\\antigravity\\brain\\290b720c-374c-49c2-9e1d-b403d4335cad\\scratch';
  fs.mkdirSync(scratchDir, { recursive: true });
  fs.writeFileSync(`${scratchDir}\\sample-single.pdf`, singleBuf);
  fs.writeFileSync(`${scratchDir}\\sample-comparison.pdf`, cmpBuf);
  console.log('SAMPLES_SAVED:', scratchDir);
} finally {
  if (tempIds.quotationIds.length) {
    await prisma.quotation.deleteMany({ where: { id: { in: tempIds.quotationIds } } });
  }
  if (tempIds.tripId) await prisma.trip.delete({ where: { id: tempIds.tripId } });
  if (tempIds.leadId) await prisma.lead.delete({ where: { id: tempIds.leadId } });
  if (tempIds.customerId) await prisma.customer.delete({ where: { id: tempIds.customerId } });
  await prisma.activity.deleteMany({
    where: { OR: [{ detail: { contains: 'PDF Test' } }, { entityId: tempIds.groupId || 'none' }] },
  });
  await prisma.auditLog.deleteMany({
    where: {
      OR: [
        { entityId: { in: [...tempIds.quotationIds, tempIds.groupId, tempIds.leadId].filter(Boolean) } },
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
