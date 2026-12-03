import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, inArray } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import {
  appointments,
  clinics,
  doctorProfiles,
  specialties,
  users,
} from '../../database/schema/index.js';
import { AppointmentNotifications } from '../notifications/appointment-notifications.service.js';
import { BookingService } from './booking.service.js';

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly booking: BookingService,
    private readonly notifications: AppointmentNotifications,
    private readonly config: AppConfig,
  ) {}

  async book(patientId: string, doctorId: string, startsAt: Date, patientNote?: string) {
    const { appointment, created } = await this.booking.book(
      patientId,
      doctorId,
      startsAt,
      patientNote,
    );
    // book() has committed. A retry queues nothing.
    if (created) await this.notifications.booked(appointment);
    return { appointment: await this.get(patientId, appointment.id), created };
  }

  async cancel(patientId: string, appointmentId: string) {
    await this.booking.cancel(patientId, appointmentId);
    await this.notifications.cancelled(appointmentId);
    return this.get(patientId, appointmentId);
  }

  async list(patientId: string, page: number, pageSize: number) {
    const result = await this.booking.list(patientId, page, pageSize);
    const views = await this.views(
      patientId,
      result.items.map((item) => item.id),
    );
    const byId = new Map(views.map((view) => [view.id, view]));
    return { ...result, items: result.items.map((item) => byId.get(item.id)) };
  }

  async get(patientId: string, appointmentId: string) {
    const [view] = await this.views(patientId, [appointmentId]);
    if (!view) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Appointment not found');
    }
    return view;
  }

  // Columns are listed so a doctor's personal email or phone cannot leak.
  private async views(patientId: string, ids: string[]) {
    const rows = await this.db
      .select({
        id: appointments.id,
        startsAt: appointments.startsAt,
        endsAt: appointments.endsAt,
        status: appointments.status,
        patientNote: appointments.patientNote,
        cancelledAt: appointments.cancelledAt,
        createdAt: appointments.createdAt,
        doctor: {
          id: doctorProfiles.id,
          firstName: users.firstName,
          lastName: users.lastName,
        },
        specialty: { name: specialties.name, slug: specialties.slug },
        clinic: {
          name: clinics.name,
          address: clinics.address,
          postalCode: clinics.postalCode,
          city: clinics.city,
          phone: clinics.phone,
        },
      })
      .from(appointments)
      .innerJoin(doctorProfiles, eq(doctorProfiles.id, appointments.doctorProfileId))
      .innerJoin(users, eq(users.id, doctorProfiles.userId))
      .innerJoin(specialties, eq(specialties.id, doctorProfiles.specialtyId))
      .innerJoin(clinics, eq(clinics.id, doctorProfiles.clinicId))
      .where(and(eq(appointments.patientId, patientId), inArray(appointments.id, ids)));

    const cutoff = this.config.cancellationCutoffHours * 3_600_000;
    return rows.map((row) => ({
      ...row,
      cancellableUntil: new Date(row.startsAt.getTime() - cutoff),
    }));
  }
}
