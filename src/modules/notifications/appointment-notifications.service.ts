import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable, Logger } from '@nestjs/common';
import { AppConfig } from '../../config/app.config.js';
import { EmailQueue } from '../../infrastructure/queues/email.queue.js';
import { ReminderQueue } from '../../infrastructure/queues/reminder.queue.js';

const ENQUEUE_TIMEOUT_MS = 2000;

@Injectable()
export class AppointmentNotifications {
  private readonly logger = new Logger(AppointmentNotifications.name);

  constructor(
    private readonly emails: EmailQueue,
    private readonly reminders: ReminderQueue,
    private readonly config: AppConfig,
  ) {}

  booked(appointment: { id: string; startsAt: Date }): Promise<void> {
    return this.bestEffort(appointment.id, async () => {
      await this.sendConfirmation(appointment.id);
      const delay = this.reminderDelay(appointment.startsAt);
      // Booked too close to the appointment: no reminder.
      if (delay > 0) await this.reminders.add(appointment.id, delay);
    });
  }

  cancelled(appointmentId: string): Promise<void> {
    return this.bestEffort(appointmentId, async () => {
      await this.reminders.remove(appointmentId);
      await this.emails.add(
        { template: 'appointment-cancellation', appointmentId },
        `cancellation-${appointmentId}`,
      );
    });
  }

  sendConfirmation(appointmentId: string): Promise<void> {
    return this.emails.add(
      { template: 'appointment-confirmation', appointmentId },
      `confirmation-${appointmentId}`,
    );
  }

  /** Milliseconds until the reminder is due; negative when it is overdue. */
  reminderDelay(startsAt: Date): number {
    return startsAt.getTime() - this.config.reminderHoursBefore * 3_600_000 - Date.now();
  }

  // The database change is already committed, so a queue problem must not fail it.
  private async bestEffort(id: string, work: () => Promise<void>): Promise<void> {
    const timeout = sleep(ENQUEUE_TIMEOUT_MS, 'timeout' as const, { ref: false });
    try {
      if ((await Promise.race([work(), timeout])) === 'timeout') {
        this.logger.warn(`Queueing timed out for appointment ${id}`);
      }
    } catch {
      this.logger.warn(`Queueing failed for appointment ${id}`);
    }
  }
}
