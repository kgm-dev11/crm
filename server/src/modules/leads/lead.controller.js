import { asyncHandler } from '../../utils/asyncHandler.js';
import * as leadService from './lead.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await leadService.listLeads(req.query);
  res.status(200).json({ success: true, ...result });
});

export const getById = asyncHandler(async (req, res) => {
  const data = await leadService.getLeadById(req.params.id);
  res.status(200).json({ success: true, data });
});

export const create = asyncHandler(async (req, res) => {
  const data = await leadService.createLead(req.body);
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req, res) => {
  const data = await leadService.updateLead(req.params.id, req.body);
  res.status(200).json({ success: true, data });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const data = await leadService.updateLeadStatus(req.params.id, req.body.status);
  res.status(200).json({ success: true, data });
});

export const remove = asyncHandler(async (req, res) => {
  const data = await leadService.deleteLead(req.params.id);
  res.status(200).json({ success: true, data });
});

export const activities = asyncHandler(async (req, res) => {
  const data = await leadService.getLeadActivities(req.params.id);
  res.status(200).json({ success: true, data });
});

export const addActivity = asyncHandler(async (req, res) => {
  const data = await leadService.addLeadActivity(req.params.id, req.body);
  res.status(201).json({ success: true, data });
});

export const convert = asyncHandler(async (req, res) => {
  const data = await leadService.convertLead(req.params.id, req.body || {});
  res.status(200).json({ success: true, data });
});
