import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, cosineDistance, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppConfig } from '../../config/app.config.js';
import { specialties, specialtyEmbeddings } from '../../database/schema/index.js';
import { EmbeddingClient } from '../../infrastructure/ai/embedding-client.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';

// An estimate: tune it with "pnpm eval:search".
const MIN_SIMILARITY = 0.55;
const CACHE_SECONDS = 600;

@Injectable()
export class SemanticSpecialtySearch {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly client: EmbeddingClient,
    private readonly redis: RedisService,
    private readonly config: AppConfig,
  ) {}

  async search(text: string) {
    const ranked = await this.rank(text);
    return ranked
      .filter((match) => 1 - Number(match.distance) >= MIN_SIMILARITY)
      .map(({ id, name, slug }) => ({ id, name, slug }));
  }

  /** The nearest specialties, whatever their distance. */
  async rank(text: string) {
    const vector = await this.queryVector(text);
    const distance = cosineDistance(specialtyEmbeddings.embedding, vector);
    return this.db
      .select({
        id: specialties.id,
        name: specialties.name,
        slug: specialties.slug,
        distance,
      })
      .from(specialtyEmbeddings)
      .innerJoin(specialties, eq(specialties.id, specialtyEmbeddings.specialtyId))
      .where(eq(specialtyEmbeddings.model, this.config.gemini.embeddingModel))
      .orderBy(asc(distance))
      .limit(3);
  }

  private async queryVector(text: string): Promise<number[]> {
    const normalized = text.trim().toLowerCase();
    const hash = createHash('sha256').update(normalized).digest('hex');
    const key = `embedding:query:${this.config.gemini.embeddingModel}:${hash}`;
    const cached = await this.redis.client.get(key);
    if (cached) return JSON.parse(cached) as number[];

    const vector = await this.client.embedQuery(normalized);
    await this.redis.client.set(key, JSON.stringify(vector), 'EX', CACHE_SECONDS);
    return vector;
  }
}
