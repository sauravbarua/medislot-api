import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { doctorProfiles } from '../../src/database/schema/index.js';
import { insertAppointment, insertDoctor } from '../factories/data.factory.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

type Series = { date: string; count: number }[];
const total = (series: Series) => series.reduce((sum, day) => sum + day.count, 0);

describe('dashboards and doctor appointments', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let doctor: { Authorization: string };
  let otherDoctor: { Authorization: string };
  let admin: { Authorization: string };
  let patient: { Authorization: string };

  beforeAll(async () => {
    context = await startTestApp();
    const auth = createAuthHelpers(context.app);
    const doctorHeaders = async (profileId: string) => {
      const [profile] = await context.db
        .select({ userId: doctorProfiles.userId })
        .from(doctorProfiles)
        .where(eq(doctorProfiles.id, profileId));
      return auth.authHeaders({ id: profile.userId, role: 'DOCTOR' });
    };
    const own = await insertDoctor(context.db);
    doctor = await doctorHeaders(own);
    otherDoctor = await doctorHeaders(await insertDoctor(context.db));
    admin = await auth.authHeaders(await auth.createTestUser('ADMIN'));
    patient = await auth.authHeaders(await auth.createTestUser('PATIENT'));

    const tomorrow = new Date(Date.now() + 86_400_000);
    tomorrow.setUTCHours(10, 0, 0, 0);
    await insertAppointment(context.db, own, tomorrow.toISOString(), 'CONFIRMED');
    tomorrow.setUTCHours(11);
    await insertAppointment(context.db, own, tomorrow.toISOString(), 'CANCELLED');
  });
  afterAll(() => context?.stop());

  const get = (path: string, headers: { Authorization: string }) =>
    request(context.app.getHttpServer()).get(`/api/v1/${path}`).set(headers);

  it('enforces roles', async () => {
    await get('doctor/dashboard', patient).expect(403);
    await get('doctor/appointments', admin).expect(403);
    await get('admin/stats', doctor).expect(403);
  });

  it('shows a doctor only their own appointments', async () => {
    const mine = await get('doctor/appointments', doctor).expect(200);
    const theirs = await get('doctor/appointments', otherDoctor).expect(200);

    expect(mine.body).toMatchObject({ total: 2 });
    expect(theirs.body).toMatchObject({ total: 0 });
    expect(JSON.stringify(mine.body)).not.toContain('@');
  });

  it('returns a zero-filled doctor series', async () => {
    const response = await get('doctor/dashboard', doctor).expect(200);
    const body = response.body as { kpis: object; appointmentsPerDay: Series };

    expect(body.kpis).toMatchObject({ upcoming: 1, cancelledLast30Days: 0 });
    expect(body.appointmentsPerDay).toHaveLength(29);
    expect(total(body.appointmentsPerDay)).toBe(1);
  });

  it('returns admin statistics', async () => {
    const response = await get('admin/stats', admin).expect(200);
    const body = response.body as {
      usersByRole: Record<string, number>;
      appointmentsByStatus: Record<string, number>;
      appointmentsPerDay: Series;
    };

    expect(body.usersByRole.DOCTOR).toBe(2);
    expect(body.appointmentsByStatus).toMatchObject({
      CONFIRMED: 1,
      CANCELLED: 1,
      COMPLETED: 0,
    });
    expect(body.appointmentsPerDay).toHaveLength(30);
  });
});
