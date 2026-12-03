import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const pageShape = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
};

export class PageQueryDto extends createZodDto(z.object(pageShape)) {}
