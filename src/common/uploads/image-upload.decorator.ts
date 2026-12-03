import { applyDecorators, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** One "image" file kept in memory, plus a "data" text field. */
export function ImageUpload() {
  return applyDecorators(
    UseInterceptors(
      FileInterceptor('image', {
        limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 1, fieldSize: 20_000 },
      }),
    ),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          image: { type: 'string', format: 'binary' },
          data: { type: 'string', description: 'JSON' },
        },
      },
    }),
  );
}
