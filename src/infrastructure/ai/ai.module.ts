import { Module } from '@nestjs/common';
import { EmbeddingClient } from './embedding-client.js';
import { GeminiEmbeddingClient } from './gemini-embedding.client.js';
import { GeminiIntentExtractor } from './gemini-intent.extractor.js';
import { IntentExtractor } from './intent-extractor.js';

@Module({
  providers: [
    { provide: EmbeddingClient, useClass: GeminiEmbeddingClient },
    { provide: IntentExtractor, useClass: GeminiIntentExtractor },
  ],
  exports: [EmbeddingClient, IntentExtractor],
})
export class AiModule {}
