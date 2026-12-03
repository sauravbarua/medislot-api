import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class AppointmentIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}
