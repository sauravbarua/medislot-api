import { NestFactory } from '@nestjs/core';
import { EmbeddingsCliModule } from './embeddings-cli.module.js';
import { EVAL_PHRASES } from './eval-specialty-phrases.js';
import { SemanticSpecialtySearch } from './semantic-specialty-search.service.js';

const app = await NestFactory.createApplicationContext(EmbeddingsCliModule, {
  logger: ['error'],
});
app.enableShutdownHooks();
try {
  const search = app.get(SemanticSpecialtySearch, { strict: false });
  let hits = 0;
  for (const { text, slug } of EVAL_PHRASES) {
    const best = (await search.rank(text)).at(0);
    const similarity = best ? (1 - Number(best.distance)).toFixed(2) : '-';
    const ok = best?.slug === slug;
    if (ok) hits += 1;
    console.log(`${ok ? 'OK  ' : 'MISS'} ${text} -> ${best?.slug} (${similarity})`);
  }
  console.log(`${hits}/${EVAL_PHRASES.length} correct`);
  if (hits < EVAL_PHRASES.length) process.exitCode = 1;
} finally {
  await app.close();
}
