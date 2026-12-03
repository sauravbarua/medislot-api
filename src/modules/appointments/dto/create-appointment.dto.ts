import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class CreateAppointmentDto extends createZodDto(
  z.object({
    doctorId: z.uuid(),
    startsAt: z.iso.datetime({ offset: true }),
    patientNote: z.string().trim().max(500).optional(),
  }),
) {}
