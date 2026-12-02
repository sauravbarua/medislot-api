import { DateTime } from 'luxon';

/** In the future, and no later than `horizonDays` calendar days from now. */
export function isInBookingWindow(
  startsAt: Date,
  now: Date,
  horizonDays: number,
  zone: string,
): boolean {
  const limit = DateTime.fromJSDate(now, { zone }).plus({ days: horizonDays });
  return startsAt.getTime() > now.getTime() && startsAt.getTime() <= limit.toMillis();
}
