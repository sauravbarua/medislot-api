import 'reflect-metadata';
import { ServiceUnavailableException } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RedisService } from '../../infrastructure/redis/redis.service.js';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

describe('HealthController', () => {
  const execute = vi.fn();
  const isUp = vi.fn();
  let controller: HealthController;

  beforeEach(async () => {
    execute.mockReset().mockResolvedValue({ rows: [{ ok: 1 }] });
    isUp.mockReset().mockResolvedValue(true);
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        { provide: getDrizzleToken(), useValue: { execute } },
        { provide: RedisService, useValue: { isUp } },
      ],
    }).compile();
    controller = moduleRef.get(HealthController);
  });

  it('gets its service injected from SWC decorator metadata', () => {
    expect(Reflect.getMetadata('design:paramtypes', HealthController)).toEqual([
      HealthService,
    ]);
  });

  it('reports ok when both dependencies answer', async () => {
    await expect(controller.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
      redis: 'up',
    });
  });

  it('answers 503 when the database fails', async () => {
    execute.mockRejectedValue(new Error('connection refused'));

    await expect(controller.check()).rejects.toThrow(ServiceUnavailableException);
  });

  it('answers 503 when Redis fails', async () => {
    isUp.mockResolvedValue(false);

    await expect(controller.check()).rejects.toThrow(ServiceUnavailableException);
  });
});
