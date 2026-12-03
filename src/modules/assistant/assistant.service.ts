import { Injectable, Logger } from '@nestjs/common';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import { IntentExtractor } from '../../infrastructure/ai/intent-extractor.js';
import type { Intent } from '../../infrastructure/ai/intent.js';
import { PublicDoctorsService } from '../doctors/public-doctors.service.js';
import { CatalogService } from '../search/catalog.service.js';
import { MatchingService } from '../search/matching.service.js';
import { AssistantRateLimiter } from './assistant-rate-limiter.service.js';
import { ASSISTANT_REPLIES } from './assistant-replies.js';
import type {
  AssistantFilters,
  AssistantKind,
  AssistantResponse,
} from './assistant-response.js';
import { isEmergency } from './emergency-check.js';
import { FallbackParser } from './fallback-parser.service.js';

const MAX_CARDS = 6;

type Extraction = Intent & { geminiFailed: boolean };

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    private readonly config: AppConfig,
    private readonly rateLimiter: AssistantRateLimiter,
    private readonly extractor: IntentExtractor,
    private readonly parser: FallbackParser,
    private readonly matching: MatchingService,
    private readonly catalog: CatalogService,
    private readonly doctors: PublicDoctorsService,
  ) {}

  async search(
    message: string,
    filters: AssistantFilters,
    ip: string,
  ): Promise<AssistantResponse> {
    const response = await this.answer(message, filters, ip);
    // Never the message itself.
    this.logger.log(`assistant length=${message.length} outcome=${response.kind}`);
    return response;
  }

  private async answer(
    message: string,
    filters: AssistantFilters,
    ip: string,
  ): Promise<AssistantResponse> {
    const { enabled, maxInputChars } = this.config.assistant;
    if (!enabled) return this.reply('UNAVAILABLE', filters);
    if (message.length > maxInputChars) {
      throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Message is too long');
    }
    const counted = await this.countRequest(ip);
    if (isEmergency(message)) return this.reply('EMERGENCY', filters);

    // Without a working counter, do not spend money on the model.
    const extraction = await this.understand(message, counted);
    if (extraction.intent === 'symptom') {
      return this.reply('REFUSAL_SYMPTOM', filters);
    }
    if (extraction.intent === 'other') {
      const kind = extraction.geminiFailed ? 'UNAVAILABLE' : 'OUT_OF_SCOPE';
      return this.reply(kind, filters);
    }
    return this.find(
      extraction.specialty ?? filters.specialty,
      extraction.city ?? filters.city,
    );
  }

  private async countRequest(ip: string): Promise<boolean> {
    try {
      await this.rateLimiter.consume(ip);
      return true;
    } catch (error) {
      if (error instanceof AppError) throw error;
      this.logger.warn('Assistant rate limiter is unavailable');
      return false;
    }
  }

  private async understand(message: string, mayCallModel: boolean): Promise<Extraction> {
    let geminiFailed = false;
    if (mayCallModel && this.config.gemini.apiKey) {
      try {
        return { ...(await this.extractor.extract(message)), geminiFailed };
      } catch {
        geminiFailed = true;
        this.logger.warn('Intent extraction failed, using the fallback parser');
      }
    }
    return { ...(await this.parser.parse(message)), geminiFailed };
  }

  private async find(
    specialtyText: string | undefined,
    cityText: string | undefined,
  ): Promise<AssistantResponse> {
    const specialty = specialtyText
      ? (await this.matching.specialties(specialtyText)).at(0)?.slug
      : undefined;
    const city = cityText ? await this.matching.city(cityText) : undefined;
    const filters = { specialty, city };

    if (cityText && !city) {
      return this.reply('UNKNOWN_CITY', filters, await this.catalog.cities());
    }
    if (!specialty) {
      const all = await this.catalog.specialties();
      return this.reply(
        'ASK_SPECIALTY',
        filters,
        all.slice(0, MAX_CARDS).map((item) => item.name),
      );
    }
    if (!city) return this.reply('ASK_CITY', filters, await this.catalog.cities());

    const { items } = await this.doctors.search({
      page: 1,
      pageSize: MAX_CARDS,
      specialty,
      city,
    });
    return {
      ...this.reply(items.length > 0 ? 'RESULTS' : 'NO_RESULTS', filters),
      doctors: items,
    };
  }

  private reply(
    kind: AssistantKind,
    filters: AssistantFilters,
    suggestions?: string[],
  ): AssistantResponse {
    const query = new URLSearchParams();
    if (filters.specialty) query.set('specialty', filters.specialty);
    if (filters.city) query.set('city', filters.city);
    const search = query.size > 0 ? `?${query.toString()}` : '';
    return {
      kind,
      reply: ASSISTANT_REPLIES[kind],
      filters,
      doctors: [],
      searchUrl: `/search${search}`,
      suggestions,
    };
  }
}
