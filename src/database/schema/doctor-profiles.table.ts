import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { clinics } from './clinics.table.js';
import { specialties } from './specialties.table.js';
import { timestamps } from './timestamps.columns.js';
import { users } from './users.table.js';

export const doctorProfiles = pgTable(
  'doctor_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'restrict' }),
    specialtyId: uuid('specialty_id')
      .notNull()
      .references(() => specialties.id, { onDelete: 'restrict' }),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    bio: text('bio'),
    yearsOfExperience: integer('years_of_experience').notNull().default(0),
    languages: text('languages')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    // Doctor search filters by specialty; also covers the foreign key.
    index('doctor_profiles_specialty_id_idx').on(t.specialtyId),
    // Search by city joins through the clinic.
    index('doctor_profiles_clinic_id_idx').on(t.clinicId),
    check('doctor_profiles_experience_ck', sql`${t.yearsOfExperience} >= 0`),
  ],
);
