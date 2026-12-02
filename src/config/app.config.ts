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
}
