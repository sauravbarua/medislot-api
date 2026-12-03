import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';

@Injectable()
export class AssistantRateLimiter {
  constructor(
    private readonly redis: RedisService,
    private readonly config: AppConfig,
  ) {}

  async consume(ip: string, now = new Date()): Promise<void> {
    const { perMinute, perDay, globalDailyCap } = this.config.assistant;
    const client = createHash('sha256').update(ip).digest('hex');
    const minute = now.toISOString().slice(0, 16);
    const day = now.toISOString().slice(0, 10);

    await this.hit(`assistant:minute:${client}:${minute}`, 60, perMinute);
    await this.hit(`assistant:day:${client}:${day}`, 86_400, perDay);
    await this.hit(`assistant:global:${day}`, 86_400, globalDailyCap);
  }

  private async hit(key: string, ttlSeconds: number, max: number): Promise<void> {
    const count = await this.redis.client.incr(key);
    if (count === 1) await this.redis.client.expire(key, ttlSeconds);
    if (count > max) {
      throw new AppError(429, ERROR_CODES.RATE_LIMITED, 'Too many requests');
    }
  }
}
