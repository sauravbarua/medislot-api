import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { email, newPassword, otpCode } from './auth-fields.js';

export class ResetPasswordDto extends createZodDto(
  z.object({ email, code: otpCode, password: newPassword }),
) {}
