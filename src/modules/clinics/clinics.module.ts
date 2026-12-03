import { Module } from '@nestjs/common';
import { QueuesModule } from '../../infrastructure/queues/queues.module.js';
import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { AdminClinicsController } from './admin-clinics.controller.js';
import { ClinicsService } from './clinics.service.js';

@Module({
  imports: [StorageModule, QueuesModule],
  controllers: [AdminClinicsController],
  providers: [ClinicsService],
})
export class ClinicsModule {}
