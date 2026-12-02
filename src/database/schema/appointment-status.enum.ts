import { pgEnum } from 'drizzle-orm/pg-core';

export const appointmentStatus = pgEnum('appointment_status', [
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
]);
