import { drizzle } from 'drizzle-orm/node-postgres';
import { validateEnv } from '../../config/env.schema.js';
import { seedReferenceData } from './seed-reference-data.js';

const env = validateEnv(process.env);
const db = drizzle(env.DATABASE_URL);

try {
  const inserted = await seedReferenceData(db);
  console.log(
    `Seed done: ${inserted.specialties} specialties and ${inserted.clinics} clinics inserted`,
  );
} finally {
  await db.$client.end();
}
