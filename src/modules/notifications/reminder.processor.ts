import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { QUEUES } from '../../infrastructure/queues/queue-names.js';
import { AppointmentMailer } from './appointment-mailer.service.js';

@Processor(QUEUES.reminders)
export class ReminderProcessor extends WorkerHost {
  private readonly logger = new Logger(ReminderProcessor.name);

  constructor(private readonly mailer: AppointmentMailer) {
    super();
  }

  process(job: Job<{ appointmentId: string }>): Promise<void> {
    return this.mailer.send({
      template: 'appointment-reminder',
      appointmentId: job.data.appointmentId,
    });
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined): void {
    this.logger.warn(`Reminder job ${job?.id} failed, attempt ${job?.attemptsMade}`);
  }
}
