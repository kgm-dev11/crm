import 'dotenv/config';
import { prisma } from '../src/config/database.js';
import { hashPassword } from '../src/modules/auth/auth.service.js';

const email = (process.argv[2] || process.env.OWNER_EMAIL || 'admin@pvholidays.in')
  .trim()
  .toLowerCase();
const password = process.argv[3] || process.env.OWNER_PASSWORD;

if (!password || password.length < 8) {
  console.error(
    'Usage: node server/scripts/bootstrap-owner.js <email> <password-min-8-chars>'
  );
  console.error(
    'Example: node server/scripts/bootstrap-owner.js admin@pvholidays.in "YourStrongPassword!"'
  );
  process.exit(1);
}

try {
  const passwordHash = await hashPassword(password);

  const ownerRole = await prisma.role.upsert({
    where: { name: 'OWNER' },
    update: {},
    create: {
      name: 'OWNER',
      description: 'Complete CRM access, employees, permissions, financials and settings',
    },
  });

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, isActive: true },
    create: {
      email,
      passwordHash,
      fullName: 'Gowtham S.',
      department: 'Management',
      jobTitle: 'Owner',
      isActive: true,
    },
  });

  await prisma.userRoleAssignment.deleteMany({ where: { userId: user.id } });
  await prisma.userRoleAssignment.create({
    data: { userId: user.id, roleId: ownerRole.id },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      entityType: 'User',
      entityId: user.id,
      action: 'OWNER_BOOTSTRAPPED',
      changes: { email: user.email, role: 'OWNER' },
    },
  });

  console.log(`OWNER account ready: ${user.email}`);
} finally {
  await prisma.$disconnect();
}
