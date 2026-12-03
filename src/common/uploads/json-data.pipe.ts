import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

/** Validates the JSON text sent in the multipart "data" field. */
export class JsonDataPipe<T> implements PipeTransform {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(this.parse(value));
    if (result.success) return result.data;
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Validation failed',
      result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }

  private parse(value: unknown): unknown {
    if (value === undefined) return {};
    if (typeof value !== 'string') throw this.notJson();
    try {
      return JSON.parse(value) as unknown;
    } catch {
      throw this.notJson();
    }
  }

  private notJson(): AppError {
    return new AppError(400, ERROR_CODES.VALIDATION_ERROR, '"data" must be JSON');
  }
}
