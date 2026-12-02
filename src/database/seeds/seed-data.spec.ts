import { describe, expect, it } from 'vitest';
import { CLINICS } from './clinics.seed-data.js';
import { SPECIALTIES } from './specialties.seed-data.js';

describe('seed data', () => {
  it('has 12 specialties with unique URL-safe slugs and synonyms', () => {
    const slugs = SPECIALTIES.map((specialty) => specialty.slug);

    expect(new Set(slugs).size).toBe(12);
    expect(slugs.every((slug) => /^[a-z]+(-[a-z]+)*$/.test(slug))).toBe(true);
    expect(SPECIALTIES.every((specialty) => specialty.synonyms?.length)).toBe(true);
  });

  it('has clinics with unique ids in the expected cities', () => {
    expect(new Set(CLINICS.map((clinic) => clinic.id)).size).toBe(CLINICS.length);
    expect(CLINICS.map((clinic) => clinic.city)).toEqual(
      expect.arrayContaining(['Paris', 'Lyon', 'Marseille', 'Toulouse']),
    );
  });
});
