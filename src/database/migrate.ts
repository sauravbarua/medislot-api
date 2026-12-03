import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { envSchema } from '../config/env.schema.js';

// Runs in the production image, which does not contain drizzle-kit.
const db = drizzle(envSchema.shape.DATABASE_URL.parse(process.env.DATABASE_URL));

try {
  await migrate(db, { migrationsFolder: 'src/database/migrations' });
  console.log('Migrations applied');
} finally {
  await db.$client.end();
}
