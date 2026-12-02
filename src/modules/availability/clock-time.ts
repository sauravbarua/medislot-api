const CLOCK_TIME = /^([01]\d|2[0-3]):([0-5]\d)(:00)?$/;

/** Minutes since midnight for "HH:MM" or "HH:MM:00"; NaN when invalid. */
export function toMinutes(time: string): number {
  const match = CLOCK_TIME.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : Number.NaN;
}
