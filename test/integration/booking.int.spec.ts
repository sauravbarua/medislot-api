import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  insertAppointment,
  insertDoctor,
  insertException,
  insertUser,
  moveToClosedClinic,
} from '../factories/data.factory.js';
import { startBookingContext } from '../helpers/booking-context.js';

const HALF_HOUR = 30 * 60_000;

describe('BookingService', () => {
  let context: Awaited<ReturnType<typeof startBookingContext>>;

  beforeAll(async () => {
    context = await startBookingContext();
  });
  afterAll(() => context?.stop());

  const rejectsWith = (promise: Promise<unknown>, code: string) =>
    expect(promise).rejects.toMatchObject({ code });

  it('confirms instantly and returns the same booking on a retry', async () => {
    const patient = await insertUser(context.db);
    const doctor = await context.doctor();

    const first = await context.booking.book(patient, doctor, context.slots[0], 'Note');
    const retry = await context.booking.book(patient, doctor, context.slots[0]);

    expect(first).toMatchObject({ created: true, appointment: { status: 'CONFIRMED' } });
    expect(retry).toMatchObject({
      created: false,
      appointment: { id: first.appointment.id },
    });
  });

  it('keeps retries idempotent for a patient at the cap', async () => {
    const patient = await insertUser(context.db);
    const doctor = await context.doctor();
    for (const slot of context.slots.slice(0, 3)) {
      await context.booking.book(patient, doctor, slot);
    }

    await expect(
      context.booking.book(patient, doctor, context.slots[0]),
    ).resolves.toMatchObject({ created: false });
    await rejectsWith(
      context.booking.book(patient, doctor, context.slots[3]),
      'TOO_MANY_ACTIVE_APPOINTMENTS',
    );
  });

  it('rejects a time that is not an offered slot', async () => {
    const patient = await insertUser(context.db);
    const doctor = await context.doctor();
    const first = context.slots[0].getTime();

    for (const time of [first + 60_000, first - HALF_HOUR, Date.now() - HALF_HOUR]) {
      await rejectsWith(
        context.booking.book(patient, doctor, new Date(time)),
        'SLOT_NOT_AVAILABLE',
      );
    }
  });

  it('rejects a date beyond the horizon', async () => {
    const patient = await insertUser(context.db);
    const doctor = await context.doctor();
    const farAway = new Date(context.slots[0].getTime() + 70 * 86_400_000);

    await rejectsWith(
      context.booking.book(patient, doctor, farAway),
      'OUTSIDE_BOOKING_HORIZON',
    );
  });

  it('rejects a day off', async () => {
    const patient = await insertUser(context.db);
    const doctor = await context.doctor();
    await insertException(context.db, doctor, context.date);

    await rejectsWith(
      context.booking.book(patient, doctor, context.slots[0]),
      'SLOT_NOT_AVAILABLE',
    );
  });

  it('rejects a doctor at an inactive clinic', async () => {
    const patient = await insertUser(context.db);
    const doctor = await context.doctor();
    await moveToClosedClinic(context.db, doctor);

    await rejectsWith(
      context.booking.book(patient, doctor, context.slots[0]),
      'DOCTOR_INACTIVE',
    );
  });

  it.each([
    [{ emailVerified: false }, 'EMAIL_NOT_VERIFIED'],
    [{ banned: true }, 'ACCOUNT_DISABLED'],
    [{ role: 'ADMIN' as const }, 'FORBIDDEN'],
  ])('refuses the patient %o', async (options, code) => {
    const patient = await insertUser(context.db, options);
    const doctor = await context.doctor();

    await rejectsWith(context.booking.book(patient, doctor, context.slots[0]), code);
  });

  it.each([[{ active: false }], [{ banned: true }]])(
    'refuses the doctor %o',
    async (options) => {
      const patient = await insertUser(context.db);
      const doctor = await insertDoctor(context.db, options);

      await rejectsWith(
        context.booking.book(patient, doctor, context.slots[0]),
        'DOCTOR_INACTIVE',
      );
    },
  );

  it('cancels, frees the slot and refuses a second cancel', async () => {
    const patient = await insertUser(context.db);
    const other = await insertUser(context.db);
    const doctor = await context.doctor();
    const { appointment } = await context.booking.book(patient, doctor, context.slots[0]);

    await rejectsWith(context.booking.cancel(other, appointment.id), 'NOT_FOUND');
    await expect(context.booking.cancel(patient, appointment.id)).resolves.toMatchObject({
      status: 'CANCELLED',
    });
    await rejectsWith(
      context.booking.cancel(patient, appointment.id),
      'ALREADY_CANCELLED',
    );
    await expect(
      context.booking.book(other, doctor, context.slots[0]),
    ).resolves.toMatchObject({ created: true });
  });

  it('refuses to cancel inside the cutoff', async () => {
    const patient = await insertUser(context.db);
    const doctor = await context.doctor();
    // The next half hour that is at least one hour away: always under two hours.
    const soon = new Date(
      Math.ceil((Date.now() + 2 * HALF_HOUR) / HALF_HOUR) * HALF_HOUR,
    );
    const id = await insertAppointment(
      context.db,
      doctor,
      soon.toISOString(),
      'CONFIRMED',
      patient,
    );

    await rejectsWith(context.booking.cancel(patient, id), 'CANCELLATION_TOO_LATE');
  });

  it('lists only the patient’s own appointments, newest first', async () => {
    const patient = await insertUser(context.db);
    const doctor = await context.doctor();
    await context.booking.book(patient, doctor, context.slots[0]);
    await context.booking.book(patient, doctor, context.slots[1]);

    const page = await context.booking.list(patient, 1, 1);

    expect(page).toMatchObject({ page: 1, pageSize: 1, total: 2 });
    expect(page.items.map((item) => item.startsAt)).toEqual([context.slots[1]]);
  });
});
