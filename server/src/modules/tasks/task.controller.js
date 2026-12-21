import { asyncHandler } from '../../utils/asyncHandler.js';
import * as taskService from './task.service.js';

export const list = asyncHandler(async (req, res) => {
  const data = await taskService.listTasks(req.query);
  res.status(200).json({ success: true, data });
});

export const getById = asyncHandler(async (req, res) => {
  const data = await taskService.getTaskById(req.params.id);
  res.status(200).json({ success: true, data });
});

export const create = asyncHandler(async (req, res) => {
  const data = await taskService.createTask(req.body);
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req, res) => {
  const data = await taskService.updateTask(req.params.id, req.body);
  res.status(200).json({ success: true, data });
});

export const toggleComplete = asyncHandler(async (req, res) => {
  const data = await taskService.toggleCompleteTask(req.params.id);
  res.status(200).json({ success: true, data });
});
