import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { hasPermission, requirePermission } from '../auth/auth.middleware.js';
import { hashPassword, revokeAllUserSessions } from '../auth/auth.service.js';
import { resolveCanonicalRole, ROLES } from '../auth/permissions.js';

const router = Router();

const idSchema = z.object({ id: z.string().uuid() });

const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).optional().default(''),
  department: z.string().trim().max(80).optional().default('Sales'),
  jobTitle: z.string().trim().max(80).optional().default('Travel Consultant'),
  role: z.enum(['OWNER', 'ADMIN', 'SALES', 'OPERATIONS', 'ACCOUNTS']).default('SALES'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const roleSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'SALES', 'OPERATIONS', 'ACCOUNTS']),
});

const statusSchema = z.object({
  isActive: z.boolean(),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

const USER_SAFE_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  department: true,
  jobTitle: true,
  isActive: true,
  createdAt: true,
  roleAssignments: {
    include: { role: { select: { id: true, name: true } } },
  },
};

function formatEmployee(u) {
  const roleNames = (u.roleAssignments || []).map((ra) => ra.role?.name).filter(Boolean);
  const canonicalRoles = Array.from(
    new Set(roleNames.map((n) => resolveCanonicalRole(n)).filter(Boolean))
  );
  return {
    id: u.id,
    name: u.fullName,
    email: u.email,
    phone: u.phone || '',
    department: u.department || '',
    role: u.jobTitle || canonicalRoles[0] || 'SALES',
    roleCode: canonicalRoles[0] || 'SALES',
    roles: roleNames,
    status: u.isActive ? 'Active' : 'Inactive',
    isActive: u.isActive,
    createdAt: u.createdAt,
  };
}

async function countActiveOwners(tx = prisma) {
  const owners = await tx.user.findMany({
    where: { isActive: true },
    include: { roleAssignments: { include: { role: true } } },
  });
  return owners.filter((u) =>
    u.roleAssignments.some((ra) => resolveCanonicalRole(ra.role?.name) === ROLES.OWNER)
  ).length;
}

async function getOrCreateCanonicalRole(tx, roleCode) {
  const descriptions = {
    OWNER: 'Complete CRM access, employees, permissions, financials and settings',
    ADMIN: 'Manage CRM modules, reports and non-owner employee access',
    SALES: 'Manage leads, customers, itineraries and customer-facing quotations',
    OPERATIONS: 'Manage bookings, hotels, vehicles, suppliers and checklists',
    ACCOUNTS: 'Manage invoices, payments, expenses and financial reports',
  };
  return tx.role.upsert({
    where: { name: roleCode },
    update: {},
    create: { name: roleCode, description: descriptions[roleCode] || roleCode },
  });
}

// List employees (active & inactive for managers; never exposes passwordHash or tokens)
router.get(
  '/',
  requirePermission('employee.view'),
  asyncHandler(async (req, res) => {
    const canManage = hasPermission(req.user, 'employee.manage');
    const users = await prisma.user.findMany({
      where: canManage ? {} : { isActive: true },
      select: USER_SAFE_SELECT,
      orderBy: { fullName: 'asc' },
    });

    res.status(200).json({
      success: true,
      data: users.map(formatEmployee),
    });
  })
);

// View security & business audit logs (OWNER / ADMIN only)
router.get(
  '/audit-logs',
  requirePermission('audit.view'),
  asyncHandler(async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        actor: { select: { id: true, fullName: true, email: true } },
      },
    });
    res.status(200).json({ success: true, data: logs });
  })
);

// Create employee (no public self-registration)
router.post(
  '/',
  requirePermission('employee.manage'),
  validate({ body: createEmployeeSchema }),
  asyncHandler(async (req, res) => {
    if (req.body.role === ROLES.OWNER && !hasPermission(req.user, 'employee.manage_owner')) {
      throw new ApiError(403, 'Only an OWNER can create another OWNER account.');
    }

    const email = req.body.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ApiError(409, 'An employee with this email already exists.');
    }

    const passwordHash = await hashPassword(req.body.password);

    const created = await prisma.$transaction(async (tx) => {
      const role = await getOrCreateCanonicalRole(tx, req.body.role);
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName: req.body.fullName,
          phone: req.body.phone || null,
          department: req.body.department || null,
          jobTitle: req.body.jobTitle || req.body.role,
          isActive: true,
          roleAssignments: { create: { roleId: role.id } },
        },
        select: USER_SAFE_SELECT,
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          entityType: 'User',
          entityId: user.id,
          action: 'EMPLOYEE_CREATED',
          changes: { email: user.email, role: req.body.role, fullName: user.fullName },
          ipAddress: req.ip,
        },
      });

      return user;
    });

    res.status(201).json({ success: true, data: formatEmployee(created) });
  })
);

// Activate or deactivate employee (immediately revokes active sessions on deactivation)
router.patch(
  '/:id/status',
  requirePermission('employee.manage'),
  validate({ params: idSchema, body: statusSchema }),
  asyncHandler(async (req, res) => {
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { roleAssignments: { include: { role: true } } },
    });
    if (!target) throw new ApiError(404, 'Employee not found.');

    const targetIsOwner = target.roleAssignments.some(
      (ra) => resolveCanonicalRole(ra.role?.name) === ROLES.OWNER
    );
    if (targetIsOwner && !hasPermission(req.user, 'employee.manage_owner')) {
      throw new ApiError(403, 'Only an OWNER can change the status of an OWNER account.');
    }

    if (!req.body.isActive && targetIsOwner) {
      const activeOwners = await countActiveOwners();
      if (activeOwners <= 1) {
        throw new ApiError(409, 'Cannot deactivate the last active OWNER account.');
      }
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { isActive: req.body.isActive },
      select: USER_SAFE_SELECT,
    });

    if (!req.body.isActive) {
      await revokeAllUserSessions(target.id);
    }

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        entityType: 'User',
        entityId: target.id,
        action: req.body.isActive ? 'EMPLOYEE_ACTIVATED' : 'EMPLOYEE_DEACTIVATED',
        changes: { email: target.email, isActive: req.body.isActive },
        ipAddress: req.ip,
      },
    });

    res.status(200).json({ success: true, data: formatEmployee(updated) });
  })
);

// Change employee role
router.patch(
  '/:id/role',
  requirePermission('employee.manage'),
  validate({ params: idSchema, body: roleSchema }),
  asyncHandler(async (req, res) => {
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { roleAssignments: { include: { role: true } } },
    });
    if (!target) throw new ApiError(404, 'Employee not found.');

    const targetIsOwner = target.roleAssignments.some(
      (ra) => resolveCanonicalRole(ra.role?.name) === ROLES.OWNER
    );
    if (
      (targetIsOwner || req.body.role === ROLES.OWNER) &&
      !hasPermission(req.user, 'employee.manage_owner')
    ) {
      throw new ApiError(403, 'Only an OWNER can assign or modify the OWNER role.');
    }

    if (targetIsOwner && req.body.role !== ROLES.OWNER) {
      const activeOwners = await countActiveOwners();
      if (activeOwners <= 1) {
        throw new ApiError(409, 'Cannot downgrade the last active OWNER account.');
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const role = await getOrCreateCanonicalRole(tx, req.body.role);
      await tx.userRoleAssignment.deleteMany({ where: { userId: target.id } });
      await tx.userRoleAssignment.create({
        data: { userId: target.id, roleId: role.id },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          entityType: 'User',
          entityId: target.id,
          action: 'EMPLOYEE_ROLE_CHANGED',
          changes: {
            email: target.email,
            previousRoles: target.roleAssignments.map((ra) => ra.role?.name),
            newRole: req.body.role,
          },
          ipAddress: req.ip,
        },
      });

      return tx.user.findUnique({ where: { id: target.id }, select: USER_SAFE_SELECT });
    });

    res.status(200).json({ success: true, data: formatEmployee(updated) });
  })
);

// Administrative password reset (invalidates all existing sessions for that employee)
router.post(
  '/:id/reset-password',
  requirePermission('employee.manage'),
  validate({ params: idSchema, body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { roleAssignments: { include: { role: true } } },
    });
    if (!target) throw new ApiError(404, 'Employee not found.');

    const targetIsOwner = target.roleAssignments.some(
      (ra) => resolveCanonicalRole(ra.role?.name) === ROLES.OWNER
    );
    if (targetIsOwner && !hasPermission(req.user, 'employee.manage_owner')) {
      throw new ApiError(403, 'Only an OWNER can reset another OWNER password.');
    }

    const nextHash = await hashPassword(req.body.newPassword);
    await prisma.user.update({
      where: { id: target.id },
      data: { passwordHash: nextHash },
    });

    await revokeAllUserSessions(target.id);

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        entityType: 'User',
        entityId: target.id,
        action: 'EMPLOYEE_PASSWORD_RESET',
        changes: { email: target.email },
        ipAddress: req.ip,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Employee password reset and active sessions revoked.',
    });
  })
);

export default router;
