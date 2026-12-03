import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const MAX_RANGE_MS = 366 * 86_400_000;

const querySchema = z.object({ from: z.iso.date(), to: z.iso.date() }).refine(
  ({ from, to }) => {
    const span = Date.parse(to) - Date.parse(from);
    return span >= 0 && span <= MAX_RANGE_MS;
  },
  { path: ['to'], message: 'must be between from and one year later' },
);

export class ListExceptionsQueryDto extends createZodDto(querySchema) {}
