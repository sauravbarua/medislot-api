import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { pageShape } from '../../../common/dto/page-query.dto.js';

export class SearchDoctorsQueryDto extends createZodDto(
  z.object({
    ...pageShape,
    specialty: z.string().trim().min(1).max(80).optional(),
    city: z.string().trim().min(1).max(80).optional(),
  }),
) {}
