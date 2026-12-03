import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.schema.js';

@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get nodeEnv(): Env['NODE_ENV'] {
    return this.config.get('NODE_ENV', { infer: true });
  }

  get port(): number {
    return this.config.get('PORT', { infer: true });
  }

  get webOrigin(): string {
    return this.config.get('WEB_ORIGIN', { infer: true });
  }

  get swaggerEnabled(): boolean {
    return this.config.get('SWAGGER_ENABLED', { infer: true });
  }

  get databaseUrl(): string {
    return this.config.get('DATABASE_URL', { infer: true });
  }

  get timeZone(): string {
    return this.config.get('APP_TIMEZONE', { infer: true });
  }

  get bookingHorizonDays(): number {
    return this.config.get('BOOKING_HORIZON_DAYS', { infer: true });
  }

  get maxActiveAppointments(): number {
    return this.config.get('MAX_ACTIVE_APPOINTMENTS_PER_PATIENT', { infer: true });
  }

  get cancellationCutoffHours(): number {
    return this.config.get('CANCELLATION_CUTOFF_HOURS', { infer: true });
  }

  get jwtAccessSecret(): string {
    return this.config.get('JWT_ACCESS_SECRET', { infer: true });
  }

  get accessTokenTtlSeconds(): number {
    return this.config.get('ACCESS_TOKEN_TTL_MINUTES', { infer: true }) * 60;
  }

  get refreshTokenTtlDays(): number {
    return this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true });
  }

  get bcryptCost(): number {
    return this.config.get('BCRYPT_COST', { infer: true });
  }

  get adminEmail(): string {
    return this.config.get('ADMIN_EMAIL', { infer: true });
  }

  get adminPassword(): string {
    return this.config.get('ADMIN_PASSWORD', { infer: true });
  }

  get demoPassword(): string | undefined {
    return this.config.get('DEMO_PASSWORD', { infer: true });
  }

  get redisUrl(): string {
    return this.config.get('REDIS_URL', { infer: true });
  }

  get smtp() {
    return {
      host: this.config.get('SMTP_HOST', { infer: true }),
      port: this.config.get('SMTP_PORT', { infer: true }),
      secure: this.config.get('SMTP_SECURE', { infer: true }),
      // An empty string means no authentication (MailHog).
      user: this.config.get('SMTP_USER', { infer: true }) || undefined,
      pass: this.config.get('SMTP_PASS', { infer: true }) || undefined,
    };
  }

  get mailFrom(): string {
    return this.config.get('MAIL_FROM', { infer: true });
  }

  get otpHmacSecret(): string {
    return this.config.get('OTP_HMAC_SECRET', { infer: true });
  }

  get google() {
    return {
      clientId: this.config.get('GOOGLE_CLIENT_ID', { infer: true }),
      clientSecret: this.config.get('GOOGLE_CLIENT_SECRET', { infer: true }),
      redirectUri: this.config.get('GOOGLE_REDIRECT_URI', { infer: true }),
    };
  }

  get reminderHoursBefore(): number {
    return this.config.get('REMINDER_HOURS_BEFORE', { infer: true });
  }

  get cloudinary() {
    return {
      cloudName: this.config.get('CLOUDINARY_CLOUD_NAME', { infer: true }),
      apiKey: this.config.get('CLOUDINARY_API_KEY', { infer: true }),
      apiSecret: this.config.get('CLOUDINARY_API_SECRET', { infer: true }),
    };
  }

  get gemini() {
    return {
      apiKey: this.config.get('GEMINI_API_KEY', { infer: true }) || undefined,
      embeddingModel: this.config.get('GEMINI_EMBEDDING_MODEL', { infer: true }),
      extractionModel: this.config.get('GEMINI_EXTRACTION_MODEL', { infer: true }),
      dimensions: this.config.get('EMBEDDING_DIMENSIONS', { infer: true }),
    };
  }

  get semanticSearchEnabled(): boolean {
    return this.config.get('SEMANTIC_SEARCH_ENABLED', { infer: true });
  }

  get assistant() {
    return {
      enabled: this.config.get('ASSISTANT_ENABLED', { infer: true }),
      maxInputChars: this.config.get('ASSISTANT_MAX_INPUT_CHARS', { infer: true }),
      perMinute: this.config.get('ASSISTANT_RATE_PER_MINUTE', { infer: true }),
      perDay: this.config.get('ASSISTANT_RATE_PER_DAY', { infer: true }),
      globalDailyCap: this.config.get('ASSISTANT_GLOBAL_DAILY_CAP', { infer: true }),
    };
  }
}
