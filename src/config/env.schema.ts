import { IANAZone } from 'luxon';
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(1).max(65535),
  WEB_ORIGIN: z
    .string()
    .refine(
      (value) => URL.canParse(value) && new URL(value).origin === value,
      'must be an origin such as http://localhost:3000 (no path, no trailing slash)',
    ),
  SWAGGER_ENABLED: z.enum(['true', 'false']).transform((value) => value === 'true'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  APP_TIMEZONE: z
    .string()
    .refine((value) => IANAZone.isValidZone(value), 'must be an IANA time zone'),
  BOOKING_HORIZON_DAYS: z.coerce.number().int().min(1).max(365),
  MAX_ACTIVE_APPOINTMENTS_PER_PATIENT: z.coerce.number().int().min(1).max(50),
  CANCELLATION_CUTOFF_HOURS: z.coerce.number().int().min(1).max(168),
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
