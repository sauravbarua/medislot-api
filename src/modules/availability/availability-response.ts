import type {
  availabilityExceptions,
  availabilityRules,
} from '../../database/schema/index.js';

// PostgreSQL returns times with seconds; the API uses HH:MM both ways.
const hhmm = (time: string) => time.slice(0, 5);

export function toRuleResponse(rule: typeof availabilityRules.$inferSelect) {
  return {
    id: rule.id,
    weekday: rule.weekday,
    startTime: hhmm(rule.startTime),
    endTime: hhmm(rule.endTime),
  };
}

export function toExceptionResponse(item: typeof availabilityExceptions.$inferSelect) {
  return {
    id: item.id,
    date: item.date,
    startTime: item.startTime === null ? null : hhmm(item.startTime),
    endTime: item.endTime === null ? null : hhmm(item.endTime),
    reason: item.reason,
  };
}
