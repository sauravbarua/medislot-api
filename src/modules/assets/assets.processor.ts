import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES } from '../../infrastructure/queues/queue-names.js';
import { ImageStorage } from '../../infrastructure/storage/image-storage.service.js';

@Processor(QUEUES.assets)
export class AssetsProcessor extends WorkerHost {
  constructor(private readonly storage: ImageStorage) {
    super();
  }

  process(job: Job<{ publicId: string }>): Promise<void> {
    return this.storage.destroy(job.data.publicId);
  }
}
