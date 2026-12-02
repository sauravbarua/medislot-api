import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/app.config.js';
import { configureApp } from './configure-app.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  bufferLogs: true,
});
const config = app.get(AppConfig);

app.useLogger(app.get(Logger));
configureApp(app);
app.enableShutdownHooks();

if (config.swaggerEnabled) {
  const options = new DocumentBuilder()
    .setTitle('Medislot API')
    .setVersion('1.0')
    .build();
  SwaggerModule.setup('api/docs', app, () =>
    cleanupOpenApiDoc(SwaggerModule.createDocument(app, options)),
  );
}

await app.listen(config.port);
