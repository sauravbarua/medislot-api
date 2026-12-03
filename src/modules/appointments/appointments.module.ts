import { Module } from '@nestjs/common';
import { QueuesModule } from '../../infrastructure/queues/queues.module.js';
import { AvailabilityModule } from '../availability/availability.module.js';
import { AppointmentNotifications } from '../notifications/appointment-notifications.service.js';
import { AppointmentsController } from './appointments.controller.js';
import { AppointmentsService } from './appointments.service.js';
import { BookingService } from './booking.service.js';

@Module({
  imports: [AvailabilityModule, QueuesModule],
  controllers: [AppointmentsController],
  providers: [BookingService, AppointmentsService, AppointmentNotifications],
  exports: [BookingService],
})
export class AppointmentsModule {}
