import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import type { OnApplicationBootstrap } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUES } from '../../infrastructure/queues/queue-names.js';
import { HousekeepingService } from './housekeeping.service.js';

const EVERY_15_MINUTES = 15 * 60_000;

@Processor(QUEUES.housekeeping)
export class HousekeepingProcessor extends WorkerHost implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(QUEUES.housekeeping) private readonly queue: Queue,
    private readonly housekeeping: HousekeepingService,
  ) {
    super();
  }

  // Upsert: restarting the worker does not create a second schedule.
  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      'housekeeping',
      { every: EVERY_15_MINUTES },
      { name: 'sweep' },
    );
  }

  process(): Promise<void> {
    return this.housekeeping.sweep();
  }
}
