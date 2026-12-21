import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../auth/auth.middleware.js';
import * as packageController from './package.controller.js';
import {
  createPackageSchema,
  listPackagesQuerySchema,
  packageIdSchema,
  updatePackageSchema,
} from './package.validation.js';

const router = Router();

router.get('/', requirePermission('package.view'), validate({ query: listPackagesQuerySchema }), packageController.list);
router.get('/:id', requirePermission('package.view'), validate({ params: packageIdSchema }), packageController.getById);
router.post('/', requirePermission('package.manage'), validate({ body: createPackageSchema }), packageController.create);
router.put(
  '/:id',
  requirePermission('package.manage'),
  validate({ params: packageIdSchema, body: updatePackageSchema }),
  packageController.update
);
router.post('/:id/archive', requirePermission('package.archive'), validate({ params: packageIdSchema }), packageController.archive);
router.post('/:id/restore', requirePermission('package.archive'), validate({ params: packageIdSchema }), packageController.restore);
router.delete('/:id', requirePermission('package.delete'), validate({ params: packageIdSchema }), packageController.remove);

export default router;
