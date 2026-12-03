import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUES } from './queue-names.js';

// BullMQ does not allow ":" in custom job ids.
const jobId = (appointmentId: string) => `reminder-${appointmentId}`;

@Injectable()
export class ReminderQueue {
  constructor(@InjectQueue(QUEUES.reminders) private readonly queue: Queue) {}

  async add(appointmentId: string, delay: number): Promise<void> {
    await this.queue.add(
      'appointment-reminder',
      { appointmentId },
      {
        jobId: jobId(appointmentId),
        delay,
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
  }

  async remove(appointmentId: string): Promise<void> {
    await this.queue.remove(jobId(appointmentId));
  }
}
