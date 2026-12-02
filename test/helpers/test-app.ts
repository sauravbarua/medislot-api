import { getDrizzleToken } from '@nestjs/drizzle';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { configureApp } from '../../src/configure-app.js';
import { seedReferenceData } from '../../src/database/seeds/seed-reference-data.js';

export async function startTestApp() {
  const container = await new PostgreSqlContainer('pgvector/pgvector:pg18').start();
  const url = container.getConnectionUri();

  const setup = drizzle(url);
  await migrate(setup, { migrationsFolder: 'src/database/migrations' });
  await seedReferenceData(setup);
  await setup.$client.end();

  Object.assign(process.env, {
    NODE_ENV: 'test',
    PORT: '4000',
    WEB_ORIGIN: 'http://localhost:3000',
    SWAGGER_ENABLED: 'false',
    DATABASE_URL: url,
    APP_TIMEZONE: 'Europe/Paris',
    BOOKING_HORIZON_DAYS: '60',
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
      await container.stop();
    },
  };
}
