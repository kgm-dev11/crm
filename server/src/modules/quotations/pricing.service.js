import { Prisma } from '@prisma/client';
import { ApiError } from '../../utils/ApiError.js';

const Decimal = Prisma.Decimal;
const ZERO = new Decimal(0);
const HUNDRED = new Decimal(100);

export const UNIT_TYPES = [
  'PER_PERSON',
  'PER_ROOM',
  'PER_NIGHT',
  'PER_VEHICLE',
  'PER_DAY',
  'PER_TRIP',
  'PER_TICKET',
  'PER_MEAL',
  'FIXED_PACKAGE',
  'OTHER',
];

export const MARKUP_TYPES = ['FIXED', 'PERCENTAGE', 'MANUAL', 'NONE'];

export const DISCOUNT_TYPES = ['FIXED', 'PERCENTAGE', 'NONE'];

function toDecimal(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return ZERO;
  }
  let dec;
  try {
    dec = new Decimal(value);
  } catch {
    throw new ApiError(400, `${fieldName} must be a valid decimal number.`);
  }
  if (!dec.isFinite()) {
    throw new ApiError(400, `${fieldName} must be a finite number.`);
  }
  return dec;
}

export function round2(value) {
  const dec = value instanceof Decimal ? value : new Decimal(value || 0);
  return dec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

function validatePositiveQuantity(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new ApiError(400, `${fieldName} must be a positive integer (>= 1).`);
  }
  return num;
}

/**
 * Computes pricing for a single quotation service item using Prisma.Decimal.
 *
 * Quantity model:
 *   effectiveUnits = quantity * multiplier
 *   Examples:
 *     - Hotel:     quantity = 2 (rooms),  multiplier = 3 (nights) -> 6 room-nights × ₹3,000 = ₹18,000
 *     - Transport: quantity = 1 (vehicle), multiplier = 4 (days)  -> 4 vehicle-days × ₹2,500 = ₹10,000
 *     - Activity:  quantity = 4 (tickets), multiplier = 1         -> 4 × ₹750 = ₹3,000
 *
 * Markup model (cost-based):
 *   - NONE:       sellingSubtotal = supplierCostTotal, margin = 0
 *   - FIXED:      margin = markupValue, sellingSubtotal = supplierCostTotal + margin
 *   - PERCENTAGE: margin = round2(supplierCostTotal * markupValue / 100), sellingSubtotal = supplierCostTotal + margin
 *   - MANUAL:     sellingSubtotal = manualSellingTotal (or manualSellingPricePerUnit * effectiveUnits),
 *                 margin = sellingSubtotal - supplierCostTotal
 */
export function calculateLineItem(rawItem, index = 0) {
  const label = rawItem.description || rawItem.name || `Item #${index + 1}`;
  const category = String(rawItem.category || 'Other').trim();
  const unitType = rawItem.unitType ? String(rawItem.unitType).trim().toUpperCase() : 'FIXED_PACKAGE';

  if (!UNIT_TYPES.includes(unitType)) {
    throw new ApiError(400, `Item "${label}" has invalid unitType "${unitType}".`);
  }

  const quantity = validatePositiveQuantity(rawItem.quantity ?? 1, `Item "${label}" quantity`);
  const multiplier = validatePositiveQuantity(rawItem.multiplier ?? 1, `Item "${label}" multiplier`);
  const effectiveUnits = quantity * multiplier;

  // Backward compatibility: accept legacy `unitCost` when `supplierCostPerUnit` is not supplied
  const supplierCostInput =
    rawItem.supplierCostPerUnit !== undefined ? rawItem.supplierCostPerUnit : rawItem.unitCost;
  const supplierCostPerUnit = round2(toDecimal(supplierCostInput, `Item "${label}" supplierCostPerUnit`));

  if (supplierCostPerUnit.lt(ZERO)) {
    throw new ApiError(400, `Item "${label}" supplier cost cannot be negative.`);
  }

  const supplierCostTotal = round2(supplierCostPerUnit.mul(effectiveUnits));

  const markupType = rawItem.markupType
    ? String(rawItem.markupType).trim().toUpperCase()
    : rawItem.manualSellingPrice !== undefined || rawItem.sellingPricePerUnit !== undefined
      ? 'MANUAL'
      : 'NONE';

  if (!MARKUP_TYPES.includes(markupType)) {
    throw new ApiError(400, `Item "${label}" has invalid markupType "${markupType}".`);
  }

  const markupValue = round2(toDecimal(rawItem.markupValue ?? 0, `Item "${label}" markupValue`));
  if (markupValue.lt(ZERO)) {
    throw new ApiError(400, `Item "${label}" markup cannot be negative.`);
  }
  if (markupType === 'PERCENTAGE' && markupValue.gt(new Decimal(1000))) {
    throw new ApiError(400, `Item "${label}" percentage markup exceeds allowed range.`);
  }

  let sellingPriceTotal;
  let marginAmount;

  if (markupType === 'NONE') {
    sellingPriceTotal = supplierCostTotal;
    marginAmount = ZERO;
  } else if (markupType === 'FIXED') {
    marginAmount = markupValue;
    sellingPriceTotal = round2(supplierCostTotal.add(marginAmount));
  } else if (markupType === 'PERCENTAGE') {
    marginAmount = round2(supplierCostTotal.mul(markupValue).div(HUNDRED));
    sellingPriceTotal = round2(supplierCostTotal.add(marginAmount));
  } else {
    // MANUAL selling price
    if (rawItem.manualSellingPrice !== undefined && rawItem.manualSellingPrice !== null && rawItem.manualSellingPrice !== '') {
      sellingPriceTotal = round2(toDecimal(rawItem.manualSellingPrice, `Item "${label}" manualSellingPrice`));
    } else if (rawItem.sellingPricePerUnit !== undefined && rawItem.sellingPricePerUnit !== null && rawItem.sellingPricePerUnit !== '') {
      const perUnit = round2(toDecimal(rawItem.sellingPricePerUnit, `Item "${label}" sellingPricePerUnit`));
      if (perUnit.lt(ZERO)) {
        throw new ApiError(400, `Item "${label}" selling price cannot be negative.`);
      }
      sellingPriceTotal = round2(perUnit.mul(effectiveUnits));
    } else {
      throw new ApiError(400, `Item "${label}" with MANUAL markup requires manualSellingPrice or sellingPricePerUnit.`);
    }

    if (sellingPriceTotal.lt(ZERO)) {
      throw new ApiError(400, `Item "${label}" selling price cannot be negative.`);
    }
    marginAmount = round2(sellingPriceTotal.sub(supplierCostTotal));
  }

  const sellingPricePerUnit = round2(sellingPriceTotal.div(effectiveUnits));
  const isTaxable = rawItem.isTaxable !== undefined ? Boolean(rawItem.isTaxable) : true;

  return {
    category,
    description: rawItem.description || label,
    supplierId: rawItem.supplierId || null,
    unitType,
    quantity,
    multiplier,
    effectiveUnits,
    isTaxable,
    // Internal fields
    supplierCostPerUnit,
    supplierCostTotal,
    markupType,
    markupValue,
    marginAmount,
    // Customer-facing fields
    sellingPricePerUnit,
    sellingPriceTotal,
  };
}

/**
 * Authoritative Quotation Pricing Engine.
 *
 * Calculates:
 *   1. Line-item supplier costs, markups, and selling prices (Prisma.Decimal, ROUND_HALF_UP)
 *   2. Quotation-level markup (optional flat `marginAmount` when using legacy/overall margin mode)
 *   3. Quotation-level discount (`FIXED` or `PERCENTAGE`, validated <= eligible selling subtotal)
 *   4. Configurable tax (`taxRate` %, `taxInclusive` boolean, or explicit validated `taxAmount`)
 *   5. Final total and internal profit summary
 *
 * Tax rules:
 *   - Exclusive (taxInclusive = false, default):
 *       taxableAmount = round2(sellingSubtotal - discountAmount)
 *       taxAmount     = round2(taxableBasis * taxRate / 100)  (or validated flat taxAmount if provided without taxRate)
 *       totalAmount   = round2(taxableAmount + taxAmount)
 *   - Inclusive (taxInclusive = true):
 *       totalAmount   = round2(sellingSubtotal - discountAmount)
 *       taxableAmount = round2(totalAmount / (1 + taxRate / 100))
 *       taxAmount     = round2(totalAmount - taxableAmount)
 */
export function calculateQuotationPricing(input = {}) {
  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length === 0) {
    throw new ApiError(400, 'At least one quotation service item is required.');
  }

  const items = rawItems.map((item, idx) => calculateLineItem(item, idx));

  const supplierCostTotal = round2(
    items.reduce((acc, item) => acc.add(item.supplierCostTotal), ZERO)
  );
  const itemLevelMarginTotal = round2(
    items.reduce((acc, item) => acc.add(item.marginAmount), ZERO)
  );
  const itemsSellingSubtotal = round2(
    items.reduce((acc, item) => acc.add(item.sellingPriceTotal), ZERO)
  );

  // Optional quotation-level overall markup (supports legacy flat `marginAmount` mode cleanly)
  const overallMarkupAmount = round2(
    toDecimal(input.marginAmount ?? 0, 'marginAmount')
  );
  if (overallMarkupAmount.lt(ZERO)) {
    throw new ApiError(400, 'Quotation marginAmount cannot be negative.');
  }

  const totalMarginBeforeDiscount = round2(itemLevelMarginTotal.add(overallMarkupAmount));
  const sellingSubtotal = round2(itemsSellingSubtotal.add(overallMarkupAmount));

  // Discount calculation
  const discountType = input.discountType
    ? String(input.discountType).trim().toUpperCase()
    : input.discountAmount !== undefined || input.discount !== undefined
      ? 'FIXED'
      : 'NONE';

  if (!DISCOUNT_TYPES.includes(discountType)) {
    throw new ApiError(400, `Invalid discountType "${discountType}".`);
  }

  let discountAmount = ZERO;
  if (discountType === 'FIXED') {
    const rawDiscount = input.discountValue ?? input.discountAmount ?? input.discount ?? 0;
    discountAmount = round2(toDecimal(rawDiscount, 'discountAmount'));
  } else if (discountType === 'PERCENTAGE') {
    const pct = round2(toDecimal(input.discountValue ?? 0, 'discountValue'));
    if (pct.lt(ZERO) || pct.gt(HUNDRED)) {
      throw new ApiError(400, 'Percentage discount must be between 0 and 100.');
    }
    discountAmount = round2(sellingSubtotal.mul(pct).div(HUNDRED));
  }

  if (discountAmount.lt(ZERO)) {
    throw new ApiError(400, 'Discount cannot be negative.');
  }
  if (discountAmount.gt(sellingSubtotal)) {
    throw new ApiError(400, 'Discount cannot exceed the selling subtotal.');
  }

  // Tax calculation
  const taxInclusive = Boolean(input.taxInclusive);
  const hasTaxRate = input.taxRate !== undefined && input.taxRate !== null && input.taxRate !== '';
  const hasFlatTax =
    input.taxAmount !== undefined && input.taxAmount !== null && input.taxAmount !== '';

  let taxRate = ZERO;
  let taxableAmount;
  let taxAmount;
  let totalAmount;

  if (hasTaxRate) {
    taxRate = round2(toDecimal(input.taxRate, 'taxRate'));
    if (taxRate.lt(ZERO) || taxRate.gt(HUNDRED)) {
      throw new ApiError(400, 'taxRate must be between 0 and 100.');
    }

    const netAfterDiscount = round2(sellingSubtotal.sub(discountAmount));

    if (taxInclusive) {
      totalAmount = netAfterDiscount;
      if (taxRate.eq(ZERO)) {
        taxableAmount = totalAmount;
        taxAmount = ZERO;
      } else {
        // Exclude non-taxable items proportionally before backing out inclusive tax
        const taxableItemsSelling = round2(
          items
            .filter((i) => i.isTaxable)
            .reduce((acc, i) => acc.add(i.sellingPriceTotal), ZERO)
            .add(overallMarkupAmount)
        );
        const ratio = sellingSubtotal.gt(ZERO)
          ? taxableItemsSelling.div(sellingSubtotal)
          : ZERO;
        const eligibleInclusiveTotal = round2(netAfterDiscount.mul(ratio));
        const divisor = new Decimal(1).add(taxRate.div(HUNDRED));
        const eligibleTaxableExclTax = round2(eligibleInclusiveTotal.div(divisor));
        taxableAmount = eligibleTaxableExclTax;
        taxAmount = round2(eligibleInclusiveTotal.sub(eligibleTaxableExclTax));
      }
    } else {
      // Calculate tax only on taxable items proportionally if some items are non-taxable
      const taxableItemsSelling = round2(
        items
          .filter((i) => i.isTaxable)
          .reduce((acc, i) => acc.add(i.sellingPriceTotal), ZERO)
          .add(overallMarkupAmount)
      );
      const ratio = sellingSubtotal.gt(ZERO)
        ? taxableItemsSelling.div(sellingSubtotal)
        : ZERO;
      const eligibleTaxableBasis = round2(netAfterDiscount.mul(ratio));

      taxableAmount = netAfterDiscount;
      taxAmount = round2(eligibleTaxableBasis.mul(taxRate).div(HUNDRED));
      totalAmount = round2(taxableAmount.add(taxAmount));
    }
  } else {
    // Legacy/flat tax mode (no hardcoded percentage assumed)
    taxAmount = hasFlatTax ? round2(toDecimal(input.taxAmount, 'taxAmount')) : ZERO;
    if (taxAmount.lt(ZERO)) {
      throw new ApiError(400, 'Tax amount cannot be negative.');
    }
    if (taxInclusive) {
      totalAmount = round2(sellingSubtotal.sub(discountAmount));
      taxableAmount = round2(totalAmount.sub(taxAmount));
      if (taxableAmount.lt(ZERO)) {
        throw new ApiError(400, 'Tax amount cannot exceed net total when taxInclusive is true.');
      }
    } else {
      taxableAmount = round2(sellingSubtotal.sub(discountAmount));
      totalAmount = round2(taxableAmount.add(taxAmount));
    }
  }

  // Internal profit after discount (excludes tax collected for government)
  const netProfit = round2(totalMarginBeforeDiscount.sub(discountAmount));
  const profitMarginPercent = taxableAmount.gt(ZERO)
    ? round2(netProfit.mul(HUNDRED).div(taxableAmount))
    : ZERO;

  return {
    items,
    taxInclusive,
    discountType,
    taxRate: Number(taxRate.toString()),
    // Authoritative Prisma.Decimal values for persistence
    decimals: {
      supplierCostTotal,
      itemsSellingSubtotal,
      overallMarkupAmount,
      totalMarginBeforeDiscount,
      sellingSubtotal,
      discountAmount,
      taxableAmount,
      taxAmount,
      totalAmount,
      netProfit,
      profitMarginPercent,
    },
    // Serialized internal financial view
    internal: {
      supplierCostTotal: Number(supplierCostTotal.toString()),
      itemLevelMarginTotal: Number(itemLevelMarginTotal.toString()),
      overallMarkupAmount: Number(overallMarkupAmount.toString()),
      grossMarginTotal: Number(totalMarginBeforeDiscount.toString()),
      netProfit: Number(netProfit.toString()),
      profitMarginPercent: Number(profitMarginPercent.toString()),
      items: items.map((item) => ({
        category: item.category,
        description: item.description,
        supplierId: item.supplierId,
        unitType: item.unitType,
        quantity: item.quantity,
        multiplier: item.multiplier,
        effectiveUnits: item.effectiveUnits,
        isTaxable: item.isTaxable,
        supplierCostPerUnit: Number(item.supplierCostPerUnit.toString()),
        supplierCostTotal: Number(item.supplierCostTotal.toString()),
        markupType: item.markupType,
        markupValue: Number(item.markupValue.toString()),
        marginAmount: Number(item.marginAmount.toString()),
        sellingPricePerUnit: Number(item.sellingPricePerUnit.toString()),
        sellingPriceTotal: Number(item.sellingPriceTotal.toString()),
      })),
    },
    // Serialized customer-safe financial view (NEVER contains supplier cost or profit)
    customer: {
      sellingSubtotal: Number(sellingSubtotal.toString()),
      discountAmount: Number(discountAmount.toString()),
      taxableAmount: Number(taxableAmount.toString()),
      taxRate: Number(taxRate.toString()),
      taxInclusive,
      taxAmount: Number(taxAmount.toString()),
      totalAmount: Number(totalAmount.toString()),
      items: items.map((item) => ({
        category: item.category,
        description: item.description,
        unitType: item.unitType,
        quantity: item.quantity,
        multiplier: item.multiplier,
        effectiveUnits: item.effectiveUnits,
        sellingPricePerUnit: Number(item.sellingPricePerUnit.toString()),
        sellingPriceTotal: Number(item.sellingPriceTotal.toString()),
      })),
    },
  };
}

/**
 * Strips ALL internal financial fields from a formatted quotation object.
 * Safe for customer-facing previews, PDFs, and future public sharing endpoints.
 */
export function toCustomerSafeQuotation(formattedQuotation) {
  return {
    id: formattedQuotation.id,
    number: formattedQuotation.number,
    customerName: formattedQuotation.customerName,
    customerCode: formattedQuotation.customerCode,
    destination: formattedQuotation.destination,
    travelDate: formattedQuotation.travelDate,
    returnDate: formattedQuotation.returnDate,
    travellers: formattedQuotation.travellers,
    status: formattedQuotation.status,
    validUntil: formattedQuotation.validUntil,
    createdDate: formattedQuotation.createdDate,
    inclusions: formattedQuotation.inclusions || [],
    exclusions: formattedQuotation.exclusions || [],
    subtotalAmount: formattedQuotation.subtotalAmount,
    discountAmount: formattedQuotation.discountAmount,
    taxableAmount: formattedQuotation.taxableAmount,
    taxAmount: formattedQuotation.taxAmount,
    totalAmount: formattedQuotation.totalAmount,
    // Service descriptions only — no supplier purchase cost or internal margin
    items: (formattedQuotation.items || []).map((item) => ({
      id: item.id,
      category: item.category,
      description: item.description,
      quantity: item.quantity,
    })),
  };
}
