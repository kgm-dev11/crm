import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../auth/auth.middleware.js';
import * as leadController from './lead.controller.js';
import {
  createLeadSchema,
  leadIdSchema,
  listLeadsQuerySchema,
  updateLeadSchema,
  updateLeadStatusSchema,
} from './lead.validation.js';

const router = Router();

router.get('/', requirePermission('lead.view'), validate({ query: listLeadsQuerySchema }), leadController.list);
router.get('/:id', requirePermission('lead.view'), validate({ params: leadIdSchema }), leadController.getById);
router.post('/', requirePermission('lead.create'), validate({ body: createLeadSchema }), leadController.create);
router.put(
  '/:id',
  requirePermission('lead.edit'),
  validate({ params: leadIdSchema, body: updateLeadSchema }),
  leadController.update
);
router.patch(
  '/:id/status',
  requirePermission('lead.edit'),
  validate({ params: leadIdSchema, body: updateLeadStatusSchema }),
  leadController.updateStatus
);
router.post('/:id/convert', requirePermission('lead.convert'), validate({ params: leadIdSchema }), leadController.convert);
router.get('/:id/activities', requirePermission('lead.view'), validate({ params: leadIdSchema }), leadController.activities);
router.post('/:id/activities', requirePermission('lead.edit'), validate({ params: leadIdSchema }), leadController.addActivity);
router.delete('/:id', requirePermission('lead.delete'), validate({ params: leadIdSchema }), leadController.remove);

export default router;
