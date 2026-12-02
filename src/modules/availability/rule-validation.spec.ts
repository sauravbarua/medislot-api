import { describe, expect, it } from 'vitest';
import { assertValidRule, assertValidTimeOff } from './rule-validation.js';

const existing = [{ weekday: 1, startTime: '09:00:00', endTime: '12:00:00' }];

describe('assertValidRule', () => {
  it('accepts an adjacent rule', () => {
    expect(() =>
      assertValidRule({ weekday: 1, startTime: '12:00', endTime: '14:00' }, existing),
    ).not.toThrow();
  });

  it.each([
    [8, '09:00', '10:00', /weekday/],
    [2, '9h', '10:00', /HH:MM/],
    [2, '09:15', '10:00', /multiples/],
    [2, '05:30', '07:00', /06:00/],
    [2, '21:00', '22:30', /06:00/],
    [2, '10:00', '10:00', /before/],
    [1, '11:30', '13:00', /overlaps/],
  ])('rejects weekday %i from %s to %s', (weekday, startTime, endTime, message) => {
    expect(() => assertValidRule({ weekday, startTime, endTime }, existing)).toThrow(
      message,
    );
  });
});

describe('assertValidTimeOff', () => {
  const base = { date: '2027-01-04', reason: 'Congé' };

  it('requires both times or neither, in order', () => {
    expect(() =>
      assertValidTimeOff({ ...base, startTime: null, endTime: null }),
    ).not.toThrow();
    expect(() =>
      assertValidTimeOff({ ...base, startTime: '09:00', endTime: null }),
    ).toThrow(/both/);
    expect(() =>
      assertValidTimeOff({ ...base, startTime: '10:00', endTime: '09:00' }),
    ).toThrow(/startTime/);
  });
});
