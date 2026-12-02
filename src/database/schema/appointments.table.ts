import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { appointmentStatus } from './appointment-status.enum.js';
import { doctorProfiles } from './doctor-profiles.table.js';
import { timestamps } from './timestamps.columns.js';
import { users } from './users.table.js';

export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    doctorProfileId: uuid('doctor_profile_id')
      .notNull()
      .references(() => doctorProfiles.id, { onDelete: 'restrict' }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    status: appointmentStatus('status').notNull().default('CONFIRMED'),
    patientNote: varchar('patient_note', { length: 500 }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    confirmationEmailSentAt: timestamp('confirmation_email_sent_at', {
      withTimezone: true,
    }),
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    // The double-booking guards.
    uniqueIndex('appointments_doctor_slot_active_uq')
      .on(t.doctorProfileId, t.startsAt)
      .where(sql`${t.status} <> 'CANCELLED'`),
    uniqueIndex('appointments_patient_slot_active_uq')
      .on(t.patientId, t.startsAt)
      .where(sql`${t.status} <> 'CANCELLED'`),
    // "My appointments" and doctor lists include cancelled rows, which the
    // partial indexes above leave out.
    index('appointments_patient_starts_idx').on(t.patientId, t.startsAt),
    index('appointments_doctor_starts_idx').on(t.doctorProfileId, t.startsAt),
    // Admin per-day series over a date range.
    index('appointments_starts_idx').on(t.startsAt),
    // Housekeeping: mark past appointments as completed.
    index('appointments_completion_sweep_idx')
      .on(t.endsAt)
      .where(sql`${t.status} = 'CONFIRMED'`),
    // Housekeeping: find missing reminders.
    index('appointments_reminder_sweep_idx')
      .on(t.startsAt)
      .where(sql`${t.status} = 'CONFIRMED' and ${t.reminderSentAt} is null`),
    // Housekeeping: find missing confirmation emails.
    index('appointments_confirmation_sweep_idx')
      .on(t.createdAt)
      .where(sql`${t.status} = 'CONFIRMED' and ${t.confirmationEmailSentAt} is null`),
    // date_bin does not depend on the session time zone; it also forbids seconds.
    check(
      'appointments_slot_grid_ck',
      sql`${t.startsAt} = date_bin('30 minutes', ${t.startsAt}, timestamptz '2000-01-01 00:00:00+00')`,
    ),
    check(
      'appointments_duration_ck',
      sql`${t.endsAt} = ${t.startsAt} + interval '30 minutes'`,
    ),
  ],
);
