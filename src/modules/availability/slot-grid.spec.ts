import { describe, expect, it } from 'vitest';
import { isInBookingWindow } from './booking-window.js';
import { daySlots } from './slot-grid.js';

const ZONE = 'Europe/Paris';
const monday = '2027-01-04';
const rule = (weekday: number, startTime: string, endTime: string) => ({
  weekday,
  startTime,
  endTime,
});
const iso = (slots: Date[]) => slots.map((slot) => slot.toISOString());

describe('daySlots', () => {
  it('cuts a rule into slots that fit fully inside it', () => {
    expect(iso(daySlots([rule(1, '09:00', '10:00')], [], monday, ZONE))).toEqual([
      '2027-01-04T08:00:00.000Z',
      '2027-01-04T08:30:00.000Z',
    ]);
  });

  it('ignores rules for other weekdays', () => {
    expect(daySlots([rule(2, '09:00', '10:00')], [], monday, ZONE)).toEqual([]);
  });

  it.each([
    ['2027-03-27', 6, '05:00', '05:30'],
    ['2027-03-28', 7, '04:00', '04:30'],
    ['2027-10-30', 6, '04:00', '04:30'],
    ['2027-10-31', 7, '05:00', '05:30'],
  ])('uses the Paris offset around DST on %s', (date, weekday, first, second) => {
    const slots = daySlots([rule(weekday, '06:00', '07:00')], [], date, ZONE);

    expect(iso(slots)).toEqual([`${date}T${first}:00.000Z`, `${date}T${second}:00.000Z`]);
  });

  it('removes every slot on a whole day off', () => {
    const off = [{ date: monday, startTime: null, endTime: null }];

    expect(daySlots([rule(1, '09:00', '12:00')], off, monday, ZONE)).toEqual([]);
  });

  it('removes only the slots a partial day off overlaps', () => {
    const off = [{ date: monday, startTime: '09:15', endTime: '09:45' }];

    expect(iso(daySlots([rule(1, '09:00', '10:30')], off, monday, ZONE))).toEqual([
      '2027-01-04T09:00:00.000Z',
    ]);
  });
});

describe('isInBookingWindow', () => {
  const now = new Date('2027-01-04T08:00:00Z');

  it.each([
    ['2027-01-04T08:00:00Z', false],
    ['2027-01-04T08:30:00Z', true],
    ['2027-03-05T08:00:00Z', true],
    ['2027-03-05T08:30:00Z', false],
  ])('%s is bookable: %s', (startsAt, expected) => {
    expect(isInBookingWindow(new Date(startsAt), now, 60, ZONE)).toBe(expected);
  });
});
