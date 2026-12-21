import { asyncHandler } from '../../utils/asyncHandler.js';
import * as dashboardService from './dashboard.service.js';

export const summary = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getDashboardSummary();
  res.status(200).json({ success: true, data });
});

export const revenue = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getDashboardRevenue();
  res.status(200).json({ success: true, data });
});

export const recentActivities = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getRecentActivities();
  res.status(200).json({ success: true, data });
});

export const upcomingTrips = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getUpcomingTrips();
  res.status(200).json({ success: true, data });
});
