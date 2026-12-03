import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppConfig } from '../../config/app.config.js';

type DailyCount = { date: string; count: number };

@Injectable()
export class DailySeriesService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly config: AppConfig,
  ) {}

  /** Non-cancelled appointments per local day, including days with none. */
  async appointments(
    daysBefore: number,
    daysAfter: number,
    doctorProfileId?: string,
  ): Promise<DailyCount[]> {
    const zone = this.config.timeZone;
    const today = sql`(now() at time zone ${zone})::date`;
    const ownOnly = doctorProfileId
      ? sql`and a.doctor_profile_id = ${doctorProfileId}`
      : sql``;
    const { rows } = await this.db.execute<DailyCount>(sql`
      select to_char(d.day, 'YYYY-MM-DD') as date, count(a.id)::int as count
      from generate_series(
        (${today} - ${daysBefore}::int)::timestamp,
        (${today} + ${daysAfter}::int)::timestamp,
        interval '1 day'
      ) as d(day)
      left join appointments a
        on a.starts_at >= (d.day at time zone ${zone})
        and a.starts_at < ((d.day + interval '1 day') at time zone ${zone})
        and a.status <> 'CANCELLED'
        ${ownOnly}
      group by d.day
      order by d.day
    `);
    return rows;
  }
}
