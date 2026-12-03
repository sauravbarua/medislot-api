import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { WorkerModule } from './worker.module.js';

const app = await NestFactory.createApplicationContext(WorkerModule, {
  bufferLogs: true,
});
const logger = app.get(Logger);
app.useLogger(logger);
// On Ctrl+C or SIGTERM, running jobs finish before the process stops.
app.enableShutdownHooks();
logger.log('Medislot worker started');
