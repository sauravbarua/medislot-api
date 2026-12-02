import { sql } from 'drizzle-orm';
import { check, date, index, pgTable, text, time, uuid } from 'drizzle-orm/pg-core';
import { doctorProfiles } from './doctor-profiles.table.js';

export const availabilityExceptions = pgTable(
  'availability_exceptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    doctorProfileId: uuid('doctor_profile_id')
      .notNull()
      .references(() => doctorProfiles.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    startTime: time('start_time'),
    endTime: time('end_time'),
    reason: text('reason').notNull(),
  },
  (t) => [
    // Slot generation reads one doctor's days off over a date range.
    index('availability_exceptions_doctor_date_idx').on(t.doctorProfileId, t.date),
    // Both null means the whole day.
    check(
      'availability_exceptions_window_ck',
      sql`(${t.startTime} is null and ${t.endTime} is null) or (${t.startTime} is not null and ${t.endTime} is not null and ${t.startTime} < ${t.endTime})`,
    ),
  ],
);
