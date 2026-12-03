import { Module } from '@nestjs/common';
import { AiModule } from '../../infrastructure/ai/ai.module.js';
import { RedisModule } from '../../infrastructure/redis/redis.module.js';
import { DoctorsModule } from '../doctors/doctors.module.js';
import { SearchModule } from '../search/search.module.js';
import { AssistantRateLimiter } from './assistant-rate-limiter.service.js';
import { AssistantController } from './assistant.controller.js';
import { AssistantService } from './assistant.service.js';
import { FallbackParser } from './fallback-parser.service.js';

@Module({
  imports: [AiModule, RedisModule, SearchModule, DoctorsModule],
  controllers: [AssistantController],
  providers: [AssistantService, AssistantRateLimiter, FallbackParser],
})
export class AssistantModule {}
