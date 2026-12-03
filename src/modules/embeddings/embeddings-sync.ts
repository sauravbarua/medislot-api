import { NestFactory } from '@nestjs/core';
import { EmbeddingsCliModule } from './embeddings-cli.module.js';
import { EmbeddingsService } from './embeddings.service.js';

const app = await NestFactory.createApplicationContext(EmbeddingsCliModule, {
  logger: ['error'],
});
app.enableShutdownHooks();
try {
  const computed = await app.get(EmbeddingsService, { strict: false }).syncAll();
  console.log(`Embeddings computed: ${computed}`);
} finally {
  await app.close();
}
