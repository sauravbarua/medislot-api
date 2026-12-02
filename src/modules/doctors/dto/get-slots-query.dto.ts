import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const MAX_DAYS = 14;
const DAY_MS = 86_400_000;

const schema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => to >= from, {
    path: ['to'],
    message: 'to must not be before from',
  })
  .refine(({ from, to }) => (Date.parse(to) - Date.parse(from)) / DAY_MS < MAX_DAYS, {
    path: ['to'],
    message: `the range must not exceed ${MAX_DAYS} days`,
  });

export class GetSlotsQueryDto extends createZodDto(schema) {}
