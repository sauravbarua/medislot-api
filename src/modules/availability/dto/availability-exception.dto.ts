import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:MM');

const exceptionSchema = z
  .object({
    date: z.iso.date(),
    // Both null means the whole day.
    startTime: time.nullable().default(null),
    endTime: time.nullable().default(null),
    reason: z.string().trim().min(1).max(200),
  })
  .refine((value) => (value.startTime === null) === (value.endTime === null), {
    path: ['endTime'],
    message: 'startTime and endTime must be given together',
  });

export class AvailabilityExceptionDto extends createZodDto(exceptionSchema) {}
