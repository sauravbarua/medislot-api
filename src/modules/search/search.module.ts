import { Module } from '@nestjs/common';
import { EmbeddingsModule } from '../embeddings/embeddings.module.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { MatchingService } from './matching.service.js';

@Module({
  imports: [EmbeddingsModule],
  controllers: [CatalogController],
  providers: [CatalogService, MatchingService],
  exports: [CatalogService, MatchingService],
})
export class SearchModule {}
