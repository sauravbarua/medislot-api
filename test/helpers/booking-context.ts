import { DateTime } from 'luxon';
import type { AppConfig } from '../../src/config/app.config.js';
import { BookingService } from '../../src/modules/appointments/booking.service.js';
import { AvailabilityService } from '../../src/modules/availability/availability.service.js';
import { daySlots } from '../../src/modules/availability/slot-grid.js';
import { insertDoctor, insertRules } from '../factories/data.factory.js';
import { startTestDatabase } from './test-database.js';

const ZONE = 'Europe/Paris';

export async function startBookingContext() {
  const database = await startTestDatabase();
  const { db } = database;
  const config = {
    timeZone: ZONE,
    bookingHorizonDays: 60,
    maxActiveAppointments: 3,
    cancellationCutoffHours: 2,
  } as AppConfig;
  const availability = new AvailabilityService(db);
  const booking = new BookingService(db, availability, config);

  const day = DateTime.now().setZone(ZONE).plus({ days: 7 });
  const date = day.toFormat('yyyy-MM-dd');
  const rule = { weekday: day.weekday, startTime: '09:00', endTime: '17:00' };

  return {
    ...database,
    availability,
    booking,
    date,
    slots: daySlots([rule], [], date, ZONE),
    doctor: async () => {
      const id = await insertDoctor(db);
      await insertRules(db, id, [rule]);
      return id;
    },
  };
}
