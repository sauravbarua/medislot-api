import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { alias } from 'drizzle-orm/pg-core';
import { AppConfig } from '../../config/app.config.js';
import {
  appointments,
  clinics,
  doctorProfiles,
  users,
} from '../../database/schema/index.js';
import { MailService } from '../../infrastructure/mail/mail.service.js';
import type { AppointmentEmailJob } from '../../infrastructure/queues/email-job.js';

const doctorUsers = alias(users, 'doctor_users');

@Injectable()
export class AppointmentMailer {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly mail: MailService,
    private readonly config: AppConfig,
  ) {}

  async send({ appointmentId, template }: AppointmentEmailJob): Promise<void> {
    const [row] = await this.db
      .select({
        status: appointments.status,
        startsAt: appointments.startsAt,
        endsAt: appointments.endsAt,
        confirmedAt: appointments.confirmationEmailSentAt,
        remindedAt: appointments.reminderSentAt,
        to: users.email,
        firstName: users.firstName,
        doctorFirstName: doctorUsers.firstName,
        doctorLastName: doctorUsers.lastName,
        clinicName: clinics.name,
        address: clinics.address,
        postalCode: clinics.postalCode,
        city: clinics.city,
      })
      .from(appointments)
      .innerJoin(users, eq(users.id, appointments.patientId))
      .innerJoin(doctorProfiles, eq(doctorProfiles.id, appointments.doctorProfileId))
      .innerJoin(doctorUsers, eq(doctorUsers.id, doctorProfiles.userId))
      .innerJoin(clinics, eq(clinics.id, doctorProfiles.clinicId))
      .where(eq(appointments.id, appointmentId));
    if (!row) return;

    const cancellation = template === 'appointment-cancellation';
    if (row.status !== (cancellation ? 'CANCELLED' : 'CONFIRMED')) return;
    if (template === 'appointment-confirmation' && row.confirmedAt) return;
    if (
      template === 'appointment-reminder' &&
      (row.remindedAt || row.startsAt.getTime() <= Date.now())
    ) {
      return;
    }

    await this.mail.send({
      template,
      to: row.to,
      firstName: row.firstName,
      doctorName: `Dr ${row.doctorFirstName} ${row.doctorLastName}`,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      clinicName: row.clinicName,
      clinicAddress: `${row.address}, ${row.postalCode} ${row.city}`,
      url: `${this.config.webOrigin}/patient/appointments/${appointmentId}`,
    });

    if (cancellation) return;
    await this.db
      .update(appointments)
      .set(
        template === 'appointment-confirmation'
          ? { confirmationEmailSentAt: sql`now()` }
          : { reminderSentAt: sql`now()` },
      )
      .where(eq(appointments.id, appointmentId));
  }
}
