import { toMinutes } from './clock-time.js';
import { isoWeekday, zonedInstant } from './time-zone.js';

export const SLOT_MINUTES = 30;

export interface WeeklyRule {
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface TimeOff {
  date: string;
  startTime: string | null;
  endTime: string | null;
}

/**
 * The start of every slot a doctor offers on one local date.
 * Booking uses this too, so the slot list and the booking check cannot disagree.
 */
export function daySlots(
  rules: WeeklyRule[],
  timeOff: TimeOff[],
  date: string,
  zone: string,
): Date[] {
  const weekday = isoWeekday(date);
  const blocked = timeOff.filter((entry) => entry.date === date);
  const starts: number[] = [];

  for (const rule of rules.filter((candidate) => candidate.weekday === weekday)) {
    const end = toMinutes(rule.endTime);
    for (
      let start = toMinutes(rule.startTime);
      start + SLOT_MINUTES <= end;
      start += SLOT_MINUTES
    ) {
      const isBlocked = blocked.some(
        (entry) =>
          entry.startTime === null ||
          entry.endTime === null ||
          (start < toMinutes(entry.endTime) &&
            start + SLOT_MINUTES > toMinutes(entry.startTime)),
      );
      if (!isBlocked) starts.push(start);
    }
  }

  return starts.sort((a, b) => a - b).map((start) => zonedInstant(date, start, zone));
}
