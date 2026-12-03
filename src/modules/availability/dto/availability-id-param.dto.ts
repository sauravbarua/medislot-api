import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class AvailabilityIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}
