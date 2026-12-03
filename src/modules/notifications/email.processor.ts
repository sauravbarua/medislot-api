import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { MailService } from '../../infrastructure/mail/mail.service.js';
import type {
  AppointmentEmailJob,
  EmailJob,
} from '../../infrastructure/queues/email-job.js';
import { QUEUES } from '../../infrastructure/queues/queue-names.js';
import { AppointmentMailer } from './appointment-mailer.service.js';

type Data = EmailJob | AppointmentEmailJob;

@Processor(QUEUES.email)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly mail: MailService,
    private readonly appointmentMailer: AppointmentMailer,
  ) {
    super();
  }

  process(job: Job<Data>): Promise<void> {
    return 'appointmentId' in job.data
      ? this.appointmentMailer.send(job.data)
      : this.mail.send(job.data);
  }

  // Job data and error text are not logged: they can contain addresses and codes.
  @OnWorkerEvent('failed')
  onFailed(job: Job<Data> | undefined): void {
    this.logger.warn(
      `Email job ${job?.id} (${job?.name}) failed, attempt ${job?.attemptsMade}`,
    );
  }
}
