import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUES } from './queue-names.js';

@Injectable()
export class AssetsQueue {
  constructor(@InjectQueue(QUEUES.assets) private readonly queue: Queue) {}

  async deleteImage(publicId: string): Promise<void> {
    await this.queue.add('delete-image', { publicId });
  }
}
