import { Module } from '@nestjs/common';
import { AiModule } from '../../infrastructure/ai/ai.module.js';
import { RedisModule } from '../../infrastructure/redis/redis.module.js';
import { EmbeddingsService } from './embeddings.service.js';
import { SemanticSpecialtySearch } from './semantic-specialty-search.service.js';

@Module({
  imports: [AiModule, RedisModule],
  providers: [EmbeddingsService, SemanticSpecialtySearch],
  exports: [EmbeddingsService, SemanticSpecialtySearch],
})
export class EmbeddingsModule {}
