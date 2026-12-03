import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:MM');

const ruleSchema = z.object({
  weekday: z.number().int().min(1).max(7),
  startTime: time,
  endTime: time,
});

export class AvailabilityRuleDto extends createZodDto(ruleSchema) {}
