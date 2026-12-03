import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppConfig } from '../../config/app.config.js';
import { SemanticSpecialtySearch } from '../embeddings/semantic-specialty-search.service.js';

const SPECIALTY_THRESHOLD = 0.3;
const CITY_THRESHOLD = 0.4;

type SpecialtyMatch = {
  id: string;
  name: string;
  slug: string;
  exact: boolean;
  score: number;
};

/** Accent- and case-insensitive matching of free text to known values. */
@Injectable()
export class MatchingService {
  private readonly logger = new Logger(MatchingService.name);

  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly semantic: SemanticSpecialtySearch,
    private readonly config: AppConfig,
  ) {}

  /** Exact matches first, then meaning (when enabled), then trigram. */
  async specialties(text: string) {
    const rows = await this.specialtiesByTrigram(text);
    const exact = rows.filter((row) => row.exact);
    if (exact.length > 0) return exact.map((row) => this.view(row));

    const similar = await this.byMeaning(text);
    return similar.length > 0 ? similar : rows.map((row) => this.view(row));
  }

  /** Never calls an external service. Best match first. */
  async specialtiesByTrigram(text: string): Promise<SpecialtyMatch[]> {
    const { rows } = await this.db.execute<SpecialtyMatch>(sql`
      select s.id, s.name, s.slug,
        bool_or(unaccent(lower(term)) = unaccent(lower(${text}))) as exact,
        max(similarity(unaccent(lower(term)), unaccent(lower(${text})))) as score
      from specialties s
      cross join lateral unnest(s.synonyms || array[s.name, s.slug]) as term
      group by s.id
      having max(similarity(unaccent(lower(term)), unaccent(lower(${text}))))
        >= ${SPECIALTY_THRESHOLD}
      order by exact desc, score desc, s.name
      limit 5
    `);
    return rows;
  }

  /** The closest city that has an active clinic. */
  async city(text: string): Promise<string | undefined> {
    const { rows } = await this.db.execute<{ city: string }>(sql`
      select city from clinics
      where is_active
        and similarity(unaccent(lower(city)), unaccent(lower(${text})))
          >= ${CITY_THRESHOLD}
      order by similarity(unaccent(lower(city)), unaccent(lower(${text}))) desc, city
      limit 1
    `);
    return rows.at(0)?.city;
  }

  private async byMeaning(text: string) {
    if (!this.config.semanticSearchEnabled) return [];
    try {
      return await this.semantic.search(text);
    } catch {
      // The search text and the error are not logged.
      this.logger.warn('Semantic search failed, using trigram matching');
      return [];
    }
  }

  private view({ id, name, slug }: SpecialtyMatch) {
    return { id, name, slug };
  }
}
