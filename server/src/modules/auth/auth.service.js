import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { getPermissionsForRoles, resolveCanonicalRole } from './permissions.js';

export const SESSION_COOKIE_NAME = 'pv_crm_session';
export const CSRF_COOKIE_NAME = 'pv_csrf';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const BCRYPT_ROUNDS = 12;

export function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

export function verifyPassword(plainPassword, passwordHash) {
  if (!passwordHash) return Promise.resolve(false);
  return bcrypt.compare(plainPassword, passwordHash);
}

function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  };
}

export function getCsrfCookieOptions() {
  return {
    httpOnly: false, // Intentionally readable by SPA to echo in X-CSRF-Token header
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  };
}

function serializeAuthUser(user) {
  const roleNames = (user.roleAssignments || []).map((ra) => ra.role?.name).filter(Boolean);
  const canonicalRoles = Array.from(
    new Set(roleNames.map((n) => resolveCanonicalRole(n)).filter(Boolean))
  );

  // Merge DB-assigned RolePermissions with canonical role matrix
  const permSet = new Set(getPermissionsForRoles(roleNames));
  for (const ra of user.roleAssignments || []) {
    for (const rp of ra.role?.permissions || []) {
      if (rp.permission?.code) permSet.add(rp.permission.code);
    }
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone || '',
    department: user.department || '',
    jobTitle: user.jobTitle || '',
    isActive: user.isActive,
    roles: roleNames,
    canonicalRoles,
    primaryRole: canonicalRoles[0] || 'SALES',
    permissions: Array.from(permSet).sort(),
  };
}

const USER_AUTH_INCLUDE = {
  roleAssignments: {
    include: {
      role: {
        include: {
          permissions: { include: { permission: true } },
        },
      },
    },
  },
};

export async function loginWithEmailPassword({ email, password, ipAddress = null, userAgent = null }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: USER_AUTH_INCLUDE,
  });

  // Generic error message to avoid user enumeration
  const genericError = () => new ApiError(401, 'Invalid email or password.');

  if (!user || !user.passwordHash) {
    await prisma.auditLog.create({
      data: {
        entityType: 'Auth',
        entityId: normalizedEmail || 'unknown',
        action: 'AUTH_LOGIN_FAILED',
        changes: { reason: 'invalid_credentials' },
        ipAddress,
      },
    });
    throw genericError();
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        entityType: 'Auth',
        entityId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        changes: { reason: 'invalid_credentials' },
        ipAddress,
      },
    });
    throw genericError();
  }

  if (!user.isActive) {
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        entityType: 'Auth',
        entityId: user.id,
        action: 'AUTH_LOGIN_BLOCKED_INACTIVE',
        ipAddress,
      },
    });
    throw new ApiError(403, 'This employee account has been deactivated. Contact an administrator.');
  }

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const csrfToken = crypto.randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.userSession.create({
    data: {
      userId: user.id,
      tokenHash,
      csrfToken,
      expiresAt,
      ipAddress,
      userAgent: userAgent ? String(userAgent).slice(0, 300) : null,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      entityType: 'Auth',
      entityId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      ipAddress,
    },
  });

  return {
    rawToken,
    csrfToken,
    expiresAt,
    user: serializeAuthUser(user),
  };
}

export async function getSessionByToken(rawToken) {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);

  const session = await prisma.userSession.findUnique({
    where: { tokenHash },
    include: {
      user: { include: USER_AUTH_INCLUDE },
    },
  });

  if (!session || session.revokedAt) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (!session.user || !session.user.isActive) return null;

  return {
    id: session.id,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt,
    user: serializeAuthUser(session.user),
  };
}

export async function revokeSessionByToken(rawToken, { ipAddress = null } = {}) {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  const existing = await prisma.userSession.findUnique({ where: { tokenHash } });
  if (!existing || existing.revokedAt) return;

  await prisma.userSession.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      actorId: existing.userId,
      entityType: 'Auth',
      entityId: existing.userId,
      action: 'AUTH_LOGOUT',
      ipAddress,
    },
  });
}

export async function revokeAllUserSessions(userId) {
  await prisma.userSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function changeOwnPassword({ userId, currentPassword, newPassword, ipAddress = null }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new ApiError(404, 'Employee not found.');

  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw new ApiError(400, 'Current password is incorrect.');

  const nextHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: nextHash },
  });

  await prisma.auditLog.create({
    data: {
      actorId: userId,
      entityType: 'User',
      entityId: userId,
      action: 'PASSWORD_CHANGED',
      ipAddress,
    },
  });
}
