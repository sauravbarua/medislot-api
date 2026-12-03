import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, desc, eq, ne } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  appointments,
  appointmentStatus,
  clinics,
  doctorProfiles,
  specialties,
  userRole,
  users,
} from '../../database/schema/index.js';
import { DailySeriesService } from './daily-series.service.js';

@Injectable()
export class AdminStatsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly series: DailySeriesService,
  ) {}

  async get() {
    const roles = await this.db
      .select({ key: users.role, total: count() })
      .from(users)
      .groupBy(users.role);
    const statuses = await this.db
      .select({ key: appointments.status, total: count() })
      .from(appointments)
      .groupBy(appointments.status);

    return {
      usersByRole: this.zeroFilled(userRole.enumValues, roles),
      appointmentsByStatus: this.zeroFilled(appointmentStatus.enumValues, statuses),
      appointmentsPerDay: await this.series.appointments(29, 0),
      topSpecialties: await this.topSpecialties(),
      perClinic: await this.perClinic(),
    };
  }

  private topSpecialties() {
    return this.db
      .select({
        id: specialties.id,
        name: specialties.name,
        appointments: count(appointments.id),
      })
      .from(appointments)
      .innerJoin(doctorProfiles, eq(doctorProfiles.id, appointments.doctorProfileId))
      .innerJoin(specialties, eq(specialties.id, doctorProfiles.specialtyId))
      .where(ne(appointments.status, 'CANCELLED'))
      .groupBy(specialties.id)
      .orderBy(desc(count(appointments.id)), asc(specialties.name))
      .limit(5);
  }

  private perClinic() {
    return this.db
      .select({
        id: clinics.id,
        name: clinics.name,
        city: clinics.city,
        appointments: count(appointments.id),
      })
      .from(clinics)
      .leftJoin(doctorProfiles, eq(doctorProfiles.clinicId, clinics.id))
      .leftJoin(
        appointments,
        and(
          eq(appointments.doctorProfileId, doctorProfiles.id),
          ne(appointments.status, 'CANCELLED'),
        ),
      )
      .groupBy(clinics.id)
      .orderBy(desc(count(appointments.id)), asc(clinics.name));
  }

  private zeroFilled(keys: readonly string[], rows: { key: string; total: number }[]) {
    return Object.fromEntries(
      keys.map((key) => [key, rows.find((row) => row.key === key)?.total ?? 0]),
    );
  }
}
