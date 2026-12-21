import { ApiError } from '../utils/ApiError.js';

/**
 * Zod request validation middleware.
 * Accepts schemas for body, query, and/or params.
 */
export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      if (body) {
        req.body = body.parse(req.body);
      }
      if (query) {
        req.query = query.parse(req.query);
      }
      if (params) {
        req.params = params.parse(req.params);
      }
      next();
    } catch (error) {
      if (error.name === 'ZodError') {
        return next(
          new ApiError(400, 'Request validation failed', error.flatten().fieldErrors)
        );
      }
      next(error);
    }
  };
}
