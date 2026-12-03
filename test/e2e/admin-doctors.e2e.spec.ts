import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  clinics,
  doctorProfiles,
  specialties,
  users,
} from '../../src/database/schema/index.js';
import { EmailQueue } from '../../src/infrastructure/queues/email.queue.js';
import { RefreshTokenService } from '../../src/modules/auth/refresh-token.service.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

const URL = '/api/v1/admin/doctors';

describe('doctor management', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let auth: ReturnType<typeof createAuthHelpers>;
  let admin: { Authorization: string };

  beforeAll(async () => {
    context = await startTestApp();
    auth = createAuthHelpers(context.app);
    admin = await auth.authHeaders(await auth.createTestUser('ADMIN'));
  });
  afterAll(() => context?.stop());

  const http = () => request(context.app.getHttpServer());

  it('creates, deactivates, reactivates and edits a doctor', async () => {
    const send = vi.spyOn(context.app.get(EmailQueue, { strict: false }), 'add');
    const [specialty] = await context.db.select().from(specialties).limit(1);
    const [clinic] = await context.db.select().from(clinics).limit(1);
    const body = {
      email: 'new.doctor@example.test',
      firstName: 'Nora',
      lastName: 'Blanc',
      specialtyId: specialty.id,
      clinicId: clinic.id,
    };

    const created = await http().post(URL).set(admin).send(body).expect(201);
    const { id } = created.body as { id: string };
    await http().post(URL).set(admin).send(body).expect(409);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        template: 'doctor-welcome',
        url: 'http://localhost:3000/forgot-password?email=new.doctor%40example.test',
      }),
    );

    const [row] = await context.db
      .select({ userId: users.id, passwordHash: users.passwordHash })
      .from(doctorProfiles)
      .innerJoin(users, eq(users.id, doctorProfiles.userId))
      .where(eq(doctorProfiles.id, id));
    expect(row.passwordHash).toBeNull();

    const tokens = context.app.get(RefreshTokenService, { strict: false });
    const session = await tokens.issue(row.userId);
    const headers = await auth.authHeaders({ id: row.userId, role: 'DOCTOR' });

    await http().post(`${URL}/${id}/deactivate`).set(admin).expect(204);
    await http().get('/api/v1/me').set(headers).expect(401);
    await http().post(`${URL}/${id}/activate`).set(admin).expect(204);
    await expect(tokens.rotate(session)).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });

    const profile = await http()
      .patch('/api/v1/doctor/profile')
      .set(headers)
      .send({ bio: 'Bonjour', languages: ['français'] })
      .expect(200);
    expect(profile.body).toMatchObject({ doctorProfile: { bio: 'Bonjour' } });

    const list = await http().get(`${URL}?pageSize=50`).set(admin).expect(200);
    expect(list.body).toMatchObject({ total: 1, items: [{ id, isActive: true }] });
  });
});
