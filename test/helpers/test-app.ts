import { getDrizzleToken } from '@nestjs/drizzle';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { RedisContainer } from '@testcontainers/redis';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { configureApp } from '../../src/configure-app.js';
import { ResponseContractInterceptor } from './response-contract.interceptor.js';
import { startTestDatabase } from './test-database.js';
import { setTestEnv } from './test-env.js';

export async function startTestApp() {
  const database = await startTestDatabase();
  const redis = await new RedisContainer('redis:8-alpine').start();

  setTestEnv({ DATABASE_URL: database.url, REDIS_URL: redis.getConnectionUrl() });
  // Imported late: the config is validated when the module file is loaded.
  const { AppModule } = await import('../../src/app.module.js');

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  app.useGlobalInterceptors(new ResponseContractInterceptor());
  await app.init();

  return {
    app,
    db: app.get<NodePgDatabase>(getDrizzleToken()),
    stop: async () => {
      await app.close();
      await redis.stop();
      await database.stop();
    },
  };
}
