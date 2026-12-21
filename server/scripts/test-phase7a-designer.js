import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createApp } from '../src/app.js';
import { disconnectDatabase, prisma } from '../src/config/database.js';
import { hashPassword } from '../src/modules/auth/auth.service.js';
import { MEDIA_ROOT_DIR } from '../src/modules/quotation-designer/designer.service.js';

const app = createApp();
const server = app.listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

const runTag = crypto.randomBytes(4).toString('hex');
let tempUserId = null;
let authCookie = '';
let csrfToken = '';
const createdDocIds = [];
const createdMediaIds = [];

// Minimal valid 1x1 PNG (68 bytes)
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

function extractCookie(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const line = list.find((c) => c.startsWith('pv_crm_session='));
  return line ? line.split(';')[0] : '';
}

async function reqRaw(method, urlPath, body, { auth = true } = {}) {
  const headers = {};
  if (auth && authCookie) headers.Cookie = authCookie;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (auth && !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  return fetch(`${base}${urlPath}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
}

async function main() {
  try {
    // 1. Unauthenticated blocked -> 401
  const unauth = await reqRaw('GET', '/api/quotation-designer/templates', null, { auth: false });
  assert.equal(unauth.status, 401);
  console.log('PASS [1]: Unauthenticated designer API -> 401');

  // Create temp SALES user (verifies designer works with customer-safe SALES permissions!)
  const email = `designer-sales-${runTag}@example.test`;
  const password = crypto.randomBytes(12).toString('base64url') + '!A1';
  const passwordHash = await hashPassword(password);
  const salesRole = await prisma.role.upsert({
    where: { name: 'SALES' },
    update: {},
    create: { name: 'SALES', description: 'Sales role' },
  });
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: 'Temp Designer Sales',
      isActive: true,
      roleAssignments: { create: { roleId: salesRole.id } },
    },
  });
  tempUserId = user.id;

  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loginRes.status, 200);
  authCookie = extractCookie(loginRes);
  csrfToken = (await loginRes.json()).data.csrfToken;

  // 2. List 3 distinct templates
  const tplRes = await reqRaw('GET', '/api/quotation-designer/templates');
  assert.equal(tplRes.status, 200);
  const tplJson = await tplRes.json();
  assert.equal(tplJson.data.templates.length, 3);
  const ids = tplJson.data.templates.map((t) => t.id);
  assert.deepEqual(ids, ['luxury-magazine', 'modern-professional', 'holiday-explorer']);
  console.log('PASS [2]: Loaded 3 distinct templates:', ids.join(', '));

  // Fetch seeded QT-2026-0301
  const qtListRes = await reqRaw('GET', '/api/quotations');
  const arun = (await qtListRes.json()).data.find((q) => q.number === 'QT-2026-0301');
  assert.ok(arun, 'QT-2026-0301 required');

  // 3. Load customer-safe payload for Luxury template
  const loadRes = await reqRaw('GET', `/api/quotation-designer/${arun.id}/templates/luxury-magazine`);
  assert.equal(loadRes.status, 200);
  const payload = (await loadRes.json()).data;
  assert.equal('supplierCostTotal' in payload.quotation, false);
  assert.equal('marginAmount' in payload.quotation, false);
  assert.equal('netProfit' in payload.quotation, false);
  assert.equal('pricingConfig' in payload.quotation, false);
  assert.ok(payload.document.sections.length >= 10);
  console.log('PASS [3]: Designer payload strictly customer-safe (zero cost/profit)');

  // 4. Upload image via Multer (disk storage, NOT base64 in Postgres)
  const fd = new FormData();
  fd.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'munnar-tea-hills.png');
  fd.append('caption', 'Munnar Tea Gardens');
  const upRes = await reqRaw('POST', `/api/quotation-designer/${arun.id}/media`, fd);
  assert.equal(upRes.status, 201);
  const asset = (await upRes.json()).data;
  createdMediaIds.push(asset.id);

  // Confirm unauthenticated media fetch is blocked (401)
  const mediaUnauth = await reqRaw('GET', asset.url, null, { auth: false });
  assert.equal(mediaUnauth.status, 401);

  // Confirm authenticated media fetch succeeds (200 image/png)
  const mediaOk = await reqRaw('GET', asset.url);
  assert.equal(mediaOk.status, 200);
  assert.equal(mediaOk.headers.get('content-type'), 'image/png');
  console.log('PASS [4]: Image uploaded to disk & served via authenticated endpoint');

  // 5. Save customized design revision (v1) with embedded image reference
  const customSections = payload.document.sections.map((s) =>
    s.type === 'welcome'
      ? { ...s, html: '<p><strong>Customized Editorial Welcome</strong> — Munnar escape!</p>', images: [{ assetId: asset.id, url: asset.url, caption: 'Tea Gardens View', widthPct: 100, heightPx: 180 }] }
      : s
  );
  const saveRes1 = await reqRaw('PUT', `/api/quotation-designer/${arun.id}/templates/luxury-magazine`, {
    title: 'Arun Kumar — Luxury Test',
    sections: customSections,
  });
  assert.equal(saveRes1.status, 200);
  const saved1 = (await saveRes1.json()).data;
  createdDocIds.push(saved1.id);
  assert.ok(saved1.revisionNumber >= 1);

  // Verify underlying QT-2026-0301 total & status untouched
  const qtCheck = await prisma.quotation.findUnique({ where: { id: arun.id } });
  assert.equal(Number(qtCheck.totalAmount), 48000);
  assert.equal(qtCheck.status, 'APPROVED');
  console.log(`PASS [5]: Saved design revision v${saved1.revisionNumber}; QT-2026-0301 untouched (₹48,000 APPROVED)`);

  // 6. Export ALL 3 separate A4 PDFs via Puppeteer + local Chrome
  const scratchDir = 'C:\\Users\\gowth\\.gemini\\antigravity\\brain\\290b720c-374c-49c2-9e1d-b403d4335cad\\scratch';
  fs.mkdirSync(scratchDir, { recursive: true });

  for (const tplId of ids) {
    const pdfRes = await reqRaw('GET', `/api/quotation-designer/${arun.id}/templates/${tplId}/pdf`);
    assert.equal(pdfRes.status, 200, `PDF failed for ${tplId}: ${pdfRes.status}`);
    assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
    const disp = pdfRes.headers.get('content-disposition');
    assert.ok(disp.includes(`PV-Holidays-QT-2026-0301-${tplId}.pdf`), `Unexpected filename: ${disp}`);
    const buf = Buffer.from(await pdfRes.arrayBuffer());
    assert.ok(buf.subarray(0, 5).toString('ascii').startsWith('%PDF-'));
    assert.ok(buf.subarray(buf.length - 16).toString('ascii').includes('%%EOF'));
    assert.equal(buf.toString('latin1').includes('supplierCostTotal'), false);
    assert.equal(buf.toString('latin1').includes('netProfit'), false);
    fs.writeFileSync(`${scratchDir}\\designer-${tplId}.pdf`, buf);
    console.log(`PASS [6-${tplId}]: ${buf.length} bytes, ${disp}`);
  }

  console.log('\nALL PHASE 7A DESIGNER E2E TESTS PASSED!');
} finally {
  for (const docId of createdDocIds) {
    await prisma.auditLog.deleteMany({ where: { entityId: docId } });
    await prisma.quotationDesignDocument.deleteMany({ where: { id: docId } });
  }
  for (const mId of createdMediaIds) {
    const m = await prisma.quotationMediaAsset.findUnique({ where: { id: mId } });
    if (m) {
      const fullPath = `${MEDIA_ROOT_DIR}\\${m.storageKey.replace(/\//g, '\\')}`;
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      await prisma.quotationMediaAsset.deleteMany({ where: { id: mId } });
    }
  }
  if (tempUserId) {
    await prisma.auditLog.deleteMany({ where: { actorId: tempUserId } });
    await prisma.auditLog.deleteMany({ where: { entityId: tempUserId } });
    await prisma.userSession.deleteMany({ where: { userId: tempUserId } });
    await prisma.userRoleAssignment.deleteMany({ where: { userId: tempUserId } });
    await prisma.user.deleteMany({ where: { id: tempUserId } });
  }
  console.log('CLEANUP: OK');
  server.close();
  await disconnectDatabase();
  }
}

await main();
