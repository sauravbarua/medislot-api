import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppConfig } from '../../src/config/app.config.js';
import { clinics, doctorProfiles, specialties } from '../../src/database/schema/index.js';
import { seedReferenceData } from '../../src/database/seeds/seed-reference-data.js';
import { IntentExtractor } from '../../src/infrastructure/ai/intent-extractor.js';
import { ASSISTANT_PHRASES } from '../fixtures/assistant-phrases.js';
import { insertDoctor } from '../factories/data.factory.js';
import { startTestApp } from '../helpers/test-app.js';

const settings = {
  enabled: true,
  maxInputChars: 200,
  perMinute: 1000,
  perDay: 1000,
  globalDailyCap: 1000,
};

describe('assistant', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let config: AppConfig;

  beforeAll(async () => {
    context = await startTestApp();
    const { db } = context;
    await seedReferenceData(db);
    const [specialty] = await db
      .select()
      .from(specialties)
      .where(eq(specialties.slug, 'dermatologie'));
    const [clinic] = await db
      .select()
      .from(clinics)
      .where(and(eq(clinics.city, 'Paris'), eq(clinics.isActive, true)))
      .limit(1);
    await db
      .update(doctorProfiles)
      .set({ specialtyId: specialty.id, clinicId: clinic.id })
      .where(eq(doctorProfiles.id, await insertDoctor(db)));
    config = context.app.get(AppConfig, { strict: false });
    vi.spyOn(config, 'assistant', 'get').mockReturnValue(settings);
  });
  afterAll(() => context?.stop());

  const ask = (message: string, filters?: object) =>
    request(context.app.getHttpServer())
      .post('/api/v1/assistant/search')
      .send({ message, filters });

  it.each(ASSISTANT_PHRASES)(
    'without Gemini: "%s" gives %s',
    async (message, kind, specialty, city) => {
      const response = await ask(message).expect(200);

      expect(response.body).toMatchObject({ kind });
      const { filters } = response.body as { filters: Record<string, string> };
      if (specialty) expect(filters.specialty).toBe(specialty);
      if (city) expect(filters.city).toBe(city);
    },
  );

  it('completes a search from earlier filters', async () => {
    const response = await ask('Paris', { specialty: 'dermatologie' }).expect(200);

    expect(response.body).toMatchObject({
      kind: 'RESULTS',
      searchUrl: '/search?specialty=dermatologie&city=Paris',
    });
  });

  it('maps Gemini output, and falls back when Gemini fails', async () => {
    const gemini = config.gemini;
    vi.spyOn(config, 'gemini', 'get').mockReturnValue({ ...gemini, apiKey: 'test' });
    const extractor = context.app.get(IntentExtractor, { strict: false });
    const extract = vi.spyOn(extractor, 'extract');

    extract.mockResolvedValueOnce({
      intent: 'find_doctor',
      specialty: 'Dermatologue',
      city: 'paris',
    });
    expect((await ask('xx').expect(200)).body).toMatchObject({ kind: 'RESULTS' });

    extract.mockRejectedValue(new Error('timeout'));
    expect((await ask('bonjour').expect(200)).body).toMatchObject({
      kind: 'UNAVAILABLE',
    });

    extract.mockClear();
    await ask('douleur thoracique').expect(200);
    expect(extract).not.toHaveBeenCalled();
  });

  it('limits the length and the rate, and can be switched off', async () => {
    await ask('a'.repeat(201)).expect(400);

    vi.spyOn(config, 'assistant', 'get').mockReturnValue({ ...settings, perMinute: 1 });
    await ask('bonjour').expect(429);

    vi.spyOn(config, 'assistant', 'get').mockReturnValue({
      ...settings,
      enabled: false,
    });
    expect((await ask('bonjour').expect(200)).body).toMatchObject({
      kind: 'UNAVAILABLE',
    });
  });
});
