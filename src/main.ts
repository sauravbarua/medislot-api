import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/app.config.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  bufferLogs: true,
});
const config = app.get(AppConfig);

app.useLogger(app.get(Logger));
app.use(helmet());
app.enableCors({ origin: config.webOrigin, credentials: true });
app.setGlobalPrefix('api/v1');
app.enableShutdownHooks();

if (config.swaggerEnabled) {
  const options = new DocumentBuilder()
    .setTitle('Medislot API')
    .setVersion('1.0')
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, options));
}

await app.listen(config.port);
