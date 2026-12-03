import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { email, newPassword } from './auth-fields.js';

const name = z.string().trim().min(1).max(80);

export class SignUpDto extends createZodDto(
  z.object({
    email,
    password: newPassword,
    firstName: name,
    lastName: name,
    confirmsAdult: z.literal(true),
  }),
) {}
