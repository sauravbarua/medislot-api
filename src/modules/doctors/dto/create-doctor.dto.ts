import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const name = z.string().trim().min(1).max(80);

export class CreateDoctorDto extends createZodDto(
  z.object({
    email: z.string().trim().toLowerCase().pipe(z.email()),
    firstName: name,
    lastName: name,
    specialtyId: z.uuid(),
    clinicId: z.uuid(),
    bio: z.string().trim().max(2000).optional(),
    yearsOfExperience: z.number().int().min(0).max(70).default(0),
    languages: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  }),
) {}
