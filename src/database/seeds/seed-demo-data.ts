import { asc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DateTime } from 'luxon';
import type { BookingService } from '../../modules/appointments/booking.service.js';
import type { PasswordService } from '../../modules/auth/password.service.js';
import type { AvailabilityService } from '../../modules/availability/availability.service.js';
import { daySlots } from '../../modules/availability/slot-grid.js';
import {
  appointments,
  clinics,
  doctorProfiles,
  specialties,
  users,
} from '../schema/index.js';
import { DEMO_DOCTORS, DEMO_PATIENTS } from './demo-people.seed-data.js';

interface DemoSeed {
  db: NodePgDatabase;
  passwords: PasswordService;
  password: string;
  availability: AvailabilityService;
  booking: BookingService;
  timeZone: string;
}

const WEEKDAYS = [1, 2, 3, 4, 5];
const HOURS = [
  ['09:00', '12:00'],
  ['14:00', '17:00'],
];

export async function seedDemoData(seed: DemoSeed): Promise<void> {
  const { db, availability, booking, timeZone } = seed;
  const passwordHash = await seed.passwords.hash(seed.password);

  const upsertUser = async (
    email: string,
    role: 'DOCTOR' | 'PATIENT',
    [firstName, lastName]: readonly [string, string],
  ): Promise<string> => {
    await db
      .insert(users)
      .values({
        email,
        passwordHash,
        role,
        firstName,
        lastName,
        emailVerifiedAt: new Date(),
      })
      .onConflictDoNothing({ target: users.email });
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email));
    return user.id;
  };

  const specialtyRows = await db
    .select({ id: specialties.id })
    .from(specialties)
    .orderBy(asc(specialties.slug));
  const clinicRows = await db
    .select({ id: clinics.id })
    .from(clinics)
    .orderBy(asc(clinics.id));

  const doctorIds: string[] = [];
  for (const [index, name] of DEMO_DOCTORS.entries()) {
    const number = String(index + 1).padStart(2, '0');
    const userId = await upsertUser(`demo.doctor${number}@example.com`, 'DOCTOR', name);
    await db
      .insert(doctorProfiles)
      .values({
        userId,
        specialtyId: specialtyRows[index % specialtyRows.length].id,
        clinicId: clinicRows[index % clinicRows.length].id,
      })
      .onConflictDoNothing({ target: doctorProfiles.userId });
    const [profile] = await db
      .select({ id: doctorProfiles.id })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.userId, userId));
    doctorIds.push(profile.id);

    if ((await availability.listRules(profile.id)).length > 0) continue;
    for (const weekday of WEEKDAYS) {
      for (const [startTime, endTime] of HOURS) {
        await availability.addRule(profile.id, { weekday, startTime, endTime });
      }
    }
  }

  // The first weekday at least three days ahead.
  let day = DateTime.now().setZone(timeZone).plus({ days: 3 });
  while (!WEEKDAYS.includes(day.weekday)) day = day.plus({ days: 1 });
  const date = day.toFormat('yyyy-MM-dd');

  for (const [index, name] of DEMO_PATIENTS.entries()) {
    const patientId = await upsertUser(
      `demo.patient${index + 1}@example.com`,
      'PATIENT',
      name,
    );
    if ((await booking.list(patientId, 1, 1)).total > 0) continue;

    const doctorId = doctorIds[index];
    const rules = await availability.listRules(doctorId);
    const { appointment } = await booking.book(
      patientId,
      doctorId,
      daySlots(rules, [], date, timeZone)[index],
    );
    // Marked as sent, so the sweep never emails demo addresses.
    await db
      .update(appointments)
      .set({ confirmationEmailSentAt: sql`now()`, reminderSentAt: sql`now()` })
      .where(eq(appointments.id, appointment.id));
  }
}
