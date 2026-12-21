import assert from 'node:assert/strict';
import {
  calculateQuotationPricing,
  toCustomerSafeQuotation,
} from '../src/modules/quotations/pricing.service.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${name}`);
}

function expectError(name, fn, statusCode = 400) {
  let threw = false;
  try {
    fn();
  } catch (err) {
    threw = true;
    assert.equal(err.statusCode, statusCode, `${name} expected ${statusCode}, got ${err.statusCode}: ${err.message}`);
  }
  assert.equal(threw, true, `${name} should have thrown an error`);
  passed += 1;
  console.log(`PASS [${passed}]: ${name}`);
}

// 1. Simple hotel cost and markup
test('Hotel cost (2 rooms × 3 nights × ₹3,000) + fixed markup', () => {
  const res = calculateQuotationPricing({
    items: [
      { category: 'Hotel', description: 'Tea County', unitType: 'PER_ROOM', quantity: 2, multiplier: 3, supplierCostPerUnit: 3000, markupType: 'FIXED', markupValue: 3000 },
    ],
  });
  assert.equal(res.internal.supplierCostTotal, 18000);
  assert.equal(res.customer.sellingSubtotal, 21000);
  assert.equal(res.internal.netProfit, 3000);
});

// 2. Transport cost and percentage markup
test('Transport cost (1 vehicle × 4 days × ₹2,500) + 20% markup', () => {
  const res = calculateQuotationPricing({
    items: [
      { category: 'Transport', description: 'Innova Crysta', unitType: 'PER_VEHICLE', quantity: 1, multiplier: 4, supplierCostPerUnit: 2500, markupType: 'PERCENTAGE', markupValue: 20 },
    ],
  });
  assert.equal(res.internal.supplierCostTotal, 10000);
  assert.equal(res.customer.sellingSubtotal, 12000);
  assert.equal(res.internal.netProfit, 2000);
});

// 3. Activity cost and markup
test('Activity cost (4 tickets × ₹750) + ₹1,000 fixed markup', () => {
  const res = calculateQuotationPricing({
    items: [
      { category: 'Activities', description: 'Eravikulam Tickets', unitType: 'PER_TICKET', quantity: 4, supplierCostPerUnit: 750, markupType: 'FIXED', markupValue: 1000 },
    ],
  });
  assert.equal(res.internal.supplierCostTotal, 3000);
  assert.equal(res.customer.sellingSubtotal, 4000);
});

// 4. Fixed markup quotation-level
test('Quotation-level fixed markup (legacy compatible)', () => {
  const res = calculateQuotationPricing({
    items: [{ category: 'Hotel', description: 'Room', unitCost: 10000, quantity: 1 }],
    marginAmount: 2500,
  });
  assert.equal(res.internal.supplierCostTotal, 10000);
  assert.equal(res.customer.sellingSubtotal, 12500);
  assert.equal(res.internal.netProfit, 2500);
});

// 5. Percentage markup
test('Percentage markup (15% on ₹20,000)', () => {
  const res = calculateQuotationPricing({
    items: [{ category: 'Package', description: 'Custom', supplierCostPerUnit: 20000, quantity: 1, markupType: 'PERCENTAGE', markupValue: 15 }],
  });
  assert.equal(res.customer.sellingSubtotal, 23000);
  assert.equal(res.internal.grossMarginTotal, 3000);
});

// 6. Manually entered selling price
test('Manual selling price override', () => {
  const res = calculateQuotationPricing({
    items: [{ category: 'Hotel', description: 'Suite', supplierCostPerUnit: 8000, quantity: 1, markupType: 'MANUAL', manualSellingPrice: 10500 }],
  });
  assert.equal(res.internal.supplierCostTotal, 8000);
  assert.equal(res.customer.sellingSubtotal, 10500);
  assert.equal(res.internal.netProfit, 2500);
});

// 7. Sample business test: Arun Kumar Munnar (₹35,000 cost, ₹7,000 markup, ₹42,000 subtotal)
test('Sample business test: Arun Kumar Munnar (₹35k cost + ₹7k markup = ₹42k)', () => {
  const res = calculateQuotationPricing({
    items: [
      { category: 'Hotel', description: 'Munnar Hotel 3N', unitType: 'PER_ROOM', quantity: 2, multiplier: 3, supplierCostPerUnit: 3000 },
      { category: 'Transport', description: 'Innova Crysta 4D', unitType: 'PER_VEHICLE', quantity: 1, multiplier: 4, supplierCostPerUnit: 2500 },
      { category: 'Meals', description: 'Veg Meals', unitType: 'PER_MEAL', quantity: 4, supplierCostPerUnit: 1000 },
      { category: 'Activities', description: 'Sightseeing', unitType: 'PER_TICKET', quantity: 4, supplierCostPerUnit: 750 },
    ],
    marginAmount: 7000,
    discountAmount: 0,
    taxRate: 5,
    taxInclusive: false,
  });
  assert.equal(res.internal.supplierCostTotal, 35000);
  assert.equal(res.internal.overallMarkupAmount, 7000);
  assert.equal(res.customer.sellingSubtotal, 42000);
  assert.equal(res.customer.taxableAmount, 42000);
  assert.equal(res.customer.taxAmount, 2100);
  assert.equal(res.customer.totalAmount, 44100);
  assert.equal(res.internal.netProfit, 7000);
});

// 8. Quantity > 1
test('Quantity > 1 multiplies supplier cost and selling price accurately', () => {
  const res = calculateQuotationPricing({
    items: [{ category: 'Meal', description: 'Dinner', unitType: 'PER_PERSON', quantity: 4, supplierCostPerUnit: 450, markupType: 'FIXED', markupValue: 200 }],
  });
  assert.equal(res.internal.supplierCostTotal, 1800);
  assert.equal(res.customer.sellingSubtotal, 2000);
});

// 9. Discount fixed & percentage
test('Quotation percentage discount (10% on ₹20,000)', () => {
  const res = calculateQuotationPricing({
    items: [{ category: 'Hotel', description: 'Stay', supplierCostPerUnit: 15000, quantity: 1, markupType: 'FIXED', markupValue: 5000 }],
    discountType: 'PERCENTAGE',
    discountValue: 10,
  });
  assert.equal(res.customer.discountAmount, 2000);
  assert.equal(res.customer.taxableAmount, 18000);
  assert.equal(res.internal.netProfit, 3000);
});

// 10. Tax-inclusive calculation
test('Tax-inclusive 5% GST backs out taxable basis and tax correctly', () => {
  const res = calculateQuotationPricing({
    items: [{ category: 'Package', description: 'All-in', supplierCostPerUnit: 10500, quantity: 1 }],
    taxRate: 5,
    taxInclusive: true,
  });
  assert.equal(res.customer.totalAmount, 10500);
  assert.equal(res.customer.taxableAmount, 10000);
  assert.equal(res.customer.taxAmount, 500);
});

// 11. Decimal rounding (no float drift)
test('Decimal rounding handles 33.33% cleanly without float drift', () => {
  const res = calculateQuotationPricing({
    items: [{ category: 'Other', description: 'Fee', supplierCostPerUnit: 100, quantity: 1, markupType: 'PERCENTAGE', markupValue: 33.33 }],
    taxRate: 5,
  });
  assert.equal(res.customer.sellingSubtotal, 133.33);
  assert.equal(res.customer.taxAmount, 6.67);
  assert.equal(res.customer.totalAmount, 140);
});

// 12–17. Validation rejections
expectError('Reject negative supplier cost', () =>
  calculateQuotationPricing({ items: [{ description: 'Bad', supplierCostPerUnit: -500 }] })
);

expectError('Reject negative markup', () =>
  calculateQuotationPricing({ items: [{ description: 'Bad', supplierCostPerUnit: 1000, markupType: 'FIXED', markupValue: -100 }] })
);

expectError('Reject zero quantity', () =>
  calculateQuotationPricing({ items: [{ description: 'Bad', supplierCostPerUnit: 1000, quantity: 0 }] })
);

expectError('Reject fractional quantity', () =>
  calculateQuotationPricing({ items: [{ description: 'Bad', supplierCostPerUnit: 1000, quantity: 1.5 }] })
);

expectError('Reject discount exceeding selling subtotal', () =>
  calculateQuotationPricing({
    items: [{ description: 'Stay', supplierCostPerUnit: 10000 }],
    discountAmount: 12000,
  })
);

expectError('Reject invalid taxRate > 100', () =>
  calculateQuotationPricing({
    items: [{ description: 'Stay', supplierCostPerUnit: 10000 }],
    taxRate: 120,
  })
);

expectError('Reject empty items array', () =>
  calculateQuotationPricing({ items: [] })
);

// 18–19. Backward compatibility with existing Phase 5A quotation QT-2026-0301 (₹48,000)
test('Backward compatibility: legacy QT-2026-0301 sums to exact ₹48,000', () => {
  const res = calculateQuotationPricing({
    items: [
      { category: 'Hotel', description: 'Tea County', unitCost: 20000, quantity: 1 },
      { category: 'Transport', description: 'Innova', unitCost: 10000, quantity: 1 },
      { category: 'Activities', description: 'Tickets', unitCost: 6000, quantity: 1 },
      { category: 'Other', description: 'Permits', unitCost: 2000, quantity: 1 },
    ],
    marginAmount: 8000,
    discountAmount: 0,
    taxAmount: 2000,
  });
  assert.equal(res.internal.supplierCostTotal, 38000);
  assert.equal(res.customer.sellingSubtotal, 46000);
  assert.equal(res.customer.taxableAmount, 46000);
  assert.equal(res.customer.taxAmount, 2000);
  assert.equal(res.customer.totalAmount, 48000);
});

// 20. Customer-safe projection leaks ZERO internal fields
test('Customer-safe projection strips supplierCost, unitCost, marginAmount, netProfit', () => {
  const safe = toCustomerSafeQuotation({
    id: 'uuid-1',
    number: 'QT-2026-0301',
    customerName: 'Arun Kumar',
    supplierCostTotal: 35000,
    marginAmount: 7000,
    netProfit: 7000,
    subtotalAmount: 42000,
    discountAmount: 0,
    taxableAmount: 42000,
    taxAmount: 2100,
    totalAmount: 44100,
    items: [{ id: 'i1', category: 'Hotel', description: 'Munnar 3N', quantity: 6, unitCost: 3000, totalCost: 18000 }],
  });
  assert.equal('supplierCostTotal' in safe, false);
  assert.equal('marginAmount' in safe, false);
  assert.equal('netProfit' in safe, false);
  assert.equal('unitCost' in safe.items[0], false);
  assert.equal('totalCost' in safe.items[0], false);
  assert.equal(safe.totalAmount, 44100);
});

// 21. Tax-inclusive with mixed taxable & non-taxable items
test('Tax-inclusive 5% GST excludes non-taxable item proportionally', () => {
  const res = calculateQuotationPricing({
    items: [
      { category: 'Hotel', description: 'Taxable Stay', supplierCostPerUnit: 10500, quantity: 1, isTaxable: true },
      { category: 'Tickets', description: 'Exempt Entry Fee', supplierCostPerUnit: 2000, quantity: 1, isTaxable: false },
    ],
    taxRate: 5,
    taxInclusive: true,
  });
  assert.equal(res.customer.totalAmount, 12500);
  assert.equal(res.customer.taxableAmount, 10000);
  assert.equal(res.customer.taxAmount, 500);
});

// 22. Tax-exclusive with mixed taxable & non-taxable items
test('Tax-exclusive 5% GST excludes non-taxable item from tax', () => {
  const res = calculateQuotationPricing({
    items: [
      { category: 'Hotel', description: 'Taxable Stay', supplierCostPerUnit: 10000, quantity: 1, isTaxable: true },
      { category: 'Tickets', description: 'Exempt Entry Fee', supplierCostPerUnit: 2000, quantity: 1, isTaxable: false },
    ],
    taxRate: 5,
    taxInclusive: false,
  });
  assert.equal(res.customer.sellingSubtotal, 12000);
  assert.equal(res.customer.taxAmount, 500);
  assert.equal(res.customer.totalAmount, 12500);
});

console.log(`\nALL ${passed} PRICING ENGINE TESTS PASSED!`);
