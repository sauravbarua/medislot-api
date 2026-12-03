import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const name = z.string().trim().min(1).max(80);

const schema = z
  .strictObject({
    firstName: name,
    lastName: name,
    phone: z
      .string()
      .trim()
      .regex(/^\+?[\d .-]{6,20}$/, 'must be a phone number')
      .nullable(),
    city: z.string().trim().min(1).max(80).nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'nothing to update');

export class UpdateProfileDto extends createZodDto(schema) {}
