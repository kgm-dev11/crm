import { checkDatabaseConnection, disconnectDatabase, prisma } from '../src/config/database.js';

try {
  const status = await checkDatabaseConnection();
  console.log('CONNECTION:', JSON.stringify(status));
  if (status.connected) {
    const tables = await prisma.$queryRaw`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
    `;
    console.log('PUBLIC_TABLES_COUNT:', tables.length);
    console.log('PUBLIC_TABLES:', JSON.stringify(tables.map((t) => t.tablename)));
  }
} catch (error) {
  console.error('DB_ERROR:', error.message);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
