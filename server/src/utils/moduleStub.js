import { Router } from 'express';

/**
 * Helper to create a clean stub router for planned CRM modules.
 * Replace each module's router with controller + service + validation layers
 * as the module is implemented.
 */
export function createModuleStubRouter(moduleName, description) {
  const router = Router();

  router.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      module: moduleName,
      status: 'planned',
      message: `${moduleName} API module is scaffolded and ready for implementation.`,
      description,
      data: [],
    });
  });

  return router;
}
