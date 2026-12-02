import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { seedReferenceData } from '../../src/database/seeds/seed-reference-data.js';

// At least as many connections as the largest burst of parallel calls.
const POOL_SIZE = 25;

export async function startTestDatabase() {
  const container = await new PostgreSqlContainer('pgvector/pgvector:pg18').start();
  const url = container.getConnectionUri();
  const db = drizzle({ connection: { connectionString: url, max: POOL_SIZE } });
  await migrate(db, { migrationsFolder: 'src/database/migrations' });
  await seedReferenceData(db);

  return {
    url,
    db,
    stop: async () => {
      await db.$client.end();
      await container.stop();
    },
  };
}
