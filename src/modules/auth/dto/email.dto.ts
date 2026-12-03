import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { email } from './auth-fields.js';

export class EmailDto extends createZodDto(z.object({ email })) {}
