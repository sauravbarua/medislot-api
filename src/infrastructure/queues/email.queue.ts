import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { EmailJob } from './email-job.js';
import { QUEUES } from './queue-names.js';

@Injectable()
export class EmailQueue {
  constructor(@InjectQueue(QUEUES.email) private readonly queue: Queue) {}

  /** The same jobId is not queued twice while the first job still exists. */
  async add(job: EmailJob, jobId?: string): Promise<void> {
    // Completed jobs are removed: some carry one-time codes.
    await this.queue.add(job.template, job, { jobId, removeOnComplete: true });
  }
}
