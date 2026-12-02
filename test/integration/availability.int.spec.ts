import { setTimeout as sleep } from 'node:timers/promises';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { doctorProfiles } from '../../src/database/schema/index.js';
import { AvailabilityService } from '../../src/modules/availability/availability.service.js';
import { insertDoctor } from '../fixtures/doctor.fixtures.js';
import { startTestApp } from '../helpers/test-app.js';

const morning = { weekday: 1, startTime: '09:00', endTime: '12:00' };

describe('AvailabilityService', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let service: AvailabilityService;

  beforeAll(async () => {
    context = await startTestApp();
    service = context.app.get(AvailabilityService);
  });
  afterAll(() => context?.stop());

  it('adds, lists and removes a rule', async () => {
    const doctor = await insertDoctor(context.db);
    const rule = await service.addRule(doctor, morning);

    await expect(service.listRules(doctor)).resolves.toHaveLength(1);
    await service.removeRule(doctor, rule.id);
    await expect(service.listRules(doctor)).resolves.toEqual([]);
  });

  it('does not let one doctor remove another doctor’s day off', async () => {
    const owner = await insertDoctor(context.db);
    const other = await insertDoctor(context.db);
    const timeOff = await service.addException(owner, {
      date: '2027-01-04',
      startTime: null,
      endTime: null,
      reason: 'Congé',
    });

    await expect(service.removeException(other, timeOff.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('accepts only one of two parallel overlapping rules', async () => {
    const doctor = await insertDoctor(context.db);

    const results = await Promise.allSettled([
      service.addRule(doctor, morning),
      service.addRule(doctor, morning),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
  });

  it('waits while the doctor row is share-locked', async () => {
    const doctor = await insertDoctor(context.db);
    const locked = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const holder = context.db.transaction(async (tx) => {
      await tx
        .select()
        .from(doctorProfiles)
        .where(eq(doctorProfiles.id, doctor))
        .for('share');
      locked.resolve();
      await release.promise;
    });
    await locked.promise;

    let written = false;
    const write = service.addRule(doctor, morning).then(() => {
      written = true;
    });
    await sleep(300);
    expect(written).toBe(false);

    release.resolve();
    await Promise.all([holder, write]);
    expect(written).toBe(true);
  });
});
