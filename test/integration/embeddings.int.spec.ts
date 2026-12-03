import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppConfig } from '../../src/config/app.config.js';
import { specialties } from '../../src/database/schema/index.js';
import { EmbeddingClient } from '../../src/infrastructure/ai/embedding-client.js';
import { EmbeddingsService } from '../../src/modules/embeddings/embeddings.service.js';
import { startTestApp } from '../helpers/test-app.js';

const vectorAt = (index: number) =>
  Array.from({ length: 768 }, (_, position) => (position === index ? 1 : 0));

describe('specialty embeddings', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let client: EmbeddingClient;
  let service: EmbeddingsService;
  let ids: string[];

  beforeAll(async () => {
    context = await startTestApp();
    client = context.app.get(EmbeddingClient, { strict: false });
    service = context.app.get(EmbeddingsService, { strict: false });
    const config = context.app.get(AppConfig, { strict: false });
    vi.spyOn(config, 'semanticSearchEnabled', 'get').mockReturnValue(true);
    const rows = await context.db
      .insert(specialties)
      .values([
        { name: 'Alpha', slug: 'alpha-test', description: 'Premier.' },
        { name: 'Beta', slug: 'beta-test', description: 'Second.' },
      ])
      .returning({ id: specialties.id });
    ids = rows.map((row) => row.id);
  });
  afterAll(() => context?.stop());

  const search = async (text: string) => {
    const response = await request(context.app.getHttpServer())
      .get(`/api/v1/specialties/search?q=${text}`)
      .expect(200);
    return (response.body as { slug: string }[]).map((match) => match.slug);
  };

  it('embeds again only when the content changed', async () => {
    const embed = vi
      .spyOn(client, 'embedDocument')
      .mockImplementation((title) =>
        Promise.resolve(vectorAt(title === 'Alpha' ? 1 : 2)),
      );

    for (const id of ids) await expect(service.sync(id)).resolves.toBe(true);
    for (const id of ids) await expect(service.sync(id)).resolves.toBe(false);

    expect(embed).toHaveBeenCalledTimes(2);
  });

  it('finds the nearest specialty and caches the query vector', async () => {
    const embed = vi.spyOn(client, 'embedQuery').mockResolvedValue(vectorAt(1));

    await expect(search('xqzvw')).resolves.toEqual(['alpha-test']);
    await expect(search('xqzvw')).resolves.toEqual(['alpha-test']);

    expect(embed).toHaveBeenCalledTimes(1);
  });

  it('falls back to trigram matching when Gemini fails', async () => {
    vi.spyOn(client, 'embedQuery').mockRejectedValue(new Error('unavailable'));

    await expect(search('alpah')).resolves.toEqual(expect.any(Array));
    await expect(search('wvzqx')).resolves.toEqual([]);
  });
});
