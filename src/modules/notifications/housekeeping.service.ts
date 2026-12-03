import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppConfig } from '../../config/app.config.js';
import { appointments } from '../../database/schema/index.js';
import { ReminderQueue } from '../../infrastructure/queues/reminder.queue.js';
import { AppointmentNotifications } from './appointment-notifications.service.js';

@Injectable()
export class HousekeepingService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly config: AppConfig,
    private readonly notifications: AppointmentNotifications,
    private readonly reminders: ReminderQueue,
  ) {}

  async sweep(): Promise<void> {
    await this.completePast();
    await this.requeueConfirmations();
    await this.requeueReminders();
  }

  private async completePast(): Promise<void> {
    await this.db
      .update(appointments)
      .set({ status: 'COMPLETED' })
      .where(
        and(eq(appointments.status, 'CONFIRMED'), lt(appointments.endsAt, sql`now()`)),
      );
  }

  private async requeueConfirmations(): Promise<void> {
    const missing = await this.db
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          this.upcoming(),
          isNull(appointments.confirmationEmailSentAt),
          // Leaves time for the job queued at booking.
          lt(appointments.createdAt, sql`now() - interval '5 minutes'`),
        ),
      );
    for (const { id } of missing) await this.notifications.sendConfirmation(id);
  }

  private async requeueReminders(): Promise<void> {
    const hours = this.config.reminderHoursBefore;
    const missing = await this.db
      .select({ id: appointments.id, startsAt: appointments.startsAt })
      .from(appointments)
      .where(
        and(
          this.upcoming(),
          isNull(appointments.reminderSentAt),
          // Only appointments booked early enough to deserve a reminder.
          sql`${appointments.createdAt} <= ${appointments.startsAt} - make_interval(hours => ${hours}::int)`,
        ),
      );
    for (const { id, startsAt } of missing) {
      const delay = this.notifications.reminderDelay(startsAt);
      await this.reminders.add(id, Math.max(0, delay));
    }
  }

  private upcoming() {
    return and(
      eq(appointments.status, 'CONFIRMED'),
      gt(appointments.startsAt, sql`now()`),
    );
  }
}
