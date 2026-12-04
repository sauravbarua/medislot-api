import { DateTime } from 'luxon';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AvailabilityService } from '../../src/modules/availability/availability.service.js';
import { SlotsService } from '../../src/modules/doctors/slots.service.js';
import {
  insertAppointment,
  insertDoctor,
  moveToClosedClinic,
} from '../factories/data.factory.js';
import { startTestApp } from '../helpers/test-app.js';

const monday = '2027-01-04';

describe('doctor slots', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let availability: AvailabilityService;
  let slots: SlotsService;

  beforeAll(async () => {
    context = await startTestApp();
    availability = context.app.get(AvailabilityService);
    slots = context.app.get(SlotsService);
  });
  afterAll(() => context?.stop());

  async function doctorWithMondayRule() {
    const doctor = await insertDoctor(context.db);
    await availability.addRule(doctor, {
      weekday: 1,
      startTime: '09:00',
      endTime: '11:00',
    });
    return doctor;
  }

  const get = (path: string) => request(context.app.getHttpServer()).get(path);

  it('drops past slots and booked slots, but frees cancelled ones', async () => {
    const doctor = await doctorWithMondayRule();
    await insertAppointment(context.db, doctor, '2027-01-04T09:00:00Z', 'CONFIRMED');
    await insertAppointment(context.db, doctor, '2027-01-04T09:30:00Z', 'CANCELLED');

    // 09:10 in Paris, so the 09:00 slot is already past.
    const now = new Date('2027-01-04T08:10:00Z');

    await expect(slots.getFreeSlots(doctor, monday, monday, now)).resolves.toEqual([
      '2027-01-04T08:30:00.000Z',
      '2027-01-04T09:30:00.000Z',
    ]);
  });

  it('offers no slots at an inactive clinic', async () => {
    const doctor = await doctorWithMondayRule();
    await moveToClosedClinic(context.db, doctor);

    await expect(slots.getFreeSlots(doctor, monday, monday)).rejects.toMatchObject({
      code: 'DOCTOR_INACTIVE',
    });
  });

  it('answers publicly with ISO strings', async () => {
    const day = DateTime.now().setZone('Europe/Paris').plus({ days: 7 });
    const doctor = await insertDoctor(context.db);
    await availability.addRule(doctor, {
      weekday: day.weekday,
      startTime: '09:00',
      endTime: '10:00',
    });
    const date = day.toFormat('yyyy-MM-dd');

    const response = await get(
      `/api/v1/doctors/${doctor}/slots?from=${date}&to=${date}`,
    ).expect(200);

    expect(response.body).toHaveLength(2);
  });

  it.each([
    ['from=2027-01-04&to=2027-01-18'],
    ['from=2027-01-05&to=2027-01-04'],
    ['from=04/01/2027&to=2027-01-04'],
  ])('rejects the range %s', async (query) => {
    const doctor = await doctorWithMondayRule();

    const response = await get(`/api/v1/doctors/${doctor}/slots?${query}`).expect(400);

    expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it.each([[{ active: false }], [{ banned: true }]])(
    'refuses an unavailable doctor %o',
    async (options) => {
      const doctor = await insertDoctor(context.db, options);

      const response = await get(
        `/api/v1/doctors/${doctor}/slots?from=${monday}&to=${monday}`,
      ).expect(409);

      expect(response.body).toMatchObject({ code: 'DOCTOR_INACTIVE' });
    },
  );

  it('answers 404 for an unknown doctor', async () => {
    await get(
      `/api/v1/doctors/00000000-0000-4000-8000-0000000000ff/slots?from=${monday}&to=${monday}`,
    ).expect(404);
  });
});
