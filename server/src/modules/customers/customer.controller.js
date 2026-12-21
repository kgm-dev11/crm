import { asyncHandler } from '../../utils/asyncHandler.js';
import * as customerService from './customer.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await customerService.listCustomers(req.query);
  res.status(200).json({ success: true, ...result });
});

export const getById = asyncHandler(async (req, res) => {
  const data = await customerService.getCustomerById(req.params.id);
  res.status(200).json({ success: true, data });
});

export const create = asyncHandler(async (req, res) => {
  const data = await customerService.createCustomer(req.body);
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req, res) => {
  const data = await customerService.updateCustomer(req.params.id, req.body);
  res.status(200).json({ success: true, data });
});

export const archive = asyncHandler(async (req, res) => {
  const data = await customerService.archiveCustomer(req.params.id, {
    actorId: req.user?.id || null,
    ipAddress: req.ip,
  });
  res.status(200).json({ success: true, data });
});

export const restore = asyncHandler(async (req, res) => {
  const data = await customerService.restoreCustomer(req.params.id, {
    actorId: req.user?.id || null,
    ipAddress: req.ip,
  });
  res.status(200).json({ success: true, data });
});

export const remove = asyncHandler(async (req, res) => {
  const data = await customerService.deleteCustomer(req.params.id, {
    actorId: req.user?.id || null,
    ipAddress: req.ip,
  });
  res.status(200).json({ success: true, data });
});
