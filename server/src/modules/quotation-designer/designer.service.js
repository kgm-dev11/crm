import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import { getCustomerQuotationById } from '../quotations/quotation.service.js';
import { buildDefaultSections, getTemplateById, listTemplates } from './templates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const MEDIA_ROOT_DIR = path.resolve(__dirname, '../../../uploads/quotation-media');

export function ensureMediaDir(quotationId) {
  const safeId = String(quotationId).replace(/[^a-zA-Z0-9-]/g, '');
  const dir = path.join(MEDIA_ROOT_DIR, safeId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function fetchCustomerSafeItinerary(itineraryId) {
  if (!itineraryId) return null;
  return prisma.itinerary.findUnique({
    where: { id: itineraryId },
    select: {
      id: true,
      title: true,
      summary: true,
      days: {
        orderBy: { dayNumber: 'asc' },
        select: {
          dayNumber: true,
          title: true,
          hotelName: true,
          transport: true,
          meals: true,
          items: { orderBy: { sortOrder: 'asc' }, select: { title: true } },
        },
      },
    },
  });
}

export function getTemplates() {
  return listTemplates();
}

export async function getDesignerPayload(quotationId, templateId) {
  const template = getTemplateById(templateId);
  if (!template) throw new ApiError(404, `Unknown quotation template: ${templateId}`);

  // Customer-safe quotation only — NEVER exposes supplier cost, markup, profit, or internal notes
  const quotation = await getCustomerQuotationById(quotationId);
  const qtMeta = await prisma.quotation.findUnique({
    where: { id: quotationId },
    select: { itineraryId: true },
  });
  const itinerary = await fetchCustomerSafeItinerary(qtMeta?.itineraryId);

  const savedDoc = await prisma.quotationDesignDocument.findFirst({
    where: { quotationId, templateId, isActive: true },
    orderBy: { revisionNumber: 'desc' },
  });

  const mediaAssets = await prisma.quotationMediaAsset.findMany({
    where: { quotationId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      quotationId: true,
      documentId: true,
      filename: true,
      mimeType: true,
      sizeBytes: true,
      caption: true,
      createdAt: true,
    },
  });

  return {
    template,
    quotation,
    itinerary,
    document: savedDoc
      ? {
          id: savedDoc.id,
          quotationId: savedDoc.quotationId,
          templateId: savedDoc.templateId,
          revisionNumber: savedDoc.revisionNumber,
          title: savedDoc.title,
          sections: savedDoc.sections,
          updatedAt: savedDoc.updatedAt,
          isSaved: true,
        }
      : {
          id: null,
          quotationId,
          templateId,
          revisionNumber: 0,
          title: `${quotation.destination || 'Holiday'} — ${template.name}`,
          sections: buildDefaultSections(templateId, quotation, itinerary),
          updatedAt: null,
          isSaved: false,
        },
    media: mediaAssets.map((m) => ({
      ...m,
      url: `/api/quotation-designer/media/${m.id}`,
    })),
  };
}

export async function listSavedDocuments(quotationId) {
  const quotation = await prisma.quotation.findUnique({
    where: { id: quotationId },
    select: { id: true },
  });
  if (!quotation) throw new ApiError(404, 'Quotation not found.');

  const docs = await prisma.quotationDesignDocument.findMany({
    where: { quotationId },
    orderBy: [{ templateId: 'asc' }, { revisionNumber: 'desc' }],
    select: {
      id: true,
      quotationId: true,
      templateId: true,
      revisionNumber: true,
      title: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return docs;
}

/**
 * Saves a customized design document as a new immutable revision (separate from QuotationVersion).
 * Editing a document NEVER alters the reusable template or the underlying quotation totals.
 */
export async function saveDesignDocument({ quotationId, templateId, title, sections, userId }) {
  const template = getTemplateById(templateId);
  if (!template) throw new ApiError(404, `Unknown quotation template: ${templateId}`);

  const quotation = await prisma.quotation.findUnique({
    where: { id: quotationId },
    select: { id: true, quotationNumber: true },
  });
  if (!quotation) throw new ApiError(404, 'Quotation not found.');

  if (!Array.isArray(sections)) {
    throw new ApiError(400, 'Document sections must be an array.');
  }

  const saved = await prisma.$transaction(async (tx) => {
    const latest = await tx.quotationDesignDocument.findFirst({
      where: { quotationId, templateId },
      orderBy: { revisionNumber: 'desc' },
      select: { revisionNumber: true },
    });
    const nextRev = (latest?.revisionNumber || 0) + 1;

    await tx.quotationDesignDocument.updateMany({
      where: { quotationId, templateId, isActive: true },
      data: { isActive: false },
    });

    const doc = await tx.quotationDesignDocument.create({
      data: {
        quotationId,
        templateId,
        revisionNumber: nextRev,
        title: title || `${quotation.quotationNumber} — ${template.name}`,
        sections,
        isActive: true,
        createdById: userId || null,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: userId || null,
        entityType: 'QuotationDesignDocument',
        entityId: doc.id,
        action: 'DESIGN_DOCUMENT_SAVED',
        changes: {
          quotationId,
          quotationNumber: quotation.quotationNumber,
          templateId,
          revisionNumber: nextRev,
        },
      },
    });

    return doc;
  });

  return {
    id: saved.id,
    quotationId: saved.quotationId,
    templateId: saved.templateId,
    revisionNumber: saved.revisionNumber,
    title: saved.title,
    sections: saved.sections,
    updatedAt: saved.updatedAt,
    isSaved: true,
  };
}

export async function recordMediaAsset({
  quotationId,
  documentId = null,
  filename,
  storageKey,
  mimeType,
  sizeBytes,
  caption = '',
  uploadedById = null,
}) {
  const quotation = await prisma.quotation.findUnique({
    where: { id: quotationId },
    select: { id: true },
  });
  if (!quotation) throw new ApiError(404, 'Quotation not found.');

  const asset = await prisma.quotationMediaAsset.create({
    data: {
      quotationId,
      documentId: documentId || null,
      filename: String(filename).slice(0, 180),
      storageKey,
      mimeType,
      sizeBytes,
      caption: caption ? String(caption).slice(0, 300) : null,
      uploadedById,
    },
  });

  return {
    id: asset.id,
    quotationId: asset.quotationId,
    documentId: asset.documentId,
    filename: asset.filename,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    caption: asset.caption || '',
    createdAt: asset.createdAt,
    url: `/api/quotation-designer/media/${asset.id}`,
  };
}

export async function getMediaAssetForServing(assetId) {
  const asset = await prisma.quotationMediaAsset.findUnique({ where: { id: assetId } });
  if (!asset) throw new ApiError(404, 'Image asset not found.');

  const fullPath = path.resolve(MEDIA_ROOT_DIR, asset.storageKey);
  // Path-traversal guard
  if (!fullPath.startsWith(MEDIA_ROOT_DIR)) {
    throw new ApiError(403, 'Forbidden media path.');
  }
  if (!fs.existsSync(fullPath)) {
    throw new ApiError(404, 'Image file not found on disk.');
  }

  return { asset, fullPath };
}

export async function deleteMediaAsset(assetId) {
  const asset = await prisma.quotationMediaAsset.findUnique({ where: { id: assetId } });
  if (!asset) throw new ApiError(404, 'Image asset not found.');

  const fullPath = path.resolve(MEDIA_ROOT_DIR, asset.storageKey);
  if (fullPath.startsWith(MEDIA_ROOT_DIR) && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
  await prisma.quotationMediaAsset.delete({ where: { id: assetId } });
  return { deleted: true, id: assetId };
}

export async function updateMediaCaption(assetId, caption) {
  const updated = await prisma.quotationMediaAsset.update({
    where: { id: assetId },
    data: { caption: caption ? String(caption).slice(0, 300) : null },
  });
  return {
    id: updated.id,
    caption: updated.caption || '',
    url: `/api/quotation-designer/media/${updated.id}`,
  };
}
