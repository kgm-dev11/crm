import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

// Singleton PrismaClient instance for long-running Node.js/Express runtime.
// In development, store on globalThis to prevent creating multiple pools during watch reloads.
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__pvHolidaysPrisma ??
  new PrismaClient({
    log: env.isDevelopment ? ['warn', 'error'] : ['error'],
  });

if (!env.isProduction) {
  globalForPrisma.__pvHolidaysPrisma = prisma;
}

/**
 * Verifies live database connectivity by running a lightweight query against Neon PostgreSQL.
 */
export async function checkDatabaseConnection() {
  if (!env.hasDatabaseUrl) {
    return {
      connected: false,
      configured: false,
      message: 'DATABASE_URL is not configured yet. Run `neon deploy` to pull Neon credentials.',
    };
  }

  const startedAt = Date.now();
  const rows = await prisma.$queryRaw`SELECT current_database() AS database, version() AS version, now() AS server_time`;
  const latencyMs = Date.now() - startedAt;
  const meta = rows?.[0] ?? {};

  return {
    connected: true,
    configured: true,
    latencyMs,
    database: meta.database ?? null,
    serverTime: meta.server_time ?? null,
    postgresVersion: typeof meta.version === 'string' ? meta.version.split(' ').slice(0, 2).join(' ') : null,
  };
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
}
