import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import { doctorProfiles } from '../../database/schema/index.js';
import { DailySeriesService } from './daily-series.service.js';

type DoctorKpis = {
  today: number;
  upcoming: number;
  completedLast30Days: number;
  cancelledLast30Days: number;
};

@Injectable()
export class DoctorDashboardService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly series: DailySeriesService,
    private readonly config: AppConfig,
  ) {}

  async get(userId: string) {
    const [profile] = await this.db
      .select({ id: doctorProfiles.id })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.userId, userId));
    if (!profile) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Doctor not found');
    }

    const zone = this.config.timeZone;
    const { rows } = await this.db.execute<DoctorKpis>(sql`
      select
        count(*) filter (
          where status <> 'CANCELLED'
            and (starts_at at time zone ${zone})::date
              = (now() at time zone ${zone})::date
        )::int as "today",
        count(*) filter (
          where status = 'CONFIRMED' and starts_at > now()
        )::int as "upcoming",
        count(*) filter (
          where status = 'COMPLETED'
            and starts_at between now() - interval '30 days' and now()
        )::int as "completedLast30Days",
        count(*) filter (
          where status = 'CANCELLED'
            and cancelled_at >= now() - interval '30 days'
        )::int as "cancelledLast30Days"
      from appointments
      where doctor_profile_id = ${profile.id}
    `);
    return {
      kpis: rows[0],
      appointmentsPerDay: await this.series.appointments(14, 14, profile.id),
    };
  }
}
