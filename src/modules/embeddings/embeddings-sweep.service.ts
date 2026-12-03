import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { AppConfig } from '../../config/app.config.js';
import { EmbeddingsQueue } from '../../infrastructure/queues/embeddings.queue.js';

/** When the worker starts, fills in missing or stale embeddings. */
@Injectable()
export class EmbeddingsSweep implements OnApplicationBootstrap {
  constructor(
    private readonly queue: EmbeddingsQueue,
    private readonly config: AppConfig,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.semanticSearchEnabled) await this.queue.add();
  }
}
