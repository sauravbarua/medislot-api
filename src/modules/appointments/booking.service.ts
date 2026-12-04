import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, gt, ne, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DateTime } from 'luxon';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES, type ErrorCode } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import {
  appointments,
  clinics,
  doctorProfiles,
  users,
} from '../../database/schema/index.js';
import { violatedUniqueConstraint } from '../../database/unique-violation.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { isInBookingWindow } from '../availability/booking-window.js';
import { daySlots, SLOT_MINUTES } from '../availability/slot-grid.js';

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];
export type Appointment = typeof appointments.$inferSelect;

export interface BookingResult {
  appointment: Appointment;
  created: boolean;
}

@Injectable()
export class BookingService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly availability: AvailabilityService,
    private readonly config: AppConfig,
  ) {}

  async book(
    patientId: string,
    doctorProfileId: string,
    startsAt: Date,
    patientNote?: string,
  ): Promise<BookingResult> {
    try {
      return await this.db.transaction(async (tx) => {
        const now = await this.databaseNow(tx);

        // Lock order is always patient, then doctor.
        const patient = await this.lockPatient(tx, patientId);

        const [existing] = await tx
          .select()
          .from(appointments)
          .where(
            and(
              eq(appointments.patientId, patientId),
              eq(appointments.doctorProfileId, doctorProfileId),
              eq(appointments.startsAt, startsAt),
              ne(appointments.status, 'CANCELLED'),
            ),
          );

        await this.lockBookableDoctor(tx, doctorProfileId);
        this.assertCanBook(patient);
        if (existing) return { appointment: existing, created: false };

        await this.assertSlotOffered(tx, doctorProfileId, startsAt, now);
        await this.assertBelowCap(tx, patientId, now);

        const [appointment] = await tx
          .insert(appointments)
          .values({
            patientId,
            doctorProfileId,
            startsAt,
            endsAt: new Date(startsAt.getTime() + SLOT_MINUTES * 60_000),
            patientNote,
          })
          .returning();
        return { appointment, created: true };
      });
    } catch (error) {
      // The transaction is already rolled back here.
      switch (violatedUniqueConstraint(error)) {
        case 'appointments_doctor_slot_active_uq':
          throw this.conflict(ERROR_CODES.SLOT_TAKEN, 'This slot is already taken');
        case 'appointments_patient_slot_active_uq':
          throw this.conflict(
            ERROR_CODES.PATIENT_ALREADY_BOOKED_AT_THIS_TIME,
            'You already have an appointment at this time',
          );
        default:
          throw error;
      }
    }
  }

  async cancel(patientId: string, appointmentId: string): Promise<Appointment> {
    const own = and(
      eq(appointments.id, appointmentId),
      eq(appointments.patientId, patientId),
    );
    const [cancelled] = await this.db
      .update(appointments)
      .set({ status: 'CANCELLED', cancelledAt: sql`now()` })
      .where(
        and(
          own,
          eq(appointments.status, 'CONFIRMED'),
          sql`${appointments.startsAt} > now() + make_interval(hours => ${this.config.cancellationCutoffHours}::int)`,
        ),
      )
      .returning();
    if (cancelled) return cancelled;

    const [current] = await this.db
      .select({ status: appointments.status })
      .from(appointments)
      .where(own);
    if (!current) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Appointment not found');
    }
    if (current.status === 'CANCELLED') {
      throw this.conflict(ERROR_CODES.ALREADY_CANCELLED, 'Already cancelled');
    }
    throw this.conflict(
      ERROR_CODES.CANCELLATION_TOO_LATE,
      'It is too late to cancel this appointment',
    );
  }

  async list(patientId: string, page: number, pageSize: number) {
    const mine = eq(appointments.patientId, patientId);
    const [items, [{ total }]] = await Promise.all([
      this.db
        .select()
        .from(appointments)
        .where(mine)
        .orderBy(desc(appointments.startsAt), desc(appointments.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db.select({ total: count() }).from(appointments).where(mine),
    ]);
    return { items, page, pageSize, total };
  }

  private async databaseNow(tx: Transaction): Promise<Date> {
    const result = await tx.execute<{ ms: number }>(
      sql`select (extract(epoch from now()) * 1000)::float8 as ms`,
    );
    return new Date(Number(result.rows[0].ms));
  }

  private async lockPatient(tx: Transaction, patientId: string) {
    const [patient] = await tx
      .select({
        role: users.role,
        emailVerifiedAt: users.emailVerifiedAt,
        bannedAt: users.bannedAt,
      })
      .from(users)
      .where(eq(users.id, patientId))
      .for('update');
    if (!patient) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Patient not found');
    return patient;
  }

  private async lockBookableDoctor(tx: Transaction, doctorProfileId: string) {
    const [profile] = await tx
      .select({
        userId: doctorProfiles.userId,
        clinicId: doctorProfiles.clinicId,
        isActive: doctorProfiles.isActive,
      })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.id, doctorProfileId))
      .for('share');
    if (!profile) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Doctor not found');

    // Locked so the clinic cannot be deactivated before this booking commits.
    const [clinic] = await tx
      .select({ isActive: clinics.isActive })
      .from(clinics)
      .where(eq(clinics.id, profile.clinicId))
      .for('share');

    // Read separately so the doctor's user row is not locked.
    const [user] = await tx
      .select({ bannedAt: users.bannedAt })
      .from(users)
      .where(eq(users.id, profile.userId));
    if (!profile.isActive || user.bannedAt || !clinic.isActive) {
      throw this.conflict(ERROR_CODES.DOCTOR_INACTIVE, 'Doctor is not active');
    }
  }

  private assertCanBook(patient: {
    role: string;
    emailVerifiedAt: Date | null;
    bannedAt: Date | null;
  }): void {
    if (patient.bannedAt) {
      throw new AppError(401, ERROR_CODES.ACCOUNT_DISABLED, 'Account is disabled');
    }
    if (patient.role !== 'PATIENT') {
      throw new AppError(403, ERROR_CODES.FORBIDDEN, 'Only patients can book');
    }
    if (!patient.emailVerifiedAt) {
      throw new AppError(403, ERROR_CODES.EMAIL_NOT_VERIFIED, 'Email is not verified');
    }
  }

  private async assertSlotOffered(
    tx: Transaction,
    doctorProfileId: string,
    startsAt: Date,
    now: Date,
  ): Promise<void> {
    const { timeZone, bookingHorizonDays } = this.config;
    const unavailable = () =>
      this.conflict(ERROR_CODES.SLOT_NOT_AVAILABLE, 'This slot is not available');

    if (startsAt.getTime() <= now.getTime()) throw unavailable();
    if (!isInBookingWindow(startsAt, now, bookingHorizonDays, timeZone)) {
      throw new AppError(
        422,
        ERROR_CODES.OUTSIDE_BOOKING_HORIZON,
        'This date is too far ahead',
      );
    }

    const date = DateTime.fromJSDate(startsAt, { zone: timeZone }).toFormat('yyyy-MM-dd');
    // Sequential: both queries share the transaction's single connection.
    const rules = await this.availability.listRules(doctorProfileId, tx);
    const timeOff = await this.availability.listExceptions(
      doctorProfileId,
      date,
      date,
      tx,
    );
    const offered = daySlots(rules, timeOff, date, timeZone).some(
      (slot) => slot.getTime() === startsAt.getTime(),
    );
    if (!offered) throw unavailable();
  }

  private async assertBelowCap(
    tx: Transaction,
    patientId: string,
    now: Date,
  ): Promise<void> {
    const [{ active }] = await tx
      .select({ active: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.patientId, patientId),
          eq(appointments.status, 'CONFIRMED'),
          gt(appointments.startsAt, now),
        ),
      );
    if (active >= this.config.maxActiveAppointments) {
      throw this.conflict(
        ERROR_CODES.TOO_MANY_ACTIVE_APPOINTMENTS,
        'Too many upcoming appointments',
      );
    }
  }

  private conflict(code: ErrorCode, message: string): AppError {
    return new AppError(409, code, message);
  }
}
