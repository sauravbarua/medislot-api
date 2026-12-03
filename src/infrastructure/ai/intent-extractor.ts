import type { Intent } from './intent.js';

export abstract class IntentExtractor {
  abstract extract(message: string): Promise<Intent>;
}
