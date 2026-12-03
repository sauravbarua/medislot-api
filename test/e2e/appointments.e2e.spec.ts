import { getQueueToken } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { DateTime } from 'luxon';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { QUEUES } from '../../src/infrastructure/queues/queue-names.js';
import { daySlots } from '../../src/modules/availability/slot-grid.js';
import { insertDoctor, insertRules } from '../factories/data.factory.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

const URL = '/api/v1/appointments';
const ZONE = 'Europe/Paris';

const day = DateTime.now().setZone(ZONE).plus({ days: 7 });
const rule = { weekday: day.weekday, startTime: '09:00', endTime: '12:00' };
const slots = daySlots([rule], [], day.toFormat('yyyy-MM-dd'), ZONE).map((slot) =>
  slot.toISOString(),
);

describe('appointment endpoints', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let auth: ReturnType<typeof createAuthHelpers>;

  beforeAll(async () => {
    context = await startTestApp();
    auth = createAuthHelpers(context.app);
  });
  afterAll(() => context?.stop());

  const http = () => request(context.app.getHttpServer());
  const patient = async () => auth.authHeaders(await auth.createTestUser('PATIENT'));
  const doctor = async () => {
    const id = await insertDoctor(context.db);
    await insertRules(context.db, id, [rule]);
    return id;
  };
  const job = (queue: string, id: string) =>
    context.app.get<Queue>(getQueueToken(queue), { strict: false }).getJob(id);

  it('is reserved to patients', async () => {
    await http().get(URL).expect(401);
    const headers = await auth.authHeaders(await auth.createTestUser('DOCTOR'));
    await http().get(URL).set(headers).expect(403);
  });

  it('validates the body', async () => {
    await http()
      .post(URL)
      .set(await patient())
      .send({ doctorId: 'x', startsAt: 'tomorrow' })
      .expect(400);
  });

  it('books, retries, reads and cancels, queueing the emails', async () => {
    const headers = await patient();
    const body = { doctorId: await doctor(), startsAt: slots[0] };

    const created = await http().post(URL).set(headers).send(body).expect(201);
    const { id } = created.body as { id: string };
    await http().post(URL).set(headers).send(body).expect(200);
    await expect(job(QUEUES.email, `confirmation-${id}`)).resolves.toBeDefined();
    await expect(job(QUEUES.reminders, `reminder-${id}`)).resolves.toBeDefined();

    const list = await http().get(URL).set(headers).expect(200);
    expect(list.body).toMatchObject({ total: 1, items: [{ id, status: 'CONFIRMED' }] });
    await http().get(`${URL}/${id}`).set(headers).expect(200);

    await http()
      .get(`${URL}/${id}`)
      .set(await patient())
      .expect(404);
    await http()
      .post(`${URL}/${id}/cancel`)
      .set(await patient())
      .expect(404);

    const cancelled = await http().post(`${URL}/${id}/cancel`).set(headers).expect(200);
    expect(cancelled.body).toMatchObject({ status: 'CANCELLED' });
    await expect(job(QUEUES.reminders, `reminder-${id}`)).resolves.toBeUndefined();
    await expect(job(QUEUES.email, `cancellation-${id}`)).resolves.toBeDefined();
    await http().post(`${URL}/${id}/cancel`).set(headers).expect(409);
  });
});
