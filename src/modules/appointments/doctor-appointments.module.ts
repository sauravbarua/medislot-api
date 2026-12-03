import { Module } from '@nestjs/common';
import { DoctorAppointmentsController } from './doctor-appointments.controller.js';
import { DoctorAppointmentsService } from './doctor-appointments.service.js';

@Module({
  controllers: [DoctorAppointmentsController],
  providers: [DoctorAppointmentsService],
})
export class DoctorAppointmentsModule {}
