import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';
import { buildOpenApiDocument } from './openapi-document.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: ['error'],
});
configureApp(app);
await app.init();

try {
  const document = buildOpenApiDocument(app);
  await writeFile('openapi.json', `${JSON.stringify(document, null, 2)}\n`);
  console.log(`openapi.json: ${Object.keys(document.paths).length} paths`);
} finally {
  await app.close();
}
