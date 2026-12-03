import { Module } from '@nestjs/common';
import { AvailabilityExceptionsController } from './availability-exceptions.controller.js';
import { AvailabilityRulesController } from './availability-rules.controller.js';
import { AvailabilityService } from './availability.service.js';

@Module({
  controllers: [AvailabilityRulesController, AvailabilityExceptionsController],
  providers: [AvailabilityService],
  exports: [AvailabilityService],
})
export class AvailabilityModule {}
