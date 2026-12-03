import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator.js';
import { CatalogService } from './catalog.service.js';
import { SpecialtySearchQueryDto } from './dto/specialty-search-query.dto.js';
import { MatchingService } from './matching.service.js';

@ApiTags('catalogue')
@Public()
@Controller()
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly matching: MatchingService,
  ) {}

  @Get('specialties')
  specialties() {
    return this.catalog.specialties();
  }

  // Stricter: each new query can call a paid API.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('specialties/search')
  searchSpecialties(@Query() query: SpecialtySearchQueryDto) {
    return this.matching.specialties(query.q);
  }

  @Get('clinics')
  clinics() {
    return this.catalog.clinics();
  }

  @Get('cities')
  cities() {
    return this.catalog.cities();
  }
}
