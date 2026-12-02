import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { WorkerModule } from './worker.module.js';

const app = await NestFactory.createApplicationContext(WorkerModule, {
  bufferLogs: true,
});
const logger = app.get(Logger);
app.useLogger(logger);

// Queues arrive in Phase 7; until then the entrypoint boots and exits.
logger.log('Medislot worker started (no queues yet)');
await app.close();
