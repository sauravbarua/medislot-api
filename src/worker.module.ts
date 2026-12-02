import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module.js';
import { LoggingModule } from './config/logging.module.js';

@Module({
  imports: [AppConfigModule, LoggingModule],
})
export class WorkerModule {}
