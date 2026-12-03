import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const schema = z
  .strictObject({
    bio: z.string().trim().max(2000).nullable(),
    yearsOfExperience: z.number().int().min(0).max(70),
    languages: z.array(z.string().trim().min(1).max(40)).max(10),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'nothing to update');

export class UpdateDoctorProfileDto extends createZodDto(schema) {}
