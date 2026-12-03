import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUES } from './queue-names.js';

export interface EmbeddingJob {
  /** Absent: check every specialty. */
  specialtyId?: string;
}

@Injectable()
export class EmbeddingsQueue {
  constructor(@InjectQueue(QUEUES.embeddings) private readonly queue: Queue) {}

  async add(job: EmbeddingJob = {}): Promise<void> {
    await this.queue.add('embed', job);
  }
}
