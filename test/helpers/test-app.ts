import { getDrizzleToken } from '@nestjs/drizzle';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { configureApp } from '../../src/configure-app.js';
import { startTestDatabase } from './test-database.js';

export async function startTestApp() {
  const database = await startTestDatabase();

  Object.assign(process.env, {
    NODE_ENV: 'test',
    PORT: '4000',
    WEB_ORIGIN: 'http://localhost:3000',
    SWAGGER_ENABLED: 'false',
    DATABASE_URL: database.url,
    APP_TIMEZONE: 'Europe/Paris',
    BOOKING_HORIZON_DAYS: '60',
    MAX_ACTIVE_APPOINTMENTS_PER_PATIENT: '3',
    CANCELLATION_CUTOFF_HOURS: '2',
    JWT_ACCESS_SECRET: 'test-only-secret-test-only-secret',
    ACCESS_TOKEN_TTL_MINUTES: '15',
    REFRESH_TOKEN_TTL_DAYS: '7',
    BCRYPT_COST: '4',
    ADMIN_EMAIL: 'admin@example.test',
    ADMIN_PASSWORD: 'test-only-password',
    DEMO_PASSWORD: '',
  });
  // Imported late: the config is validated when the module file is loaded.
  const { AppModule } = await import('../../src/app.module.js');

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();

  return {
    app,
    db: app.get<NodePgDatabase>(getDrizzleToken()),
    stop: async () => {
      await app.close();
      await database.stop();
    },
  };
}
