import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class SpecialtySearchQueryDto extends createZodDto(
  z.object({ q: z.string().trim().min(2).max(80) }),
) {}
