import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { clinics, specialties } from '../schema/index.js';
import { CLINICS } from './clinics.seed-data.js';
import { SPECIALTIES } from './specialties.seed-data.js';

// Existing rows are left alone, so later admin edits survive a re-run.
export async function seedReferenceData(db: NodePgDatabase) {
  const newSpecialties = await db
    .insert(specialties)
    .values(SPECIALTIES)
    .onConflictDoNothing({ target: specialties.slug })
    .returning({ id: specialties.id });

  const newClinics = await db
    .insert(clinics)
    .values(CLINICS)
    .onConflictDoNothing({ target: clinics.id })
    .returning({ id: clinics.id });

  return { specialties: newSpecialties.length, clinics: newClinics.length };
}
