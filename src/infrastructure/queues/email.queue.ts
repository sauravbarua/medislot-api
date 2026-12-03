import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { AppointmentEmailJob, EmailJob } from './email-job.js';
import { QUEUES } from './queue-names.js';

@Injectable()
export class EmailQueue {
  constructor(@InjectQueue(QUEUES.email) private readonly queue: Queue) {}

  /** The same jobId is not queued twice while the first job still exists. */
  async add(job: EmailJob | AppointmentEmailJob, jobId?: string): Promise<void> {
    await this.queue.add(job.template, job, {
      jobId,
      // Completed jobs are removed: some carry one-time codes.
      removeOnComplete: true,
      // A failed job with a fixed id would block the sweep from queueing it again.
      ...(jobId ? { removeOnFail: true } : {}),
    });
  }
}
