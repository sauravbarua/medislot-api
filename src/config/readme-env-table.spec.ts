import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';

const read = (name: string) =>
  readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');

function tableNames(readme: string): string[] {
  const section = readme.split('<!-- env:start -->')[1]?.split('<!-- env:end -->')[0];
  return [...(section ?? '').matchAll(/^\|\s*`([A-Z0-9_]+)`/gm)].map(([, name]) => name);
}

describe('README environment table', () => {
  const expected = Object.keys(parseEnv(read('.env.example'))).sort();

  it.each(['README.md', 'README.en.md'])('%s lists the same variables', (file) => {
    expect(tableNames(read(file)).sort()).toEqual(expected);
  });
});
