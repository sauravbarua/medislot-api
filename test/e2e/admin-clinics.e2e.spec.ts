import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clinics } from '../../src/database/schema/index.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

const URL = '/api/v1/admin/clinics';

describe('admin clinic list', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let auth: ReturnType<typeof createAuthHelpers>;

  beforeAll(async () => {
    context = await startTestApp();
    auth = createAuthHelpers(context.app);
  });
  afterAll(() => context?.stop());

  const http = () => request(context.app.getHttpServer());

  it('includes inactive clinics and paginates', async () => {
    const admin = await auth.authHeaders(await auth.createTestUser('ADMIN'));
    const [closed] = await context.db
      .insert(clinics)
      .values({
        name: 'Cabinet fermé',
        address: '1 rue du Test',
        postalCode: '75001',
        city: 'AAA-ville',
        phone: '01 99 00 00 00',
        isActive: false,
      })
      .returning({ id: clinics.id });

    const response = await http().get(`${URL}?pageSize=1`).set(admin).expect(200);
    const body = response.body as {
      items: { id: string; isActive: boolean }[];
      total: number;
    };

    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ id: closed.id, isActive: false });
    expect(body.total).toBeGreaterThan(1);
  });

  it('is for admins only', async () => {
    const patient = await auth.authHeaders(await auth.createTestUser('PATIENT'));

    await http().get(URL).set(patient).expect(403);
  });
});
