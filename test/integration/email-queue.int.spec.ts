import { Test, type TestingModule } from '@nestjs/testing';
import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MailService } from '../../src/infrastructure/mail/mail.service.js';
import type { EmailJob } from '../../src/infrastructure/queues/email-job.js';
import { EmailQueue } from '../../src/infrastructure/queues/email.queue.js';
import { setTestEnv } from '../helpers/test-env.js';

const job: EmailJob = {
  template: 'verification-code',
  to: 'patient@example.test',
  firstName: 'Alice',
  code: '123456',
};

describe('email queue and worker', () => {
  const send = vi.fn();
  let redis: StartedRedisContainer;
  let worker: TestingModule;

  beforeAll(async () => {
    redis = await new RedisContainer('redis:8-alpine').start();
    setTestEnv({ REDIS_URL: redis.getConnectionUrl() });
    const { WorkerModule } = await import('../../src/worker.module.js');
    worker = await Test.createTestingModule({ imports: [WorkerModule] })
      .overrideProvider(MailService)
      .useValue({ send })
      .compile();
    await worker.init();
  });
  afterAll(async () => {
    await worker?.close();
    await redis?.stop();
  });

  it('delivers a queued email, retrying after a failure', async () => {
    send.mockRejectedValueOnce(new Error('SMTP down')).mockResolvedValue(undefined);

    await worker.get(EmailQueue).add(job);

    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2), { timeout: 20_000 });
    expect(send).toHaveBeenLastCalledWith(job);
  });
});
