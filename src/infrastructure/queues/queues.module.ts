import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AppConfig } from '../../config/app.config.js';
import { redisConnectionOptions } from '../redis/redis-connection-options.js';
import { AssetsQueue } from './assets.queue.js';
import { EmailQueue } from './email.queue.js';
import { EmbeddingsQueue } from './embeddings.queue.js';
import { QUEUES } from './queue-names.js';
import { ReminderQueue } from './reminder.queue.js';

const DAY_SECONDS = 86_400;

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        connection: redisConnectionOptions(config.redisUrl),
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 5000 },
          removeOnComplete: { age: DAY_SECONDS, count: 1000 },
          removeOnFail: { age: DAY_SECONDS },
        },
      }),
    }),
    BullModule.registerQueue(...Object.values(QUEUES).map((name) => ({ name }))),
  ],
  providers: [AssetsQueue, EmailQueue, EmbeddingsQueue, ReminderQueue],
  exports: [BullModule, AssetsQueue, EmailQueue, EmbeddingsQueue, ReminderQueue],
})
export class QueuesModule {}
