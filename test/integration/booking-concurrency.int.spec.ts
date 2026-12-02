import { setTimeout as sleep } from 'node:timers/promises';
import { and, eq, ne, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { appointments } from '../../src/database/schema/index.js';
import { insertUser } from '../factories/data.factory.js';
import { startBookingContext } from '../helpers/booking-context.js';

// Test-only switches: they are not application configuration.
const RUNS = Number(process.env.CONCURRENCY_RUNS ?? 1);
const WITHOUT_INDEX = process.env.PROVE_WITHOUT_INDEX === 'true';
const race = { repeats: RUNS - 1, timeout: 60_000 };

function report(summary: string) {
  console.log(`[race] ${expect.getState().currentTestName}: ${summary}`);
}

function outcomes(results: PromiseSettledResult<unknown>[]) {
  const codes = results.map((result) =>
    result.status === 'fulfilled' ? 'OK' : (result.reason as { code: string }).code,
  );

  report(`${codes.length} calls`);
  codes.forEach((code, index) => {
    const step = String(index + 1).padStart(2, '0');
    console.log(`  call ${step}  ${code === 'OK' ? '✅ OK' : `❌ NOT OK  ${code}`}`);
  });

  return codes.sort();
}

describe('booking concurrency', () => {
  let context: Awaited<ReturnType<typeof startBookingContext>>;

  beforeAll(async () => {
    context = await startBookingContext();
    if (WITHOUT_INDEX) {
      await context.db.execute(sql`drop index appointments_doctor_slot_active_uq`);
    }
  });
  afterAll(() => context?.stop());

  const patients = (size: number) =>
    Promise.all(Array.from({ length: size }, () => insertUser(context.db)));

  const activeAt = (doctor: string, startsAt: Date) =>
    context.db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.doctorProfileId, doctor),
          eq(appointments.startsAt, startsAt),
          ne(appointments.status, 'CANCELLED'),
        ),
      );

  it('has enough connections for real parallelism', () => {
    expect(context.db.$client.options.max).toBeGreaterThanOrEqual(20);
  });

  it('gives one slot to exactly one of 20 patients', race, async () => {
    const doctor = await context.doctor();
    const ids = await patients(20);

    const results = await Promise.allSettled(
      ids.map((id) => context.booking.book(id, doctor, context.slots[0])),
    );

    expect(outcomes(results)).toEqual([
      'OK',
      ...Array.from({ length: 19 }, () => 'SLOT_TAKEN'),
    ]);
  });

  it('creates one appointment for parallel retries', race, async () => {
    const doctor = await context.doctor();
    const [patient] = await patients(1);

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        context.booking.book(patient, doctor, context.slots[0]),
      ),
    );

    report(`${results.length} calls`);
    results.forEach((result, index) => {
      const step = String(index + 1).padStart(2, '0');
      const action = result.created ? 'created' : 'returned existing';
      console.log(`  call ${step}  ✅ OK  ${action} ${result.appointment.id}`);
    });
    expect(results.filter((result) => result.created)).toHaveLength(1);
    expect(new Set(results.map((result) => result.appointment.id)).size).toBe(1);
  });

  it('refuses two doctors at the same time', race, async () => {
    const doctors = [await context.doctor(), await context.doctor()];
    const [patient] = await patients(1);

    const results = await Promise.allSettled(
      doctors.map((doctor) => context.booking.book(patient, doctor, context.slots[0])),
    );

    expect(outcomes(results)).toEqual(['OK', 'PATIENT_ALREADY_BOOKED_AT_THIS_TIME']);
  });

  it('never exceeds the cap of 3', race, async () => {
    const doctor = await context.doctor();
    const [patient] = await patients(1);

    const results = await Promise.allSettled(
      context.slots
        .slice(0, 8)
        .map((slot) => context.booking.book(patient, doctor, slot)),
    );

    expect(outcomes(results)).toEqual([
      'OK',
      'OK',
      'OK',
      ...Array.from({ length: 5 }, () => 'TOO_MANY_ACTIVE_APPOINTMENTS'),
    ]);
  });

  it('cancels once when cancelled twice in parallel', race, async () => {
    const doctor = await context.doctor();
    const [patient] = await patients(1);
    const { appointment } = await context.booking.book(patient, doctor, context.slots[0]);

    const results = await Promise.allSettled([
      context.booking.cancel(patient, appointment.id),
      context.booking.cancel(patient, appointment.id),
    ]);

    expect(outcomes(results)).toEqual(['ALREADY_CANCELLED', 'OK']);
  });

  it('stays consistent when a cancel races a booking', race, async () => {
    const doctor = await context.doctor();
    const [owner, other] = await patients(2);
    const { appointment } = await context.booking.book(owner, doctor, context.slots[0]);

    const [cancelled, booked] = await Promise.allSettled([
      context.booking.cancel(owner, appointment.id),
      context.booking.book(other, doctor, context.slots[0]),
    ]);

    outcomes([cancelled, booked]);
    expect(cancelled.status).toBe('fulfilled');
    if (booked.status === 'rejected') {
      expect(booked.reason).toMatchObject({ code: 'SLOT_TAKEN' });
      await context.booking.book(other, doctor, context.slots[0]);
    }
    await expect(activeAt(doctor, context.slots[0])).resolves.toHaveLength(1);
  });

  it('makes a booking wait for a day-off edit', race, async () => {
    const doctor = await context.doctor();
    const [patient] = await patients(1);
    const blocked = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    // Pauses AvailabilityService after it locked the doctor, before its insert.
    const blocker = context.db.transaction(async (tx) => {
      await tx.execute(sql`lock table availability_exceptions in share mode`);
      blocked.resolve();
      await release.promise;
    });
    await blocked.promise;

    const dayOff = context.availability.addException(doctor, {
      date: context.date,
      startTime: null,
      endTime: null,
      reason: 'Congé',
    });
    await sleep(200);
    let settled = false;
    const booking = Promise.allSettled([
      context.booking.book(patient, doctor, context.slots[0]),
    ]).finally(() => {
      settled = true;
    });
    await sleep(300);
    const settledWhileEditing = settled;
    release.resolve();

    await Promise.all([blocker, dayOff]);
    expect(settledWhileEditing).toBe(false);
    expect(outcomes(await booking)).toEqual(['SLOT_NOT_AVAILABLE']);
  });
});
