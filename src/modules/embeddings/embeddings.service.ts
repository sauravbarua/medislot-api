import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppConfig } from '../../config/app.config.js';
import { specialties, specialtyEmbeddings } from '../../database/schema/index.js';
import { EmbeddingClient } from '../../infrastructure/ai/embedding-client.js';

@Injectable()
export class EmbeddingsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly client: EmbeddingClient,
    private readonly config: AppConfig,
  ) {}

  /** Returns true when the embedding had to be computed. */
  async sync(specialtyId: string): Promise<boolean> {
    const [specialty] = await this.db
      .select()
      .from(specialties)
      .where(eq(specialties.id, specialtyId));
    if (!specialty) return false;

    const { embeddingModel, dimensions } = this.config.gemini;
    const text = `${specialty.description} Synonymes : ${specialty.synonyms.join(', ')}`;
    const contentHash = createHash('sha256')
      .update([embeddingModel, dimensions, specialty.name, text].join('\n'))
      .digest('hex');
    const [current] = await this.db
      .select({ contentHash: specialtyEmbeddings.contentHash })
      .from(specialtyEmbeddings)
      .where(eq(specialtyEmbeddings.specialtyId, specialtyId));
    if (current?.contentHash === contentHash) return false;

    const row = {
      model: embeddingModel,
      dimensions,
      contentHash,
      embedding: await this.client.embedDocument(specialty.name, text),
      updatedAt: new Date(),
    };
    await this.db
      .insert(specialtyEmbeddings)
      .values({ specialtyId, ...row })
      .onConflictDoUpdate({ target: specialtyEmbeddings.specialtyId, set: row });
    return true;
  }

  async syncAll(): Promise<number> {
    const rows = await this.db.select({ id: specialties.id }).from(specialties);
    let computed = 0;
    for (const { id } of rows) {
      if (await this.sync(id)) computed += 1;
    }
    return computed;
  }
}
