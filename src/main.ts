import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/app.config.js';
import { configureApp } from './configure-app.js';
import { buildOpenApiDocument } from './openapi-document.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  bufferLogs: true,
});
const config = app.get(AppConfig);

app.useLogger(app.get(Logger));
configureApp(app);
app.enableShutdownHooks();

if (config.swaggerEnabled) {
  SwaggerModule.setup('api/docs', app, () => buildOpenApiDocument(app));
}

await app.listen(config.port);
