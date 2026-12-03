import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class GoogleCallbackDto extends createZodDto(
  z.object({ code: z.string().min(1).max(2048), state: z.string().min(1).max(200) }),
) {}
