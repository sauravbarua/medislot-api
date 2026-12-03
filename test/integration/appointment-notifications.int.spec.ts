import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppConfig } from '../../src/config/app.config.js';
import { appointments } from '../../src/database/schema/index.js';
import type { MailService } from '../../src/infrastructure/mail/mail.service.js';
import { ReminderQueue } from '../../src/infrastructure/queues/reminder.queue.js';
import { AppointmentMailer } from '../../src/modules/notifications/appointment-mailer.service.js';
import { AppointmentNotifications } from '../../src/modules/notifications/appointment-notifications.service.js';
import { HousekeepingService } from '../../src/modules/notifications/housekeeping.service.js';
import { insertAppointment, insertDoctor } from '../factories/data.factory.js';
import { startTestApp } from '../helpers/test-app.js';

const HALF_HOUR = 30 * 60_000;
const fromNow = (hours: number) =>
  new Date(
    Math.ceil((Date.now() + hours * 3_600_000) / HALF_HOUR) * HALF_HOUR,
  ).toISOString();

describe('appointment notifications', () => {
  let context: Awaited<ReturnType<typeof startTestApp>>;
  let doctorId: string;

  beforeAll(async () => {
    context = await startTestApp();
    doctorId = await insertDoctor(context.db);
  });
  afterAll(() => context?.stop());

  const get = <T>(type: new (...args: never[]) => T) =>
    context.app.get<T>(type, { strict: false });
  const find = async (id: string) => {
    const [row] = await context.db
      .select()
      .from(appointments)
      .where(eq(appointments.id, id));
    return row;
  };

  it('sends each email once and only for the right status', async () => {
    const send = vi.fn();
    const mailer = new AppointmentMailer(
      context.db,
      { send } as unknown as MailService,
      get(AppConfig),
    );
    const id = await insertAppointment(context.db, doctorId, fromNow(48), 'CONFIRMED');
    const confirmation = {
      template: 'appointment-confirmation',
      appointmentId: id,
    } as const;

    await mailer.send(confirmation);
    await mailer.send(confirmation);
    await mailer.send({ template: 'appointment-cancellation', appointmentId: id });

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        url: `http://localhost:3000/patient/appointments/${id}`,
      }),
    );
    expect((await find(id)).confirmationEmailSentAt).not.toBeNull();

    await context.db
      .update(appointments)
      .set({ status: 'CANCELLED' })
      .where(eq(appointments.id, id));
    await mailer.send({ template: 'appointment-reminder', appointmentId: id });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('completes past appointments and requeues missing emails', async () => {
    const notifications = get(AppointmentNotifications);
    const reminders = get(ReminderQueue);
    const confirm = vi.spyOn(notifications, 'sendConfirmation');
    const remind = vi.spyOn(reminders, 'add');
    const past = await insertAppointment(context.db, doctorId, fromNow(-24), 'CONFIRMED');
    const soon = await insertAppointment(context.db, doctorId, fromNow(72), 'CONFIRMED');
    await context.db
      .update(appointments)
      .set({ createdAt: new Date(Date.now() - 3_600_000) })
      .where(eq(appointments.id, soon));

    await new HousekeepingService(
      context.db,
      get(AppConfig),
      notifications,
      reminders,
    ).sweep();

    expect((await find(past)).status).toBe('COMPLETED');
    expect(confirm).toHaveBeenCalledWith(soon);
    expect(remind).toHaveBeenCalledWith(soon, expect.any(Number));
    expect(confirm).not.toHaveBeenCalledWith(past);
  });
});
