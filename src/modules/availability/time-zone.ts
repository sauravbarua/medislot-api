import { DateTime } from 'luxon';

/** Every calendar date from `from` to `to`, both included. */
export function datesBetween(from: string, to: string): string[] {
  const last = DateTime.fromISO(to, { zone: 'utc' }).toMillis();
  const dates: string[] = [];
  for (
    let day = DateTime.fromISO(from, { zone: 'utc' });
    day.toMillis() <= last;
    day = day.plus({ days: 1 })
  ) {
    dates.push(day.toFormat('yyyy-MM-dd'));
  }
  return dates;
}

/** ISO weekday: 1 is Monday, 7 is Sunday. */
export function isoWeekday(date: string): number {
  return DateTime.fromISO(date, { zone: 'utc' }).weekday;
}

/** The instant at which the wall clock in `zone` shows this date and time. */
export function zonedInstant(date: string, minutes: number, zone: string): Date {
  return DateTime.fromISO(date, { zone })
    .set({ hour: Math.floor(minutes / 60), minute: minutes % 60 })
    .toJSDate();
}
