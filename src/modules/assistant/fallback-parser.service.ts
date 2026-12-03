import { Injectable } from '@nestjs/common';
import type { Intent } from '../../infrastructure/ai/intent.js';
import { CatalogService } from '../search/catalog.service.js';
import { MatchingService } from '../search/matching.service.js';
import { normalizeText } from './normalize-text.js';

const TYPO_SCORE = 0.45;
const GENERIC_WORDS = ['medecin', 'docteur', 'cherche', 'consultation', 'besoin'];
const NOT_CITIES = ['la', 'le', 'les', 'un', 'une', 'des', 'de', 'mon', 'ma', 'cote'];
const SYMPTOMS =
  /\b(j ai mal|douleurs?|fievre|symptomes?|je tousse|boutons|nausees?|vertiges?)\b/;
const SEARCH_WORDS = /\b(medecin|docteur|rendez vous|consultation|specialiste)\b/;

/** Understands simple requests without any external service. */
@Injectable()
export class FallbackParser {
  constructor(
    private readonly catalog: CatalogService,
    private readonly matching: MatchingService,
  ) {}

  async parse(message: string): Promise<Intent> {
    const text = normalizeText(message);
    const words = text.split(' ');
    const specialty = await this.specialty(text, words);
    if (!specialty && SYMPTOMS.test(text)) return { intent: 'symptom' };

    const known = await this.knownCity(text, words);
    const city = known ?? this.wordAfterPreposition(words);
    const searching = specialty ?? known ?? SEARCH_WORDS.test(text);
    return searching ? { intent: 'find_doctor', specialty, city } : { intent: 'other' };
  }

  private async specialty(text: string, words: string[]) {
    const padded = ` ${text} `;
    const all = await this.catalog.specialties();
    const exact = all.find((item) =>
      [item.name, item.slug, ...item.synonyms].some((term) =>
        padded.includes(` ${normalizeText(term)} `),
      ),
    );
    if (exact) return exact.slug;

    for (const word of words) {
      if (word.length < 5 || GENERIC_WORDS.includes(word)) continue;
      const best = (await this.matching.specialtiesByTrigram(word)).at(0);
      if (best && best.score >= TYPO_SCORE) return best.slug;
    }
    return undefined;
  }

  private async knownCity(text: string, words: string[]) {
    const padded = ` ${text} `;
    const cities = await this.catalog.cities();
    const exact = cities.find((city) => padded.includes(` ${normalizeText(city)} `));
    if (exact) return exact;
    // A short answer such as "pariss" to "which city?".
    return words.length <= 2 ? this.matching.city(text) : undefined;
  }

  private wordAfterPreposition(words: string[]) {
    const index = words.lastIndexOf('a');
    const next = index >= 0 ? words.at(index + 1) : undefined;
    return next && next.length >= 3 && !NOT_CITIES.includes(next) ? next : undefined;
  }
}
