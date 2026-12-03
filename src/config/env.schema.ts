import { IANAZone } from 'luxon';
import { z } from 'zod';
import { EMBEDDING_COLUMN_DIMENSIONS } from '../database/schema/embedding-dimensions.js';

const password = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, 'must be at most 72 bytes');

const optionalText = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const flag = z.enum(['true', 'false']).transform((value) => value === 'true');
const port = z.coerce.number().int().min(1).max(65535);
const limit = z.coerce.number().int().min(1).max(100_000);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: port,
    WEB_ORIGIN: z
      .string()
      .refine(
        (value) => URL.canParse(value) && new URL(value).origin === value,
        'must be an origin such as http://localhost:3000 (no path, no trailing slash)',
      ),
    SWAGGER_ENABLED: flag,
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    APP_TIMEZONE: z
      .string()
      .refine((value) => IANAZone.isValidZone(value), 'must be an IANA time zone'),
    BOOKING_HORIZON_DAYS: z.coerce.number().int().min(1).max(365),
    MAX_ACTIVE_APPOINTMENTS_PER_PATIENT: z.coerce.number().int().min(1).max(50),
    CANCELLATION_CUTOFF_HOURS: z.coerce.number().int().min(1).max(168),
    JWT_ACCESS_SECRET: z.string().min(32),
    ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(60),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90),
    BCRYPT_COST: z.coerce.number().int().min(4).max(15),
    ADMIN_EMAIL: z.email(),
    ADMIN_PASSWORD: password,
    DEMO_PASSWORD: z
      .union([z.literal(''), password])
      .optional()
      .transform((value) => value || undefined),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: port,
    SMTP_SECURE: flag,
    SMTP_USER: optionalText,
    SMTP_PASS: optionalText,
    MAIL_FROM: z.string().min(3),
    OTP_HMAC_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    GOOGLE_REDIRECT_URI: z.url(),
    REMINDER_HOURS_BEFORE: z.coerce.number().int().min(1).max(168),
    CLOUDINARY_CLOUD_NAME: z.string().min(1),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),
    GEMINI_API_KEY: optionalText,
    GEMINI_EMBEDDING_MODEL: z.string().min(1),
    EMBEDDING_DIMENSIONS: z.coerce
      .number()
      .refine(
        (value) => value === EMBEDDING_COLUMN_DIMENSIONS,
        `must be ${EMBEDDING_COLUMN_DIMENSIONS}, the size of the database column`,
      ),
    SEMANTIC_SEARCH_ENABLED: flag,
    GEMINI_EXTRACTION_MODEL: z.string().min(1),
    ASSISTANT_ENABLED: flag,
    ASSISTANT_MAX_INPUT_CHARS: z.coerce.number().int().min(20).max(2000),
    ASSISTANT_RATE_PER_MINUTE: limit,
    ASSISTANT_RATE_PER_DAY: limit,
    ASSISTANT_GLOBAL_DAILY_CAP: limit,
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV === 'production' && env.ADMIN_PASSWORD.length < 12) {
      context.addIssue({
        code: 'custom',
        path: ['ADMIN_PASSWORD'],
        message: 'must be at least 12 characters in production',
      });
    }
    if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASS)) {
      context.addIssue({
        code: 'custom',
        path: ['SMTP_PASS'],
        message: 'SMTP_USER and SMTP_PASS must be set together',
      });
    }
    if (env.SEMANTIC_SEARCH_ENABLED && !env.GEMINI_API_KEY) {
      context.addIssue({
        code: 'custom',
        path: ['GEMINI_API_KEY'],
        message: 'is required when SEMANTIC_SEARCH_ENABLED=true',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (result.success) return result.data;

  // Never print values: some of them are secrets.
  const lines = result.error.issues.map((issue) => {
    const name = String(issue.path[0]);
    return `  - ${name}: ${raw[name] === undefined ? 'missing' : issue.message}`;
  });
  throw new Error(`Invalid environment variables:\n${lines.join('\n')}`);
}
