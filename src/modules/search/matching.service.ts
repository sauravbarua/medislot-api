import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

const SPECIALTY_THRESHOLD = 0.3;
const CITY_THRESHOLD = 0.4;

type SpecialtyMatch = {
  id: string;
  name: string;
  slug: string;
  exact: boolean;
};

/** Accent- and case-insensitive matching of free text to known values. */
@Injectable()
export class MatchingService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** Exact name, slug or synonym matches win; otherwise the closest by trigram. */
  async specialties(text: string) {
    const { rows } = await this.db.execute<SpecialtyMatch>(sql`
      select s.id, s.name, s.slug,
        bool_or(unaccent(lower(term)) = unaccent(lower(${text}))) as exact
      from specialties s
      cross join lateral unnest(s.synonyms || array[s.name, s.slug]) as term
      group by s.id
      having max(similarity(unaccent(lower(term)), unaccent(lower(${text}))))
        >= ${SPECIALTY_THRESHOLD}
      order by exact desc,
        max(similarity(unaccent(lower(term)), unaccent(lower(${text})))) desc,
        s.name
      limit 5
    `);
    const exact = rows.filter((row) => row.exact);
    return (exact.length > 0 ? exact : rows).map(({ id, name, slug }) => ({
      id,
      name,
      slug,
    }));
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
}
