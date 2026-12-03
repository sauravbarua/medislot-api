import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { MatchingService } from './matching.service.js';

@Module({
  controllers: [CatalogController],
  providers: [CatalogService, MatchingService],
  exports: [MatchingService],
})
export class SearchModule {}
