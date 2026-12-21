import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectDatabase } from './config/database.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    `[PV Holidays CRM API] running in ${env.NODE_ENV} mode at http://localhost:${env.PORT}`
  );
  console.log(
    `[PV Holidays CRM API] DATABASE_URL configured: ${env.hasDatabaseUrl ? 'yes' : 'no'}`
  );
});

async function shutdown(signal) {
  console.log(`\n[PV Holidays CRM API] Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
