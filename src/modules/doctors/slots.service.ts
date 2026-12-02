import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gte, lte, ne } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import { appointments, doctorProfiles, users } from '../../database/schema/index.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { isInBookingWindow } from '../availability/booking-window.js';
import { daySlots } from '../availability/slot-grid.js';
import { datesBetween } from '../availability/time-zone.js';

@Injectable()
export class SlotsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly availability: AvailabilityService,
    private readonly config: AppConfig,
  ) {}

  async getFreeSlots(
    doctorProfileId: string,
    from: string,
    to: string,
    now = new Date(),
  ): Promise<string[]> {
    await this.assertBookableDoctor(doctorProfileId);

    const [rules, timeOff] = await Promise.all([
      this.availability.listRules(doctorProfileId),
      this.availability.listExceptions(doctorProfileId, from, to),
    ]);
    const { timeZone, bookingHorizonDays } = this.config;
    const offered = datesBetween(from, to)
      .flatMap((date) => daySlots(rules, timeOff, date, timeZone))
      .filter((slot) => isInBookingWindow(slot, now, bookingHorizonDays, timeZone));

    const first = offered.at(0);
    const last = offered.at(-1);
    if (!first || !last) return [];

    const taken = await this.db
      .select({ startsAt: appointments.startsAt })
      .from(appointments)
      .where(
        and(
          eq(appointments.doctorProfileId, doctorProfileId),
          ne(appointments.status, 'CANCELLED'),
          gte(appointments.startsAt, first),
          lte(appointments.startsAt, last),
        ),
      );
    const takenTimes = new Set(taken.map((row) => row.startsAt.getTime()));

    return offered
      .filter((slot) => !takenTimes.has(slot.getTime()))
      .map((slot) => slot.toISOString());
  }

  private async assertBookableDoctor(doctorProfileId: string): Promise<void> {
    const [doctor] = await this.db
      .select({ isActive: doctorProfiles.isActive, bannedAt: users.bannedAt })
      .from(doctorProfiles)
      .innerJoin(users, eq(users.id, doctorProfiles.userId))
      .where(eq(doctorProfiles.id, doctorProfileId));

    if (!doctor) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Doctor not found');
    if (!doctor.isActive || doctor.bannedAt) {
      throw new AppError(409, ERROR_CODES.DOCTOR_INACTIVE, 'Doctor is not active');
    }
  }
}
