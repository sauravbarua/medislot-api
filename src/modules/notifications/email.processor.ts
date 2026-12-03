import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { MailService } from '../../infrastructure/mail/mail.service.js';
import type { EmailJob } from '../../infrastructure/queues/email-job.js';
import { QUEUES } from '../../infrastructure/queues/queue-names.js';

@Processor(QUEUES.email)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(private readonly mail: MailService) {
    super();
  }

  process(job: Job<EmailJob>): Promise<void> {
    return this.mail.send(job.data);
  }

  // Job data and error text are not logged: they can contain addresses and codes.
  @OnWorkerEvent('failed')
  onFailed(job: Job<EmailJob> | undefined): void {
    this.logger.warn(
      `Email job ${job?.id} (${job?.name}) failed, attempt ${job?.attemptsMade}`,
    );
  }
}
