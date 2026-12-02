import { randomUUID } from 'node:crypto';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  appointments,
  clinics,
  doctorProfiles,
  specialties,
  users,
} from '../../src/database/schema/index.js';

async function insertUser(
  db: NodePgDatabase,
  role: 'PATIENT' | 'DOCTOR',
  banned = false,
): Promise<string> {
  const [user] = await db
    .insert(users)
    .values({
      email: `${randomUUID()}@example.test`,
      role,
      firstName: 'Test',
      lastName: role,
      bannedAt: banned ? new Date() : null,
    })
    .returning({ id: users.id });
  return user.id;
}

export async function insertDoctor(
  db: NodePgDatabase,
  options: { active?: boolean; banned?: boolean } = {},
): Promise<string> {
  const [specialty] = await db.select({ id: specialties.id }).from(specialties).limit(1);
  const [clinic] = await db.select({ id: clinics.id }).from(clinics).limit(1);
  const [profile] = await db
    .insert(doctorProfiles)
    .values({
      userId: await insertUser(db, 'DOCTOR', options.banned),
      specialtyId: specialty.id,
      clinicId: clinic.id,
      isActive: options.active ?? true,
    })
    .returning({ id: doctorProfiles.id });
  return profile.id;
}

export async function insertAppointment(
  db: NodePgDatabase,
  doctorProfileId: string,
  startsAt: string,
  status: 'CONFIRMED' | 'CANCELLED',
): Promise<void> {
  const start = new Date(startsAt);
  await db.insert(appointments).values({
    patientId: await insertUser(db, 'PATIENT'),
    doctorProfileId,
    startsAt: start,
    endsAt: new Date(start.getTime() + 30 * 60_000),
    status,
  });
}
