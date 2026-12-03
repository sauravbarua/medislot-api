import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module.js';
import { SearchModule } from '../search/search.module.js';
import { DoctorSlotsController } from './doctor-slots.controller.js';
import { PublicDoctorsController } from './public-doctors.controller.js';
import { PublicDoctorsService } from './public-doctors.service.js';
import { SlotsService } from './slots.service.js';

@Module({
  imports: [AvailabilityModule, SearchModule],
  controllers: [DoctorSlotsController, PublicDoctorsController],
  providers: [SlotsService, PublicDoctorsService],
  exports: [PublicDoctorsService],
})
export class DoctorsModule {}
