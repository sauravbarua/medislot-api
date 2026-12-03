import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clinics, doctorProfiles, specialties } from '../../src/database/schema/index.js';
import { insertDoctor } from '../factories/data.factory.js';
import { startTestApp } from '../helpers/test-app.js';

type Page = { total: number; items: { id: string }[] };

describe('public search', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let doctorId: string;
  let hiddenId: string;

  beforeAll(async () => {
    context = await startTestApp();
    const { db } = context;
    const [specialty] = await db
      .insert(specialties)
      .values({
        name: 'Podologue',
        slug: 'podologie-test',
        description: 'Pieds.',
        synonyms: ['pédicure'],
      })
      .returning();
    const [clinic] = await db
      .insert(clinics)
      .values({
        name: 'Cabinet Test',
        address: '1 rue du Test',
        postalCode: '27000',
        city: 'Évreux',
        phone: '02 99 00 00 00',
      })
      .returning();
    doctorId = await insertDoctor(db);
    hiddenId = await insertDoctor(db, { active: false });
    for (const id of [doctorId, hiddenId]) {
      await db
        .update(doctorProfiles)
        .set({ specialtyId: specialty.id, clinicId: clinic.id })
        .where(eq(doctorProfiles.id, id));
    }
  });
  afterAll(() => context?.stop());

  const get = (path: string) =>
    request(context.app.getHttpServer()).get(`/api/v1/${path}`);

  it('lists the catalogue without authentication', async () => {
    await get('specialties').expect(200);
    await get('clinics').expect(200);
    const cities = await get('cities').expect(200);

    expect(cities.body).toContain('Évreux');
  });

  it.each(['PEDICURE', 'podolgue'])('finds a specialty from %s', async (text) => {
    const response = await get(`specialties/search?q=${text}`).expect(200);
    const matches = response.body as { slug: string }[];

    expect(matches.map((match) => match.slug)).toContain('podologie-test');
  });

  it('filters visible doctors by specialty and city, ignoring accents', async () => {
    const response = await get('doctors?specialty=podologie-test&city=evreu').expect(200);
    const page = response.body as Page;

    expect(page.total).toBe(1);
    expect(page.items.map((item) => item.id)).toEqual([doctorId]);
    expect(JSON.stringify(page)).not.toContain('@');
  });

  it('returns nothing for an unknown city', async () => {
    const response = await get('doctors?city=zzzzzz').expect(200);

    expect(response.body).toMatchObject({ total: 0, items: [] });
  });

  it('shows one public profile and hides inactive doctors', async () => {
    await get(`doctors/${doctorId}`).expect(200);
    await get(`doctors/${hiddenId}`).expect(404);
    await get('doctors/not-a-uuid').expect(400);
    await get('doctors?pageSize=51').expect(400);
  });
});
