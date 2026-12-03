import { Module } from '@nestjs/common';
import { QueuesModule } from '../../infrastructure/queues/queues.module.js';
import { StorageModule } from '../../infrastructure/storage/storage.module.js';
import { AdminSpecialtiesController } from './admin-specialties.controller.js';
import { SpecialtiesService } from './specialties.service.js';

@Module({
  imports: [StorageModule, QueuesModule],
  controllers: [AdminSpecialtiesController],
  providers: [SpecialtiesService],
})
export class SpecialtiesModule {}
