import { DateTime } from 'luxon';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { daySlots } from '../../src/modules/availability/slot-grid.js';
import { insertDoctor, insertRules } from '../factories/data.factory.js';
import { createAuthHelpers } from '../helpers/auth.js';
import { startTestApp } from '../helpers/test-app.js';

const ZONE = 'Europe/Paris';

// Kept alone in this file: it uses the whole booking throttle (20 per minute).
describe('POST /appointments concurrency', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;

  beforeAll(async () => {
    context = await startTestApp();
  });
  afterAll(() => context?.stop());

  it('gives one slot to exactly one of 20 patients', async () => {
    const auth = createAuthHelpers(context.app);
    const day = DateTime.now().setZone(ZONE).plus({ days: 7 });
    const rule = { weekday: day.weekday, startTime: '09:00', endTime: '10:00' };
    const doctorId = await insertDoctor(context.db);
    await insertRules(context.db, doctorId, [rule]);
    const [slot] = daySlots([rule], [], day.toFormat('yyyy-MM-dd'), ZONE);
    const headers = await Promise.all(
      Array.from({ length: 20 }, async () =>
        auth.authHeaders(await auth.createTestUser('PATIENT')),
      ),
    );
    const server = context.app.getHttpServer();
    if (!server.listening) await new Promise<void>((done) => server.listen(0, done));

    const responses = await Promise.all(
      headers.map((header) =>
        request(server)
          .post('/api/v1/appointments')
          .set(header)
          .send({ doctorId, startsAt: slot.toISOString() }),
      ),
    );

    const results = responses.map((response) =>
      response.status === 201
        ? '201'
        : `${response.status} ${(response.body as { code: string }).code}`,
    );
    expect(results.sort()).toEqual([
      '201',
      ...Array.from({ length: 19 }, () => '409 SLOT_TAKEN'),
    ]);
  });
});
