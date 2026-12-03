import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import { envSchema, validateEnv } from './env.schema.js';

const valid = {
  NODE_ENV: 'test',
  PORT: '4000',
  WEB_ORIGIN: 'http://localhost:3000',
  SWAGGER_ENABLED: 'false',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/medislot',
  APP_TIMEZONE: 'Europe/Paris',
  BOOKING_HORIZON_DAYS: '60',
  MAX_ACTIVE_APPOINTMENTS_PER_PATIENT: '3',
  CANCELLATION_CUTOFF_HOURS: '2',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  ACCESS_TOKEN_TTL_MINUTES: '15',
  REFRESH_TOKEN_TTL_DAYS: '7',
  BCRYPT_COST: '4',
  ADMIN_EMAIL: 'admin@example.test',
  ADMIN_PASSWORD: 'short-pass',
  REDIS_URL: 'redis://localhost:6379',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  SMTP_SECURE: 'false',
  MAIL_FROM: 'Medislot <no-reply@medislot.local>',
  OTP_HMAC_SECRET: 'y'.repeat(32),
  GOOGLE_CLIENT_ID: 'client-id',
  GOOGLE_CLIENT_SECRET: 'client-secret',
  GOOGLE_REDIRECT_URI: 'http://localhost:3000/auth/google/callback',
  REMINDER_HOURS_BEFORE: '24',
  CLOUDINARY_CLOUD_NAME: 'cloud',
  CLOUDINARY_API_KEY: 'key',
  CLOUDINARY_API_SECRET: 'secret',
  GEMINI_EMBEDDING_MODEL: 'gemini-embedding-2',
  EMBEDDING_DIMENSIONS: '768',
  SEMANTIC_SEARCH_ENABLED: 'false',
  GEMINI_EXTRACTION_MODEL: 'gemini-3.5-flash-lite',
  ASSISTANT_ENABLED: 'false',
  ASSISTANT_MAX_INPUT_CHARS: '200',
  ASSISTANT_RATE_PER_MINUTE: '10',
  ASSISTANT_RATE_PER_DAY: '50',
  ASSISTANT_GLOBAL_DAILY_CAP: '500',
};

const COMPOSE_ONLY = ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB'];

describe('env schema', () => {
  it('parses and converts a valid environment', () => {
    expect(validateEnv({ ...valid, DEMO_PASSWORD: '', SMTP_USER: '' })).toMatchObject({
      PORT: 4000,
      SWAGGER_ENABLED: false,
      SMTP_PORT: 1025,
      REMINDER_HOURS_BEFORE: 24,
      EMBEDDING_DIMENSIONS: 768,
      ASSISTANT_MAX_INPUT_CHARS: 200,
      DEMO_PASSWORD: undefined,
      SMTP_USER: undefined,
    });
  });

  it('lists every missing variable', () => {
    let message = '';
    try {
      validateEnv({});
    } catch (error) {
      message = (error as Error).message;
    }

    for (const name of Object.keys(valid)) expect(message).toContain(name);
  });

  it.each([
    ['WEB_ORIGIN', 'http://localhost:3000/'],
    ['APP_TIMEZONE', 'Europe/Nowhere'],
    ['JWT_ACCESS_SECRET', 'too-short'],
    ['REDIS_URL', 'http://localhost:6379'],
    ['OTP_HMAC_SECRET', 'too-short'],
    ['REMINDER_HOURS_BEFORE', '0'],
    ['CLOUDINARY_API_KEY', ''],
    ['EMBEDDING_DIMENSIONS', '1536'],
    ['ASSISTANT_RATE_PER_MINUTE', '0'],
  ])('rejects an invalid %s', (name, value) => {
    expect(() => validateEnv({ ...valid, [name]: value })).toThrow(name);
  });

  it('requires a long admin password in production only', () => {
    expect(() => validateEnv({ ...valid, NODE_ENV: 'production' })).toThrow(
      /ADMIN_PASSWORD/,
    );
  });

  it('requires SMTP user and password together', () => {
    expect(() => validateEnv({ ...valid, SMTP_USER: 'someone' })).toThrow(/SMTP_PASS/);
  });

  it('requires a Gemini key only when semantic search is on', () => {
    expect(() => validateEnv({ ...valid, SEMANTIC_SEARCH_ENABLED: 'true' })).toThrow(
      /GEMINI_API_KEY/,
    );
  });

  it('matches .env.example, except compose-only variables', () => {
    const example = readFileSync(new URL('../../.env.example', import.meta.url), 'utf8');
    const names = Object.keys(parseEnv(example)).filter(
      (name) => !COMPOSE_ONLY.includes(name),
    );

    expect(names.sort()).toEqual(Object.keys(envSchema.shape).sort());
  });
});
