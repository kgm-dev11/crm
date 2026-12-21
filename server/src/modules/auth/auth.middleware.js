import { ApiError } from '../../utils/ApiError.js';
import { getSessionByToken, SESSION_COOKIE_NAME } from './auth.service.js';

export function hasPermission(user, code) {
  if (!user) return false;
  if (user.canonicalRoles?.includes('OWNER')) return true;
  return Array.isArray(user.permissions) && user.permissions.includes(code);
}

/**
 * Requires a valid, non-expired, non-revoked server-side session cookie
 * belonging to an active employee. Returns 401 otherwise.
 */
export async function requireAuth(req, _res, next) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken) {
      return next(new ApiError(401, 'Authentication required. Please sign in.'));
    }

    const session = await getSessionByToken(rawToken);
    if (!session) {
      return next(new ApiError(401, 'Session expired or invalid. Please sign in again.'));
    }

    req.auth = session;
    req.user = session.user;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Double-submit / synchronizer CSRF protection for state-changing requests
 * authenticated via HttpOnly session cookie.
 */
export function requireCsrf(req, _res, next) {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    return next();
  }
  if (!req.auth) {
    return next(new ApiError(401, 'Authentication required.'));
  }

  const headerToken = req.get('x-csrf-token');
  if (!headerToken || headerToken !== req.auth.csrfToken) {
    return next(new ApiError(403, 'Invalid or missing CSRF token.'));
  }
  return next();
}

/**
 * Require ALL specified permission codes. Returns 403 if missing.
 */
export function requirePermission(...codes) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    const missing = codes.filter((c) => !hasPermission(req.user, c));
    if (missing.length > 0) {
      return next(
        new ApiError(403, `Forbidden: missing required permission (${missing.join(', ')}).`)
      );
    }
    return next();
  };
}

/**
 * Require AT LEAST ONE of the specified permission codes. Returns 403 if none match.
 */
export function requireAnyPermission(...codes) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (codes.some((c) => hasPermission(req.user, c))) {
      return next();
    }
    return next(
      new ApiError(403, `Forbidden: requires one of (${codes.join(', ')}).`)
    );
  };
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    const matched = (req.user.canonicalRoles || []).some((r) => allowedRoles.includes(r));
    if (!matched) {
      return next(new ApiError(403, 'Forbidden: insufficient role privileges.'));
    }
    return next();
  };
}
