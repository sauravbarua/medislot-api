import { sql } from 'drizzle-orm';
import { check, index, pgTable, smallint, time, uuid } from 'drizzle-orm/pg-core';
import { doctorProfiles } from './doctor-profiles.table.js';

export const availabilityRules = pgTable(
  'availability_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    doctorProfileId: uuid('doctor_profile_id')
      .notNull()
      .references(() => doctorProfiles.id, { onDelete: 'cascade' }),
    weekday: smallint('weekday').notNull(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
  },
  (t) => [
    // Slot generation and overlap validation read one doctor's rules by weekday.
    index('availability_rules_doctor_weekday_idx').on(t.doctorProfileId, t.weekday),
    check('availability_rules_weekday_ck', sql`${t.weekday} between 1 and 7`),
    check(
      'availability_rules_window_ck',
      sql`${t.startTime} < ${t.endTime} and ${t.startTime} >= '06:00' and ${t.endTime} <= '22:00'`,
    ),
    check(
      'availability_rules_grid_ck',
      sql`extract(minute from ${t.startTime}) in (0, 30) and extract(second from ${t.startTime}) = 0 and extract(minute from ${t.endTime}) in (0, 30) and extract(second from ${t.endTime}) = 0`,
    ),
  ],
);
