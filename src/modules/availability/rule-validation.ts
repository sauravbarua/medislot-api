import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { toMinutes } from './clock-time.js';
import { SLOT_MINUTES, type TimeOff, type WeeklyRule } from './slot-grid.js';

const DAY_START = 6 * 60;
const DAY_END = 22 * 60;

function invalid(message: string): AppError {
  return new AppError(400, ERROR_CODES.VALIDATION_ERROR, message);
}

export function assertValidRule(rule: WeeklyRule, others: WeeklyRule[]): void {
  const start = toMinutes(rule.startTime);
  const end = toMinutes(rule.endTime);

  if (!Number.isInteger(rule.weekday) || rule.weekday < 1 || rule.weekday > 7) {
    throw invalid('weekday must be between 1 and 7');
  }
  if (Number.isNaN(start) || Number.isNaN(end)) {
    throw invalid('times must use the HH:MM format');
  }
  if (start % SLOT_MINUTES !== 0 || end % SLOT_MINUTES !== 0) {
    throw invalid('times must be multiples of 30 minutes');
  }
  if (start < DAY_START || end > DAY_END) {
    throw invalid('times must be within 06:00 and 22:00');
  }
  if (start >= end) throw invalid('startTime must be before endTime');

  const overlaps = others.some(
    (other) =>
      other.weekday === rule.weekday &&
      start < toMinutes(other.endTime) &&
      end > toMinutes(other.startTime),
  );
  if (overlaps) throw invalid('rule overlaps an existing rule');
}

export function assertValidTimeOff(timeOff: TimeOff & { reason: string }): void {
  const { startTime, endTime, reason } = timeOff;

  if (!reason.trim()) throw invalid('reason is required');
  if (startTime === null && endTime === null) return;
  if (startTime === null || endTime === null) {
    throw invalid('give both startTime and endTime, or neither');
  }
  // A comparison with NaN is false, so this also rejects badly formatted times.
  if (!(toMinutes(startTime) < toMinutes(endTime))) {
    throw invalid('startTime and endTime must be valid, with startTime first');
  }
}
