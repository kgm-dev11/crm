import crypto from 'node:crypto';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { requirePermission } from '../auth/auth.middleware.js';
import * as designerService from './designer.service.js';
import { generateDesignerPdf } from './designer.pdf.js';
import { SECTION_LIBRARY } from './templates.js';

const router = Router();

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    try {
      const dir = designerService.ensureMediaDir(req.params.quotationId);
      cb(null, dir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (_req, file, cb) => {
    const ext = EXT_MAP[file.mimetype] || '.bin';
    const key = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, key);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max per image
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPEG, PNG, and WebP images are permitted.'));
    }
    return cb(null, true);
  },
});

const qtIdSchema = z.object({ quotationId: z.string().uuid() });
const qtTemplateSchema = z.object({
  quotationId: z.string().uuid(),
  templateId: z.string().min(1).max(60),
});
const assetIdSchema = z.object({ assetId: z.string().uuid() });

const saveDocSchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  sections: z.array(z.any()).min(1, 'Document must contain at least one section'),
});

// Template gallery metadata + section library
router.get(
  '/templates',
  requirePermission('quotation.view'),
  asyncHandler(async (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        templates: designerService.getTemplates(),
        sectionLibrary: SECTION_LIBRARY,
      },
    });
  })
);

// List saved design document revisions for a quotation
router.get(
  '/:quotationId/documents',
  requirePermission('quotation.view'),
  validate({ params: qtIdSchema }),
  asyncHandler(async (req, res) => {
    const data = await designerService.listSavedDocuments(req.params.quotationId);
    res.status(200).json({ success: true, data });
  })
);

// Load template preview / editable document (strictly customer-safe data)
router.get(
  '/:quotationId/templates/:templateId',
  requirePermission('quotation.view'),
  validate({ params: qtTemplateSchema }),
  asyncHandler(async (req, res) => {
    const data = await designerService.getDesignerPayload(
      req.params.quotationId,
      req.params.templateId
    );
    res.status(200).json({ success: true, data });
  })
);

// Save customized design document as a new design revision
router.put(
  '/:quotationId/templates/:templateId',
  requirePermission('quotation.edit_draft'),
  validate({ params: qtTemplateSchema, body: saveDocSchema }),
  asyncHandler(async (req, res) => {
    const data = await designerService.saveDesignDocument({
      quotationId: req.params.quotationId,
      templateId: req.params.templateId,
      title: req.body.title,
      sections: req.body.sections,
      userId: req.user?.id || null,
    });
    res.status(200).json({ success: true, data });
  })
);

// Download customer-safe A4 PDF rendered via Puppeteer + local Chrome
router.get(
  '/:quotationId/templates/:templateId/pdf',
  requirePermission('quotation.download_pdf'),
  validate({ params: qtTemplateSchema }),
  asyncHandler(async (req, res) => {
    const { buffer, filename } = await generateDesignerPdf(
      req.params.quotationId,
      req.params.templateId
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.status(200).send(buffer);
  })
);

// Upload image asset (persistent local disk + metadata in Postgres — never base64 in DB)
router.post(
  '/:quotationId/media',
  requirePermission('quotation.edit_draft'),
  validate({ params: qtIdSchema }),
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ApiError(400, 'Please attach an image file under the "image" field.');
    }
    const safeDir = path.basename(path.dirname(req.file.path));
    const storageKey = `${safeDir}/${req.file.filename}`;
    const data = await designerService.recordMediaAsset({
      quotationId: req.params.quotationId,
      documentId: req.body?.documentId || null,
      filename: req.file.originalname,
      storageKey,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      caption: req.body?.caption || '',
      uploadedById: req.user?.id || null,
    });
    res.status(201).json({ success: true, data });
  })
);

// Authenticated image serving (prevents public URL leakage)
router.get(
  '/media/:assetId',
  requirePermission('quotation.view'),
  validate({ params: assetIdSchema }),
  asyncHandler(async (req, res) => {
    const { asset, fullPath } = await designerService.getMediaAssetForServing(req.params.assetId);
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(fullPath);
  })
);

router.patch(
  '/media/:assetId',
  requirePermission('quotation.edit_draft'),
  validate({ params: assetIdSchema, body: z.object({ caption: z.string().max(300) }) }),
  asyncHandler(async (req, res) => {
    const data = await designerService.updateMediaCaption(req.params.assetId, req.body.caption);
    res.status(200).json({ success: true, data });
  })
);

router.delete(
  '/media/:assetId',
  requirePermission('quotation.edit_draft'),
  validate({ params: assetIdSchema }),
  asyncHandler(async (req, res) => {
    const data = await designerService.deleteMediaAsset(req.params.assetId);
    res.status(200).json({ success: true, data });
  })
);

export default router;
