import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../auth/auth.middleware.js';
import * as customerController from './customer.controller.js';
import {
  createCustomerSchema,
  customerIdSchema,
  listCustomersQuerySchema,
  updateCustomerSchema,
} from './customer.validation.js';

const router = Router();

router.get('/', requirePermission('customer.view'), validate({ query: listCustomersQuerySchema }), customerController.list);
router.get('/:id', requirePermission('customer.view'), validate({ params: customerIdSchema }), customerController.getById);
router.post('/', requirePermission('customer.create'), validate({ body: createCustomerSchema }), customerController.create);
router.put(
  '/:id',
  requirePermission('customer.edit'),
  validate({ params: customerIdSchema, body: updateCustomerSchema }),
  customerController.update
);
router.post('/:id/archive', requirePermission('customer.archive'), validate({ params: customerIdSchema }), customerController.archive);
router.post('/:id/restore', requirePermission('customer.archive'), validate({ params: customerIdSchema }), customerController.restore);
router.delete('/:id', requirePermission('customer.delete'), validate({ params: customerIdSchema }), customerController.remove);

export default router;
