import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export function errorHandler(err, req, res, _next) {
  const statusCode = err instanceof ApiError ? err.statusCode : err.statusCode || 500;
  const message =
    err instanceof ApiError || statusCode < 500
      ? err.message
      : 'An unexpected internal server error occurred.';

  const payload = {
    success: false,
    error: {
      message,
      ...(err.details ? { details: err.details } : {}),
      ...(env.isDevelopment && err.stack ? { stack: err.stack } : {}),
    },
  };

  if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
  }

  res.status(statusCode).json(payload);
}
