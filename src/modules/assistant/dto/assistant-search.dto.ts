import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const value = z.string().trim().min(1).max(80);

export class AssistantSearchDto extends createZodDto(
  z.object({
    // The configured limit is lower and is checked by the service.
    message: z.string().trim().min(1).max(2000),
    filters: z.strictObject({ specialty: value, city: value }).partial().optional(),
  }),
) {}
