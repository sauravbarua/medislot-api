import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { email, otpCode } from './auth-fields.js';

export class VerifyEmailDto extends createZodDto(z.object({ email, code: otpCode })) {}
