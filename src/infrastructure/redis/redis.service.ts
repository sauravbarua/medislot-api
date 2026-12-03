import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppConfig } from '../../config/app.config.js';
import { redisConnectionOptions } from './redis-connection-options.js';

@Injectable()
export class RedisService implements OnApplicationShutdown {
  private readonly client: Redis;

  constructor(config: AppConfig) {
    this.client = new Redis({
      ...redisConnectionOptions(config.redisUrl),
      // Fail quickly, so a health check never hangs.
      maxRetriesPerRequest: 1,
      commandTimeout: 2000,
    });
    // Failures surface on the commands; without a listener ioredis prints each one.
    this.client.on('error', () => undefined);
  }

  async isUp(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  onApplicationShutdown(): void {
    this.client.disconnect();
  }
}
