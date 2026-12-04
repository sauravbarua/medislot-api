import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  appointments,
  availabilityExceptions,
  availabilityRules,
  clinics,
  doctorProfiles,
  specialties,
  users,
} from '../../src/database/schema/index.js';

interface UserOptions {
  role?: 'PATIENT' | 'DOCTOR' | 'ADMIN';
  emailVerified?: boolean;
  banned?: boolean;
  email?: string;
  passwordHash?: string;
}

export async function insertUser(
  db: NodePgDatabase,
  {
    role = 'PATIENT',
    emailVerified = true,
    banned = false,
    email = `${randomUUID()}@example.test`,
    passwordHash,
  }: UserOptions = {},
): Promise<string> {
  const [user] = await db
    .insert(users)
    .values({
      email,
      passwordHash,
      role,
      firstName: 'Test',
      lastName: role,
      emailVerifiedAt: emailVerified ? new Date() : null,
      bannedAt: banned ? new Date() : null,
    })
    .returning({ id: users.id });
  return user.id;
}

export async function insertDoctor(
  db: NodePgDatabase,
  options: { active?: boolean; banned?: boolean; userId?: string } = {},
): Promise<string> {
  const [specialty] = await db.select({ id: specialties.id }).from(specialties).limit(1);
  const [clinic] = await db.select({ id: clinics.id }).from(clinics).limit(1);
  const [profile] = await db
    .insert(doctorProfiles)
    .values({
      userId:
        options.userId ??
        (await insertUser(db, { role: 'DOCTOR', banned: options.banned })),
      specialtyId: specialty.id,
      clinicId: clinic.id,
      isActive: options.active ?? true,
    })
    .returning({ id: doctorProfiles.id });
  return profile.id;
}

export async function insertRules(
  db: NodePgDatabase,
  doctorProfileId: string,
  rules: { weekday: number; startTime: string; endTime: string }[],
): Promise<void> {
  await db
    .insert(availabilityRules)
    .values(rules.map((rule) => ({ ...rule, doctorProfileId })));
}

export async function insertException(
  db: NodePgDatabase,
  doctorProfileId: string,
  date: string,
): Promise<void> {
  await db
    .insert(availabilityExceptions)
    .values({ doctorProfileId, date, reason: 'Congé' });
}

export async function insertAppointment(
  db: NodePgDatabase,
  doctorProfileId: string,
  startsAt: string,
  status: 'CONFIRMED' | 'CANCELLED',
  patientId?: string,
): Promise<string> {
  const start = new Date(startsAt);
  const [appointment] = await db
    .insert(appointments)
    .values({
      patientId: patientId ?? (await insertUser(db)),
      doctorProfileId,
      startsAt: start,
      endsAt: new Date(start.getTime() + 30 * 60_000),
      status,
    })
    .returning({ id: appointments.id });
  return appointment.id;
}

/** A separate clinic, so other tests keep an active one. */
export async function moveToClosedClinic(
  db: NodePgDatabase,
  doctorProfileId: string,
): Promise<void> {
  const [clinic] = await db
    .insert(clinics)
    .values({
      name: 'Cabinet fermé',
      address: '1 rue du Test',
      postalCode: '75001',
      city: 'Paris',
      phone: '01 99 00 00 00',
      isActive: false,
    })
    .returning({ id: clinics.id });
  await db
    .update(doctorProfiles)
    .set({ clinicId: clinic.id })
    .where(eq(doctorProfiles.id, doctorProfileId));
}
