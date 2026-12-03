import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { RedisService } from '../../infrastructure/redis/redis.service.js';

export interface HealthStatus {
  status: 'ok';
  database: 'up';
  redis: 'up';
}

@Injectable()
export class HealthService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly redis: RedisService,
  ) {}

  async check(): Promise<HealthStatus> {
    const [database, redis] = await Promise.all([this.isDatabaseUp(), this.redis.isUp()]);
    if (!database) throw new ServiceUnavailableException('Database is unreachable');
    if (!redis) throw new ServiceUnavailableException('Redis is unreachable');
    return { status: 'ok', database: 'up', redis: 'up' };
  }

  private async isDatabaseUp(): Promise<boolean> {
    try {
      await this.db.execute<{ ok: number }>(sql`select 1 as ok`);
      return true;
    } catch {
      return false;
    }
  }
}
