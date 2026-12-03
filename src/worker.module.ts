import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module.js';
import { LoggingModule } from './config/logging.module.js';
import { MailModule } from './infrastructure/mail/mail.module.js';
import { QueuesModule } from './infrastructure/queues/queues.module.js';
import { EmailProcessor } from './modules/notifications/email.processor.js';

@Module({
  imports: [AppConfigModule, LoggingModule, QueuesModule, MailModule],
  providers: [EmailProcessor],
})
export class WorkerModule {}
