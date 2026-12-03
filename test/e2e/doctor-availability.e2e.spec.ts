import { eq } from 'drizzle-orm';
import { DateTime } from 'luxon';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { appointments } from '../../src/database/schema/index.js';
import { insertAppointment, insertDoctor } from '../factories/data.factory.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

const RULES = '/api/v1/doctor/availability/rules';
const EXCEPTIONS = '/api/v1/doctor/availability/exceptions';

const day = DateTime.now().setZone('Europe/Paris').plus({ days: 7 });
const date = day.toFormat('yyyy-MM-dd');
const rule = { weekday: day.weekday, startTime: '09:00', endTime: '12:00' };
const dayOff = { date, reason: 'Congé' };

describe('doctor availability', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let auth: ReturnType<typeof createAuthHelpers>;

  beforeAll(async () => {
    context = await startTestApp();
    auth = createAuthHelpers(context.app);
  });
  afterAll(() => context?.stop());

  const http = () => request(context.app.getHttpServer());

  const doctor = async () => {
    const user = await auth.createTestUser('DOCTOR');
    const profileId = await insertDoctor(context.db, { userId: user.id });
    return { profileId, headers: await auth.authHeaders(user) };
  };

  const create = async (
    path: string,
    headers: { Authorization: string },
    body: object,
  ) => {
    const response = await http().post(path).set(headers).send(body).expect(201);
    return (response.body as { id: string }).id;
  };

  const slots = async (profileId: string) => {
    const response = await http()
      .get(`/api/v1/doctors/${profileId}/slots?from=${date}&to=${date}`)
      .expect(200);
    return JSON.stringify(response.body);
  };

  it('is reserved to doctors', async () => {
    await http().get(RULES).expect(401);

    for (const role of ['PATIENT', 'ADMIN'] as const) {
      const headers = await auth.authHeaders(await auth.createTestUser(role));
      await http().get(RULES).set(headers).expect(403);
      await http().post(EXCEPTIONS).set(headers).send(dayOff).expect(403);
    }
  });

  it('creates, lists, updates and deletes a rule', async () => {
    const { headers } = await doctor();
    const id = await create(RULES, headers, rule);

    const list = await http().get(RULES).set(headers).expect(200);
    expect(list.body).toEqual([{ id, ...rule }]);

    const updated = await http()
      .put(`${RULES}/${id}`)
      .set(headers)
      .send({ ...rule, endTime: '13:00' })
      .expect(200);
    expect(updated.body).toMatchObject({ endTime: '13:00' });

    await http().delete(`${RULES}/${id}`).set(headers).expect(204);
    await http().delete(`${RULES}/${id}`).set(headers).expect(404);
  });

  it.each([
    ['an overlap', rule],
    ['a time off the grid', { ...rule, startTime: '13:15', endTime: '14:00' }],
    ['an end before the start', { ...rule, startTime: '15:00', endTime: '14:00' }],
    ['an unknown weekday', { ...rule, weekday: 8 }],
  ])('rejects %s', async (_label, body) => {
    const { headers } = await doctor();
    await create(RULES, headers, rule);

    const response = await http().post(RULES).set(headers).send(body);

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
  });

  it('hides another doctor’s rules and days off', async () => {
    const owner = await doctor();
    const other = await doctor();
    const ruleId = await create(RULES, owner.headers, rule);
    const offId = await create(EXCEPTIONS, owner.headers, dayOff);

    await http().put(`${RULES}/${ruleId}`).set(other.headers).send(rule).expect(404);
    await http().delete(`${RULES}/${ruleId}`).set(other.headers).expect(404);
    await http()
      .put(`${EXCEPTIONS}/${offId}`)
      .set(other.headers)
      .send(dayOff)
      .expect(404);
    await http().delete(`${EXCEPTIONS}/${offId}`).set(other.headers).expect(404);
  });

  it('removes slots with a day off and restores them afterwards', async () => {
    const { profileId, headers } = await doctor();
    await create(RULES, headers, rule);
    expect(await slots(profileId)).toContain(`${date}T`);

    const id = await create(EXCEPTIONS, headers, dayOff);
    expect(await slots(profileId)).not.toContain(`${date}T`);

    const list = await http()
      .get(`${EXCEPTIONS}?from=${date}&to=${date}`)
      .set(headers)
      .expect(200);
    expect(list.body).toEqual([{ id, ...dayOff, startTime: null, endTime: null }]);

    await http()
      .put(`${EXCEPTIONS}/${id}`)
      .set(headers)
      .send({ ...dayOff, startTime: '09:00', endTime: '10:00' })
      .expect(200);
    expect(await slots(profileId)).toContain(`${date}T`);

    await http().delete(`${EXCEPTIONS}/${id}`).set(headers).expect(204);
  });

  it('rejects half a time range and a reversed query', async () => {
    const { headers } = await doctor();

    await http()
      .post(EXCEPTIONS)
      .set(headers)
      .send({ ...dayOff, startTime: '09:00' })
      .expect(400);
    await http().get(`${EXCEPTIONS}?from=${date}&to=2000-01-01`).set(headers).expect(400);
  });

  it('never cancels existing appointments', async () => {
    const { profileId, headers } = await doctor();
    const ruleId = await create(RULES, headers, rule);
    const startsAt = day.set({ hour: 9, minute: 0, second: 0, millisecond: 0 });
    const appointmentId = await insertAppointment(
      context.db,
      profileId,
      startsAt.toUTC().toISO() ?? '',
      'CONFIRMED',
    );

    await create(EXCEPTIONS, headers, dayOff);
    await http().delete(`${RULES}/${ruleId}`).set(headers).expect(204);

    const [appointment] = await context.db
      .select()
      .from(appointments)
      .where(eq(appointments.id, appointmentId));
    expect(appointment.status).toBe('CONFIRMED');
  });
});
