import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import * as quotationService from './quotation.service.js';
import { calculateQuotationPricing } from './pricing.service.js';
import {
  generateComparisonPdf,
  generateRevisionPdf,
  generateSingleQuotationPdf,
} from './pdf.service.js';
import { hasPermission, requirePermission } from '../auth/auth.middleware.js';

const router = Router();

/**
 * Strip confidential supplier costs, internal markup, profit and notes when
 * the authenticated user lacks `quotation.view_internal_cost` / `quotation.view_profit`.
 */
function redactQuotationForUser(user, q) {
  if (!q || typeof q !== 'object') return q;
  const canSeeCost = hasPermission(user, 'quotation.view_internal_cost');
  const canSeeProfit = hasPermission(user, 'quotation.view_profit');
  if (canSeeCost && canSeeProfit) return q;

  const clone = { ...q };
  if (!canSeeCost) {
    delete clone.supplierCostTotal;
    delete clone.pricingConfig;
    if (Array.isArray(clone.items)) {
      clone.items = clone.items.map(({ unitCost: _u, totalCost: _t, ...rest }) => rest);
    }
  }
  if (!canSeeProfit) {
    delete clone.marginAmount;
    delete clone.netProfit;
    delete clone.profitMarginPercent;
  }
  return clone;
}

function redactGroupForUser(user, group) {
  if (!group || !Array.isArray(group.alternatives)) return group;
  return {
    ...group,
    alternatives: group.alternatives.map((a) => redactQuotationForUser(user, a)),
  };
}

const idSchema = z.object({ id: z.string().uuid() });

const pricingItemSchema = z.object({
  category: z.string().default('Other'),
  description: z.string().min(1),
  supplierId: z.string().uuid().optional().nullable(),
  unitType: z.string().optional(),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').default(1),
  multiplier: z.coerce.number().int().min(1, 'Multiplier must be at least 1').default(1),
  // Accepts either new `supplierCostPerUnit` or legacy `unitCost`
  supplierCostPerUnit: z.coerce.number().min(0).optional(),
  unitCost: z.coerce.number().min(0).optional(),
  markupType: z.enum(['FIXED', 'PERCENTAGE', 'MANUAL', 'NONE']).optional(),
  markupValue: z.coerce.number().min(0).optional(),
  manualSellingPrice: z.coerce.number().min(0).optional(),
  sellingPricePerUnit: z.coerce.number().min(0).optional(),
  isTaxable: z.boolean().optional(),
});

const pricingPayloadSchema = z.object({
  marginAmount: z.coerce.number().min(0).optional(),
  discountType: z.enum(['FIXED', 'PERCENTAGE', 'NONE']).optional(),
  discountValue: z.coerce.number().min(0).optional(),
  discountAmount: z.coerce.number().min(0).optional(),
  taxRate: z.coerce.number().min(0).max(100).optional().nullable(),
  taxInclusive: z.boolean().optional(),
  taxAmount: z.coerce.number().min(0).optional(),
  items: z.array(pricingItemSchema).min(1, 'At least one quotation line item is required'),
});

const createSchema = pricingPayloadSchema.extend({
  customerId: z.string().uuid(),
  tripId: z.string().uuid(),
  itineraryId: z.string().uuid().optional().nullable(),
  optionLabel: z.string().optional(),
  validUntil: z.string().optional().nullable(),
  inclusions: z.array(z.string()).optional().default([]),
  exclusions: z.array(z.string()).optional().default([]),
  termsNotes: z.string().optional().nullable(),
});

// Dry-run authoritative backend calculator (no database writes)
router.post(
  '/calculate',
  requirePermission('quotation.create'),
  validate({ body: pricingPayloadSchema }),
  asyncHandler(async (req, res) => {
    const result = calculateQuotationPricing(req.body);
    const canSeeCost = hasPermission(req.user, 'quotation.view_internal_cost');
    const canSeeProfit = hasPermission(req.user, 'quotation.view_profit');
    res.status(200).json({
      success: true,
      data: {
        ...(canSeeCost && canSeeProfit ? { internal: result.internal } : {}),
        customer: result.customer,
      },
    });
  })
);

const groupIdSchema = z.object({ groupId: z.string().uuid() });

const alternativeOptionSchema = pricingPayloadSchema.extend({
  optionType: z.enum(['BUDGET', 'COMFORT', 'PREMIUM']),
  optionTitle: z.string().trim().min(1).max(160).optional(),
  customerDescription: z.string().trim().max(1000).optional(),
  inclusions: z.array(z.string()).optional().default([]),
  exclusions: z.array(z.string()).optional().default([]),
  termsNotes: z.string().optional().nullable(),
});

const createAlternativesSchema = z.object({
  customerId: z.string().uuid(),
  tripId: z.string().uuid(),
  itineraryId: z.string().uuid().optional().nullable(),
  validUntil: z.string().optional().nullable(),
  options: z.array(alternativeOptionSchema).length(3, 'Must provide exactly 3 alternatives'),
});

// Phase 5B.3: Three-option (Budget / Comfort / Premium) alternatives
router.post(
  '/alternatives',
  requirePermission('quotation.create'),
  validate({ body: createAlternativesSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.createQuotationAlternatives(req.body);
    res.status(201).json({ success: true, data: redactGroupForUser(req.user, data) });
  })
);

router.get(
  '/groups/:groupId',
  requirePermission('quotation.view'),
  validate({ params: groupIdSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.getQuotationGroup(req.params.groupId);
    res.status(200).json({ success: true, data: redactGroupForUser(req.user, data) });
  })
);

router.get(
  '/groups/:groupId/customer-view',
  requirePermission('quotation.view'),
  validate({ params: groupIdSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.getCustomerQuotationGroup(req.params.groupId);
    res.status(200).json({ success: true, data });
  })
);

router.post(
  '/groups/:groupId/select',
  requirePermission('quotation.edit_draft'),
  validate({
    params: groupIdSchema,
    body: z.object({ quotationId: z.string().uuid() }),
  }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.selectGroupOption(
      req.params.groupId,
      req.body.quotationId
    );
    res.status(200).json({ success: true, data: redactGroupForUser(req.user, data) });
  })
);

router.get(
  '/',
  requirePermission('quotation.view'),
  asyncHandler(async (req, res) => {
    const data = await quotationService.listQuotations({ archived: req.query.archived });
    res.status(200).json({
      success: true,
      data: data.map((q) => redactQuotationForUser(req.user, q)),
    });
  })
);

const versionParamSchema = z.object({
  id: z.string().uuid(),
  versionNumber: z.coerce.number().int().min(1),
});

const editSchema = pricingPayloadSchema.extend({
  itineraryId: z.string().uuid().optional().nullable(),
  optionLabel: z.string().optional(),
  optionTitle: z.string().optional(),
  customerDescription: z.string().optional(),
  validUntil: z.string().optional().nullable(),
  inclusions: z.array(z.string()).optional(),
  exclusions: z.array(z.string()).optional(),
  termsNotes: z.string().optional().nullable(),
  changeNote: z.string().max(300).optional(),
});

const duplicateSchema = z.object({
  customerId: z.string().uuid().optional(),
  tripId: z.string().uuid().optional(),
  itineraryId: z.string().uuid().optional().nullable(),
  optionLabel: z.string().optional(),
  validUntil: z.string().optional().nullable(),
});

router.post(
  '/groups/:groupId/duplicate',
  requirePermission('quotation.duplicate'),
  validate({ params: groupIdSchema, body: duplicateSchema.optional() }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.duplicateQuotationGroup(
      req.params.groupId,
      req.body || {}
    );
    res.status(201).json({ success: true, data: redactGroupForUser(req.user, data) });
  })
);

// Phase 5B.5: Revision history, snapshot PDFs & duplication
router.get(
  '/:id/revisions/:versionNumber/pdf',
  requirePermission('quotation.download_pdf'),
  validate({ params: versionParamSchema }),
  asyncHandler(async (req, res) => {
    const { buffer, filename } = await generateRevisionPdf(
      req.params.id,
      req.params.versionNumber
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.status(200).send(buffer);
  })
);

router.get(
  '/:id/revisions/:versionNumber',
  requirePermission('quotation.view_internal_cost'),
  validate({ params: versionParamSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.getQuotationRevision(
      req.params.id,
      req.params.versionNumber
    );
    res.status(200).json({ success: true, data });
  })
);

router.get(
  '/:id/revisions',
  requirePermission('quotation.view'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.getQuotationRevisions(req.params.id);
    res.status(200).json({ success: true, data });
  })
);

router.post(
  '/:id/revisions',
  requirePermission('quotation.revise'),
  validate({ params: idSchema, body: editSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.createQuotationRevision(req.params.id, req.body);
    res.status(201).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

router.post(
  '/:id/duplicate',
  requirePermission('quotation.duplicate'),
  validate({ params: idSchema, body: duplicateSchema.optional() }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.duplicateQuotation(req.params.id, req.body || {});
    res.status(201).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

router.put(
  '/:id',
  requirePermission('quotation.edit_draft'),
  validate({ params: idSchema, body: editSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.updateDraftQuotation(req.params.id, req.body);
    res.status(200).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

// Phase 5B.4: Downloadable customer-safe binary PDFs
router.get(
  '/groups/:groupId/pdf',
  requirePermission('quotation.download_pdf'),
  validate({ params: groupIdSchema }),
  asyncHandler(async (req, res) => {
    const { buffer, filename } = await generateComparisonPdf(req.params.groupId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.status(200).send(buffer);
  })
);

router.get(
  '/:id/pdf',
  requirePermission('quotation.download_pdf'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const { buffer, filename } = await generateSingleQuotationPdf(req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.status(200).send(buffer);
  })
);

// Customer-safe view (strips ALL supplier costs & internal margin)
router.get(
  '/:id/customer-view',
  requirePermission('quotation.view'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.getCustomerQuotationById(req.params.id);
    res.status(200).json({ success: true, data });
  })
);

router.get(
  '/:id',
  requirePermission('quotation.view'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.getQuotationById(req.params.id);
    res.status(200).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

router.post(
  '/',
  requirePermission('quotation.create'),
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.createQuotation(req.body);
    res.status(201).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

router.patch(
  '/:id/status',
  requirePermission('quotation.edit_draft'),
  validate({ params: idSchema, body: z.object({ status: z.string().min(1) }) }),
  asyncHandler(async (req, res) => {
    const normalized = String(req.body.status || '').trim().toUpperCase();
    if (normalized === 'APPROVED' && !hasPermission(req.user, 'quotation.approve')) {
      return res.status(403).json({
        success: false,
        error: { message: 'Forbidden: missing required permission (quotation.approve).' },
      });
    }
    const data = await quotationService.updateQuotationStatus(req.params.id, req.body.status);
    res.status(200).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

router.post(
  '/:id/approve',
  requirePermission('quotation.approve'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.updateQuotationStatus(req.params.id, 'APPROVED');
    res.status(200).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

router.post(
  '/:id/convert-to-booking',
  requirePermission('quotation.convert_booking'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.convertQuotationToBooking(req.params.id, req.body || {});
    res.status(201).json({ success: true, data });
  })
);

// Phase 7B: Safe Archive, Restore & Delete for Quotations
router.post(
  '/:id/archive',
  requirePermission('quotation.archive'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.archiveQuotation(req.params.id, {
      actorId: req.user?.id || null,
      ipAddress: req.ip,
    });
    res.status(200).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

router.post(
  '/:id/restore',
  requirePermission('quotation.archive'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.restoreQuotation(req.params.id, {
      actorId: req.user?.id || null,
      ipAddress: req.ip,
    });
    res.status(200).json({ success: true, data: redactQuotationForUser(req.user, data) });
  })
);

router.delete(
  '/:id',
  requirePermission('quotation.delete'),
  validate({ params: idSchema }),
  asyncHandler(async (req, res) => {
    const data = await quotationService.deleteQuotation(req.params.id, {
      actorId: req.user?.id || null,
      ipAddress: req.ip,
    });
    res.status(200).json({ success: true, data });
  })
);

export default router;
