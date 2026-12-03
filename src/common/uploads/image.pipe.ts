import { Injectable, type PipeTransform } from '@nestjs/common';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';
import { imageSignature } from './image-signature.js';

export interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
}

@Injectable()
export class ImagePipe implements PipeTransform {
  transform(file: UploadedImage | undefined): UploadedImage | undefined {
    if (!file) return undefined;
    if (imageSignature(file.buffer) !== file.mimetype) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'The image must be a JPEG, PNG, WebP or AVIF file',
      );
    }
    return file;
  }
}
