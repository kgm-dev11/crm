import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import { requireAuth, requireCsrf } from './modules/auth/auth.middleware.js';
import customerRoutes from './modules/customers/customer.routes.js';
import leadRoutes from './modules/leads/lead.routes.js';
import taskRoutes from './modules/tasks/task.routes.js';
import packageRoutes from './modules/packages/package.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import userRoutes from './modules/users/user.routes.js';
import tripRoutes from './modules/trips/trip.routes.js';
import itineraryRoutes from './modules/itineraries/itinerary.routes.js';
import quotationRoutes from './modules/quotations/quotation.routes.js';
import bookingRoutes from './modules/bookings/booking.routes.js';
import paymentRoutes from './modules/payments/payment.routes.js';
import operationRoutes from './modules/operations/operation.routes.js';
import quotationDesignerRoutes from './modules/quotation-designer/designer.routes.js';
import { createModuleStubRouter } from './utils/moduleStub.js';

export function createApp() {
  const app = express();
  if (env.isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(helmet());

  const allowedOrigins = env.CLIENT_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow server-to-server/CLI requests with no Origin header, and exact trusted origins
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  // Public API metadata
  app.get('/api', (_req, res) => {
    res.status(200).json({
      success: true,
      name: 'PV Holidays & Trips CRM API',
      version: '0.6.0-auth',
      database: 'Neon PostgreSQL + Prisma',
      authRequired: true,
    });
  });

  // Public health checks
  app.use('/api/health', healthRoutes);
  app.use('/api/v1/health', healthRoutes);

  // Authentication endpoints (login, logout, me, change-password)
  app.use('/api/auth', authRoutes);

  // Protected CRM API Modules — require valid session cookie + CSRF token on mutations
  const protectedChain = [requireAuth, requireCsrf];

  app.use('/api/customers', ...protectedChain, customerRoutes);
  app.use('/api/leads', ...protectedChain, leadRoutes);
  app.use('/api/tasks', ...protectedChain, taskRoutes);
  app.use('/api/packages', ...protectedChain, packageRoutes);
  app.use('/api/dashboard', ...protectedChain, dashboardRoutes);
  app.use('/api/employees', ...protectedChain, userRoutes);

  // Phase 4–5B Lead-to-Booking Workflow Modules
  app.use('/api/trips', ...protectedChain, tripRoutes);
  app.use('/api/itineraries', ...protectedChain, itineraryRoutes);
  app.use('/api/quotations', ...protectedChain, quotationRoutes);
  app.use('/api/quotation-designer', ...protectedChain, quotationDesignerRoutes);
  app.use('/api/bookings', ...protectedChain, bookingRoutes);
  app.use('/api/payments', ...protectedChain, paymentRoutes);
  app.use('/api/operations', ...protectedChain, operationRoutes);

  // Scaffolded Finance stub (protected)
  app.use(
    '/api/finance',
    ...protectedChain,
    createModuleStubRouter('finance', 'Invoices & expenses')
  );

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
