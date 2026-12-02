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
};

const COMPOSE_ONLY = ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB'];

describe('env schema', () => {
  it('parses and converts a valid environment', () => {
    expect(validateEnv(valid)).toMatchObject({ PORT: 4000, SWAGGER_ENABLED: false });
  });

  it('lists every missing variable', () => {
    expect(() => validateEnv({})).toThrow(
      /NODE_ENV[\s\S]*PORT[\s\S]*WEB_ORIGIN[\s\S]*SWAGGER_ENABLED[\s\S]*DATABASE_URL/,
    );
  });

  it('rejects invalid values', () => {
    expect(() => validateEnv({ ...valid, WEB_ORIGIN: 'http://localhost:3000/' })).toThrow(
      /WEB_ORIGIN/,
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
