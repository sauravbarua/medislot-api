import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module.js';
import { BookingService } from './booking.service.js';

@Module({
  imports: [AvailabilityModule],
  providers: [BookingService],
  exports: [BookingService],
})
export class AppointmentsModule {}
