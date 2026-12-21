import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import {
  changeOwnPassword,
  CSRF_COOKIE_NAME,
  getCsrfCookieOptions,
  getSessionCookieOptions,
  loginWithEmailPassword,
  revokeSessionByToken,
  SESSION_COOKIE_NAME,
} from './auth.service.js';
import { requireAuth, requireCsrf } from './auth.middleware.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      message: 'Too many login attempts. Please wait 15 minutes and try again.',
    },
  },
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128),
});

// Public: Employee Login
router.post(
  '/login',
  loginLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const result = await loginWithEmailPassword({
      email: req.body.email,
      password: req.body.password,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.cookie(SESSION_COOKIE_NAME, result.rawToken, getSessionCookieOptions());
    res.cookie(CSRF_COOKIE_NAME, result.csrfToken, getCsrfCookieOptions());

    res.status(200).json({
      success: true,
      data: {
        user: result.user,
        csrfToken: result.csrfToken,
        expiresAt: result.expiresAt,
      },
    });
  })
);

// Public (idempotent): Logout & revoke server-side session
router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    await revokeSessionByToken(rawToken, { ipAddress: req.ip });

    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });

    res.status(200).json({
      success: true,
      message: 'Signed out successfully.',
    });
  })
);

// Authenticated: Get current employee session profile & fresh CSRF token
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.cookie(CSRF_COOKIE_NAME, req.auth.csrfToken, getCsrfCookieOptions());
    res.status(200).json({
      success: true,
      data: {
        user: req.user,
        csrfToken: req.auth.csrfToken,
        expiresAt: req.auth.expiresAt,
      },
    });
  })
);

// Authenticated: Change own password
router.post(
  '/change-password',
  requireAuth,
  requireCsrf,
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    await changeOwnPassword({
      userId: req.user.id,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
      ipAddress: req.ip,
    });
    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  })
);

export default router;
