import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z
    .string()
    .min(1)
    .refine((value) => Buffer.byteLength(value) <= 72, 'must be at most 72 bytes'),
});

export class LoginDto extends createZodDto(loginSchema) {}
