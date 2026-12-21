import assert from 'node:assert/strict';
import 'dotenv/config';
import { prisma } from '../src/config/database.js';
import {
  convertQuotationToBooking,
  createQuotation,
  createQuotationAlternatives,
  createQuotationRevision,
  duplicateQuotation,
  duplicateQuotationGroup,
  getCustomerQuotationRevision,
  getQuotationById,
  getQuotationGroup,
  getQuotationRevisions,
  selectGroupOption,
  updateDraftQuotation,
  updateQuotationStatus,
} from '../src/modules/quotations/quotation.service.js';
import { generateRevisionPdf } from '../src/modules/quotations/pdf.service.js';

const createdQuotationIds = [];
const createdBookingIds = [];
const createdGroupIds = [];

async function cleanup() {
  for (const bId of createdBookingIds) {
    await prisma.operationalTask.deleteMany({ where: { bookingId: bId } });
    await prisma.bookingStatusHistory.deleteMany({ where: { bookingId: bId } });
    await prisma.bookingTraveller.deleteMany({ where: { bookingId: bId } });
    await prisma.payment.deleteMany({ where: { bookingId: bId } });
    await prisma.booking.deleteMany({ where: { id: bId } });
  }
  for (const qId of createdQuotationIds) {
    await prisma.activity.deleteMany({ where: { entityId: qId } });
    await prisma.auditLog.deleteMany({ where: { entityId: qId } });
    await prisma.quotationVersion.deleteMany({ where: { quotationId: qId } });
    await prisma.quotationItem.deleteMany({ where: { quotationId: qId } });
    await prisma.quotation.deleteMany({ where: { id: qId } });
  }
  for (const gId of createdGroupIds) {
    await prisma.activity.deleteMany({ where: { entityId: gId } });
    await prisma.auditLog.deleteMany({ where: { entityId: gId } });
  }
}

async function main() {
  const trip = await prisma.trip.findFirst({
    where: { tripCode: 'TRP-2026-0181' },
    include: { customer: true },
  });
  assert(trip, 'Seeded Arun Kumar Munnar trip TRP-2026-0181 is required.');

  const baseItems = [
    {
      category: 'Hotel Accommodation',
      description: 'Test Resort Munnar — 2 Rooms x 3 Nights',
      unitType: 'PER_ROOM',
      quantity: 2,
      multiplier: 3,
      supplierCostPerUnit: 3000, // 18000 cost
      markupType: 'FIXED',
      markupValue: 2000, // 20000 selling
      isTaxable: true,
    },
    {
      category: 'Transportation',
      description: 'Private AC SUV — 4 Days',
      unitType: 'PER_VEHICLE',
      quantity: 1,
      multiplier: 4,
      supplierCostPerUnit: 2500, // 10000 cost
      markupType: 'FIXED',
      markupValue: 2000, // 12000 selling
      isTaxable: true,
    },
  ];

  // 1. Create Draft v1 (selling = 32,000 + 5% tax = 33,600)
  const qt = await createQuotation({
    customerId: trip.customerId,
    tripId: trip.id,
    optionLabel: 'Phase 5B.5 Test Draft',
    taxRate: 5,
    taxInclusive: false,
    items: baseItems,
    inclusions: ['Stay & breakfast', 'Private SUV'],
    exclusions: ['Flights'],
    termsNotes: 'CONFIDENTIAL_SUPPLIER_TOKEN_5B5',
  });
  createdQuotationIds.push(qt.id);
  assert.equal(qt.rawStatus, 'DRAFT');
  assert.equal(qt.currentVersion, 1);
  assert.equal(qt.totalAmount, 33600);
  console.log('✓ 1. Created Draft v1:', qt.number, '₹' + qt.totalAmount);

  // 2. Edit Draft v1 in place (add 10,000 selling => 42,000 + 5% = 44,100)
  const edited = await updateDraftQuotation(qt.id, {
    optionLabel: 'Phase 5B.5 Test Draft Edited',
    taxRate: 5,
    taxInclusive: false,
    changeNote: 'Added activity package',
    items: [
      ...baseItems,
      {
        category: 'Activities & Sightseeing',
        description: 'Eravikulam + Boating',
        unitType: 'PER_PERSON',
        quantity: 4,
        multiplier: 1,
        supplierCostPerUnit: 2000, // 8000 cost
        markupType: 'FIXED',
        markupValue: 2000, // 10000 selling
        isTaxable: true,
      },
    ],
  });
  assert.equal(edited.currentVersion, 1);
  assert.equal(edited.rawStatus, 'DRAFT');
  assert.equal(edited.totalAmount, 44100);
  console.log('✓ 2. Edited Draft v1 in place: ₹' + edited.totalAmount);

  // 3. Mark v1 as SENT
  const sentV1 = await updateQuotationStatus(qt.id, 'SENT');
  assert.equal(sentV1.rawStatus, 'SENT');
  console.log('✓ 3. Marked v1 as SENT');

  // 4. Direct edit on SENT quotation must be blocked with 409
  await assert.rejects(
    () =>
      updateDraftQuotation(qt.id, {
        taxRate: 5,
        items: baseItems,
      }),
    (err) => err.statusCode === 409,
    'Editing SENT quotation directly must return 409'
  );
  console.log('✓ 4. Blocked direct edit on SENT quotation (409)');

  // 5. Create Revision v2 (new selling = 50,000 + 5% = 52,500)
  const rev2 = await createQuotationRevision(qt.id, {
    optionLabel: 'Phase 5B.5 Revised Option',
    taxRate: 5,
    taxInclusive: false,
    changeNote: 'Customer requested upgraded resort',
    items: [
      {
        ...baseItems[0],
        description: 'Upgraded Tea Valley Resort — 2 Suites x 3 Nights',
        supplierCostPerUnit: 5000, // 30000
        markupValue: 8000, // 38000
      },
      baseItems[1], // 12000 selling
    ],
  });
  assert.equal(rev2.currentVersion, 2);
  assert.equal(rev2.rawStatus, 'DRAFT');
  assert.equal(rev2.totalAmount, 52500);
  console.log('✓ 5. Created Revision v2 (DRAFT): ₹' + rev2.totalAmount);

  // 6. Verify v1 snapshot remained strictly immutable (SENT, ₹44,100)
  const revs = await getQuotationRevisions(qt.id);
  assert.equal(revs.length, 2);
  const v1Summary = revs.find((r) => r.versionNumber === 1);
  assert.equal(v1Summary.rawStatus, 'SENT');
  assert.equal(v1Summary.totalAmount, 44100);
  console.log('✓ 6. Verified v1 snapshot immutable (SENT, ₹44,100)');

  // 7. Edit v2 DRAFT and mark SENT (total = 54,600)
  const rev2Edited = await updateDraftQuotation(qt.id, {
    taxRate: 5,
    taxInclusive: false,
    items: [
      {
        ...baseItems[0],
        description: 'Upgraded Tea Valley Resort — 2 Suites x 3 Nights',
        supplierCostPerUnit: 5000,
        markupValue: 10000, // 40000
      },
      baseItems[1], // 12000 selling => 52000 + 5% = 54600
    ],
  });
  assert.equal(rev2Edited.totalAmount, 54600);
  await updateQuotationStatus(qt.id, 'SENT');
  const v1After = await getCustomerQuotationRevision(qt.id, 1);
  assert.equal(v1After.totalAmount, 44100);
  assert.equal(v1After.status, 'Sent');
  assert.equal(v1After.supplierCostTotal, undefined, 'Customer revision must not leak supplierCostTotal');
  assert.equal(v1After.marginAmount, undefined, 'Customer revision must not leak marginAmount');
  console.log('✓ 7. Edited & sent v2 (₹54,600); v1 still strictly ₹44,100 & customer-safe');

  // 8. Generate historical PDFs for v1 and v2
  const pdf1 = await generateRevisionPdf(qt.id, 1);
  const pdf2 = await generateRevisionPdf(qt.id, 2);
  assert(pdf1.buffer.subarray(0, 4).toString() === '%PDF', 'v1 PDF header invalid');
  assert(pdf2.buffer.subarray(0, 4).toString() === '%PDF', 'v2 PDF header invalid');
  assert(pdf1.filename.includes('-v1.pdf'));
  assert(pdf2.filename.includes('-v2.pdf'));
  assert(!pdf1.buffer.toString('latin1').includes('CONFIDENTIAL_SUPPLIER_TOKEN_5B5'));
  assert(!pdf2.buffer.toString('latin1').includes('CONFIDENTIAL_SUPPLIER_TOKEN_5B5'));
  console.log(`✓ 8. Historical PDFs verified (v1=${pdf1.buffer.length}B, v2=${pdf2.buffer.length}B)`);

  // 9. Approve v2 and convert to booking
  await updateQuotationStatus(qt.id, 'APPROVED');
  const booking = await convertQuotationToBooking(qt.id);
  createdBookingIds.push(booking.id);
  assert.equal(booking.totalAmount, 54600);
  console.log('✓ 9. Approved v2 & converted to booking:', booking.bookingReference);

  // 10 & 11. Block both edit and revision on booked quotation (409)
  await assert.rejects(
    () => updateDraftQuotation(qt.id, { taxRate: 5, items: baseItems }),
    (err) => err.statusCode === 409
  );
  await assert.rejects(
    () => createQuotationRevision(qt.id, { taxRate: 5, items: baseItems }),
    (err) => err.statusCode === 409
  );
  console.log('✓ 10–11. Blocked both edit & revision on booked quotation (409)');

  // 12. Duplicate booked quotation -> clean DRAFT with new ref, no booking
  const dup = await duplicateQuotation(qt.id);
  createdQuotationIds.push(dup.id);
  assert.notEqual(dup.id, qt.id);
  assert.notEqual(dup.number, qt.number);
  assert.equal(dup.rawStatus, 'DRAFT');
  assert.equal(dup.currentVersion, 1);
  assert.equal(dup.booking, null);
  assert.equal(dup.totalAmount, 54600);
  console.log('✓ 12. Duplicated quotation cleanly:', dup.number, '(DRAFT, v1, no booking)');

  // 13. Duplicate 3-option comparison group
  const group = await createQuotationAlternatives({
    customerId: trip.customerId,
    tripId: trip.id,
    validUntil: '2026-12-31',
    options: ['BUDGET', 'COMFORT', 'PREMIUM'].map((type, idx) => ({
      optionType: type,
      optionTitle: `${type} Munnar Test`,
      taxRate: 5,
      items: [
        {
          category: 'Hotel Accommodation',
          description: `${type} Hotel Stay`,
          unitType: 'PER_ROOM',
          quantity: 2,
          multiplier: 3,
          supplierCostPerUnit: 2000 + idx * 1500,
          markupType: 'FIXED',
          markupValue: 1000,
          isTaxable: true,
        },
      ],
    })),
  });
  createdGroupIds.push(group.groupId);
  group.alternatives.forEach((a) => createdQuotationIds.push(a.id));

  const comfort = group.alternatives.find((a) => a.optionType === 'COMFORT');
  await selectGroupOption(group.groupId, comfort.id);

  const dupGroup = await duplicateQuotationGroup(group.groupId);
  createdGroupIds.push(dupGroup.groupId);
  dupGroup.alternatives.forEach((a) => createdQuotationIds.push(a.id));

  assert.notEqual(dupGroup.groupId, group.groupId);
  assert.equal(dupGroup.alternatives.length, 3);
  assert(dupGroup.alternatives.every((a) => a.rawStatus === 'DRAFT' && !a.selectedForGroup && !a.booking));
  // Edit Budget sibling in duplicated group — Comfort & Premium must stay unaffected
  const dupBudget = dupGroup.alternatives.find((a) => a.optionType === 'BUDGET');
  const dupComfortBefore = dupGroup.alternatives.find((a) => a.optionType === 'COMFORT').totalAmount;
  await updateDraftQuotation(dupBudget.id, {
    taxRate: 5,
    items: [
      {
        category: 'Hotel Accommodation',
        description: 'Edited Budget Hotel',
        unitType: 'PER_ROOM',
        quantity: 2,
        multiplier: 3,
        supplierCostPerUnit: 1800,
        markupType: 'FIXED',
        markupValue: 500,
        isTaxable: true,
      },
    ],
  });
  const dupGroupReloaded = await getQuotationGroup(dupGroup.groupId);
  assert.equal(
    dupGroupReloaded.alternatives.find((a) => a.optionType === 'COMFORT').totalAmount,
    dupComfortBefore
  );
  console.log('✓ 13. Duplicated 3-option group independently (no selection/booking copied)');

  // 14. Verify seeded QT-2026-0301 untouched
  const seeded = await prisma.quotation.findUnique({ where: { quotationNumber: 'QT-2026-0301' } });
  assert(seeded, 'Seeded QT-2026-0301 missing');
  assert.equal(Number(seeded.totalAmount), 48000);
  console.log('✓ 14. Seeded QT-2026-0301 intact (₹48,000)');

  console.log('\nALL PHASE 5B.5 TESTS PASSED.');
}

try {
  await main();
} finally {
  await cleanup();
  await prisma.$disconnect();
  console.log('CLEANUP: OK');
}
