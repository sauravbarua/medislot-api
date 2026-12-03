import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { doctorProfiles } from '../../src/database/schema/index.js';
import { ImageStorage } from '../../src/infrastructure/storage/image-storage.service.js';
import { insertDoctor } from '../factories/data.factory.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

const PNG = Buffer.from('\x89PNG\r\n\x1a\n\x00', 'latin1');
const png = { filename: 'image.png', contentType: 'image/png' };
const stored = { imageUrl: 'https://images.test/a.png', imagePublicId: 'a' };
const specialty = {
  name: 'Spécialité test',
  slug: 'specialite-test',
  description: 'Pour les tests.',
};

describe('catalogue and uploads', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let admin: { Authorization: string };
  let patient: { Authorization: string };

  beforeAll(async () => {
    context = await startTestApp();
    const auth = createAuthHelpers(context.app);
    admin = await auth.authHeaders(await auth.createTestUser('ADMIN'));
    patient = await auth.authHeaders(await auth.createTestUser('PATIENT'));
    const storage = context.app.get(ImageStorage, { strict: false });
    vi.spyOn(storage, 'upload').mockResolvedValue(stored);
  });
  afterAll(() => context?.stop());

  const http = () => request(context.app.getHttpServer());
  const create = (data: object) =>
    http()
      .post('/api/v1/admin/specialties')
      .set(admin)
      .field('data', JSON.stringify(data));

  it('is reserved to admins', async () => {
    await http().post('/api/v1/admin/specialties').set(patient).expect(403);
    await http().post('/api/v1/admin/clinics').expect(401);
  });

  it('creates, updates and deletes a specialty with an image', async () => {
    const created = await create(specialty).attach('image', PNG, png).expect(201);
    expect(created.body).toMatchObject({ imageUrl: stored.imageUrl });
    expect(created.body).not.toHaveProperty('imagePublicId');
    const url = `/api/v1/admin/specialties/${(created.body as { id: string }).id}`;

    await create(specialty).expect(409);
    await http()
      .put(url)
      .set(admin)
      .field('data', JSON.stringify({ ...specialty, name: 'Nouveau nom' }))
      .expect(200);
    await http().delete(url).set(admin).expect(204);
    await http().delete(url).set(admin).expect(404);
  });

  it('rejects bad data and files that are not images', async () => {
    await create({ name: 'x' }).expect(400);
    await create({ ...specialty, slug: 'other' })
      .attach('image', Buffer.from('<svg/>'), png)
      .expect(400);
    await create({ ...specialty, slug: 'big' })
      .attach('image', Buffer.alloc(2 * 1024 * 1024 + 1), png)
      .expect(413);
  });

  it('creates a clinic and refuses to delete one in use', async () => {
    const clinic = {
      name: 'Cabinet Test',
      address: '1 rue du Test',
      postalCode: '75001',
      city: 'Paris',
      phone: '01 99 00 00 00',
    };
    await http()
      .post('/api/v1/admin/clinics')
      .set(admin)
      .field('data', JSON.stringify(clinic))
      .expect(201);

    const doctorId = await insertDoctor(context.db);
    const [doctor] = await context.db
      .select({ clinicId: doctorProfiles.clinicId })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.id, doctorId));
    await http()
      .delete(`/api/v1/admin/clinics/${doctor.clinicId}`)
      .set(admin)
      .expect(409);
  });

  it('updates the profile and its image, only with allowed fields', async () => {
    const patch = () => http().patch('/api/v1/me').set(patient);

    const response = await patch()
      .field('data', JSON.stringify({ city: 'Lyon' }))
      .attach('image', PNG, png)
      .expect(200);
    expect(response.body).toMatchObject({ city: 'Lyon', imageUrl: stored.imageUrl });
    await patch()
      .field('data', JSON.stringify({ role: 'ADMIN' }))
      .expect(400);
    await patch().field('data', '{}').expect(400);
  });
});
