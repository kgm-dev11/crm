import { checkDatabaseConnection } from '../../config/database.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const getHealth = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'pv-holidays-crm-api',
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

export const getDatabaseHealth = asyncHandler(async (_req, res) => {
  try {
    const db = await checkDatabaseConnection();

    if (!db.connected) {
      return res.status(503).json({
        success: false,
        service: 'pv-holidays-crm-api',
        database: db,
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(200).json({
      success: true,
      service: 'pv-holidays-crm-api',
      database: db,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(503).json({
      success: false,
      service: 'pv-holidays-crm-api',
      database: {
        connected: false,
        configured: true,
        message: 'Failed to connect to Neon PostgreSQL database.',
      },
      timestamp: new Date().toISOString(),
    });
  }
});
