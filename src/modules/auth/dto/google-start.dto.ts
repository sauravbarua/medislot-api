import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class GoogleStartDto extends createZodDto(
  z.object({ confirmsAdult: z.boolean().default(false) }),
) {}
