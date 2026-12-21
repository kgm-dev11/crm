import { Router } from 'express';
import { requirePermission } from '../auth/auth.middleware.js';
import * as dashboardController from './dashboard.controller.js';

const router = Router();

router.get('/summary', requirePermission('dashboard.view'), dashboardController.summary);
router.get('/revenue', requirePermission('dashboard.view'), dashboardController.revenue);
router.get('/recent-activities', requirePermission('dashboard.view'), dashboardController.recentActivities);
router.get('/upcoming-trips', requirePermission('dashboard.view'), dashboardController.upcomingTrips);

export default router;
