import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AppConfigModule } from './config/app-config.module.js';
import { AppConfig } from './config/app.config.js';
import { LoggingModule } from './config/logging.module.js';
import { MailModule } from './infrastructure/mail/mail.module.js';
import { QueuesModule } from './infrastructure/queues/queues.module.js';
import { StorageModule } from './infrastructure/storage/storage.module.js';
import { AssetsProcessor } from './modules/assets/assets.processor.js';
import { EmbeddingsSweep } from './modules/embeddings/embeddings-sweep.service.js';
import { EmbeddingsModule } from './modules/embeddings/embeddings.module.js';
import { EmbeddingsProcessor } from './modules/embeddings/embeddings.processor.js';
import { AppointmentMailer } from './modules/notifications/appointment-mailer.service.js';
import { AppointmentNotifications } from './modules/notifications/appointment-notifications.service.js';
import { EmailProcessor } from './modules/notifications/email.processor.js';
import { HousekeepingProcessor } from './modules/notifications/housekeeping.processor.js';
import { HousekeepingService } from './modules/notifications/housekeeping.service.js';
import { ReminderProcessor } from './modules/notifications/reminder.processor.js';

@Module({
  imports: [
    AppConfigModule,
    LoggingModule,
    DrizzleModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({ drizzle, connection: config.databaseUrl }),
    }),
    QueuesModule,
    MailModule,
    StorageModule,
    EmbeddingsModule,
  ],
  providers: [
    AppointmentMailer,
    AppointmentNotifications,
    HousekeepingService,
    EmailProcessor,
    ReminderProcessor,
    HousekeepingProcessor,
    AssetsProcessor,
    EmbeddingsProcessor,
    EmbeddingsSweep,
  ],
})
export class WorkerModule {}
