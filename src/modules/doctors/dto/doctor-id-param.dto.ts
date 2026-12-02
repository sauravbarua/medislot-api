import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class DoctorIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}
