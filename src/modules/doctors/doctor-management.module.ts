import { Module } from '@nestjs/common';
import { QueuesModule } from '../../infrastructure/queues/queues.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { AdminDoctorsController } from './admin-doctors.controller.js';
import { DoctorManagementService } from './doctor-management.service.js';
import { DoctorProfileController } from './doctor-profile.controller.js';

@Module({
  imports: [AuthModule, UsersModule, QueuesModule],
  controllers: [AdminDoctorsController, DoctorProfileController],
  providers: [DoctorManagementService],
})
export class DoctorManagementModule {}
