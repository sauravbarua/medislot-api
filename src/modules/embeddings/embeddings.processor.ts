import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { AppConfig } from '../../config/app.config.js';
import type { EmbeddingJob } from '../../infrastructure/queues/embeddings.queue.js';
import { QUEUES } from '../../infrastructure/queues/queue-names.js';
import { EmbeddingsService } from './embeddings.service.js';

@Processor(QUEUES.embeddings)
export class EmbeddingsProcessor extends WorkerHost {
  private readonly logger = new Logger(EmbeddingsProcessor.name);

  constructor(
    private readonly embeddings: EmbeddingsService,
    private readonly config: AppConfig,
  ) {
    super();
  }

  async process(job: Job<EmbeddingJob>): Promise<void> {
    if (!this.config.semanticSearchEnabled) return;
    const { specialtyId } = job.data;
    if (specialtyId) await this.embeddings.sync(specialtyId);
    else await this.embeddings.syncAll();
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<EmbeddingJob> | undefined): void {
    this.logger.warn(`Embedding job ${job?.id} failed, attempt ${job?.attemptsMade}`);
  }
}
