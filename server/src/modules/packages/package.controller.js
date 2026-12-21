import { asyncHandler } from '../../utils/asyncHandler.js';
import * as packageService from './package.service.js';

export const list = asyncHandler(async (req, res) => {
  const data = await packageService.listPackages(req.query);
  res.status(200).json({ success: true, data });
});

export const getById = asyncHandler(async (req, res) => {
  const data = await packageService.getPackageById(req.params.id);
  res.status(200).json({ success: true, data });
});

export const create = asyncHandler(async (req, res) => {
  const data = await packageService.createPackage(req.body);
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req, res) => {
  const data = await packageService.updatePackage(req.params.id, req.body);
  res.status(200).json({ success: true, data });
});

export const archive = asyncHandler(async (req, res) => {
  const data = await packageService.archivePackage(req.params.id, {
    actorId: req.user?.id || null,
    ipAddress: req.ip,
  });
  res.status(200).json({ success: true, data });
});

export const restore = asyncHandler(async (req, res) => {
  const data = await packageService.restorePackage(req.params.id, {
    actorId: req.user?.id || null,
    ipAddress: req.ip,
  });
  res.status(200).json({ success: true, data });
});

export const remove = asyncHandler(async (req, res) => {
  const data = await packageService.deletePackage(req.params.id, {
    actorId: req.user?.id || null,
    ipAddress: req.ip,
  });
  res.status(200).json({ success: true, data });
});
