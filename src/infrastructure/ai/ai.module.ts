import { Module } from '@nestjs/common';
import { EmbeddingClient } from './embedding-client.js';
import { GeminiEmbeddingClient } from './gemini-embedding.client.js';

@Module({
  providers: [{ provide: EmbeddingClient, useClass: GeminiEmbeddingClient }],
  exports: [EmbeddingClient],
})
export class AiModule {}
