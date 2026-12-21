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

try {
  const tableRows = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
  `;
  console.log('DB_TABLES_COUNT:', tableRows.length);

  // 1. Health & Dashboard
  const healthDb = await req('GET', '/api/health/db');
  console.log('HEALTH_DB:', healthDb.status, healthDb.json.database?.connected, healthDb.json.database?.database);

  const summary = await req('GET', '/api/dashboard/summary');
  console.log('DASHBOARD_SUMMARY:', summary.status, JSON.stringify(summary.json.data));

  const revenue = await req('GET', '/api/dashboard/revenue');
  console.log('DASHBOARD_REVENUE:', revenue.status, JSON.stringify(revenue.json.data));

  const activities = await req('GET', '/api/dashboard/recent-activities');
  console.log('RECENT_ACTIVITIES_COUNT:', activities.status, activities.json.data?.length);

  const upcoming = await req('GET', '/api/dashboard/upcoming-trips');
  console.log('UPCOMING_TRIPS_COUNT:', upcoming.status, upcoming.json.data?.length);

  // 2. Validation & 404 tests
  const badLead = await req('POST', '/api/leads', { customerName: 'A' });
  console.log('INVALID_LEAD_TEST:', badLead.status, badLead.json.success);

  const missingCust = await req('GET', '/api/customers/00000000-0000-0000-0000-000000000000');
  console.log('MISSING_CUSTOMER_TEST:', missingCust.status, missingCust.json.success);

  // 3. Real CRUD roundtrip: Customer -> Lead -> Status -> Task -> Complete -> Package -> Cleanup
  const newCust = await req('POST', '/api/customers', {
    fullName: 'API Smoke Test Customer',
    phone: '+91 90000 00099',
    city: 'Madurai',
  });
  console.log('CREATE_CUSTOMER:', newCust.status, newCust.json.data?.code);

  const updCust = await req('PUT', `/api/customers/${newCust.json.data.id}`, {
    city: 'Trichy',
  });
  console.log('UPDATE_CUSTOMER:', updCust.status, updCust.json.data?.city);

  const newLead = await req('POST', '/api/leads', {
    customerName: 'API Test Lead',
    phone: '+91 90000 00088',
    destination: 'Munnar',
    budget: 48000,
    source: 'WhatsApp',
    customerId: newCust.json.data.id,
  });
  console.log('CREATE_LEAD:', newLead.status, newLead.json.data?.ref, newLead.json.data?.status);

  const updLeadStatus = await req('PATCH', `/api/leads/${newLead.json.data.id}/status`, {
    status: 'Qualified',
  });
  console.log('UPDATE_LEAD_STATUS:', updLeadStatus.status, updLeadStatus.json.data?.status);

  const newTask = await req('POST', '/api/tasks', {
    title: 'API smoke test follow-up',
    type: 'Call',
    priority: 'High',
    dueDate: '2026-12-25',
    customerId: newCust.json.data.id,
  });
  console.log('CREATE_TASK:', newTask.status, newTask.json.data?.status);

  const compTask = await req('PATCH', `/api/tasks/${newTask.json.data.id}/complete`);
  console.log('COMPLETE_TASK:', compTask.status, compTask.json.data?.status);

  const newPkg = await req('POST', '/api/packages', {
    name: 'Smoke Test Package',
    destination: 'Kodaikanal',
    durationDays: 3,
    durationNights: 2,
    startingPrice: 9500,
    activities: ['Coakers Walk'],
  });
  console.log('CREATE_PACKAGE:', newPkg.status, newPkg.json.data?.code);

  // Clean up test rows so seeded dev DB stays clean
  await prisma.task.delete({ where: { id: newTask.json.data.id } });
  await req('DELETE', `/api/leads/${newLead.json.data.id}`);
  await req('DELETE', `/api/customers/${newCust.json.data.id}`);
  await req('DELETE', `/api/packages/${newPkg.json.data.id}`);
  await prisma.activity.deleteMany({
    where: { detail: { contains: 'API' } },
  });
  console.log('CLEANUP: OK');
} finally {
  server.close();
  await disconnectDatabase();
}
