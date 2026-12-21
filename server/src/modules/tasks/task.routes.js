import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../auth/auth.middleware.js';
import * as taskController from './task.controller.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskIdSchema,
  updateTaskSchema,
} from './task.validation.js';

const router = Router();

router.get('/', requirePermission('task.view'), validate({ query: listTasksQuerySchema }), taskController.list);
router.get('/:id', requirePermission('task.view'), validate({ params: taskIdSchema }), taskController.getById);
router.post('/', requirePermission('task.manage'), validate({ body: createTaskSchema }), taskController.create);
router.put(
  '/:id',
  requirePermission('task.manage'),
  validate({ params: taskIdSchema, body: updateTaskSchema }),
  taskController.update
);
router.patch('/:id/complete', requirePermission('task.manage'), validate({ params: taskIdSchema }), taskController.toggleComplete);

export default router;
