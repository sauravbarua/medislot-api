import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module.js';
import { DoctorSlotsController } from './doctor-slots.controller.js';
import { SlotsService } from './slots.service.js';

@Module({
  imports: [AvailabilityModule],
  controllers: [DoctorSlotsController],
  providers: [SlotsService],
})
export class DoctorsModule {}
