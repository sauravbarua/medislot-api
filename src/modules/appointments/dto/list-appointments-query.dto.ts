import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class ListAppointmentsQueryDto extends createZodDto(
  z.object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }),
) {}
