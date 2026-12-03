import { Injectable } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';

export interface StoredImage {
  imageUrl: string;
  imagePublicId: string;
}

@Injectable()
export class ImageStorage {
  constructor(config: AppConfig) {
    const { cloudName, apiKey, apiSecret } = config.cloudinary;
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }

  /** A fixed public id per entity, so a replacement leaves no orphan. */
  upload(publicId: string, data: Buffer): Promise<StoredImage> {
    return new Promise((resolve, reject) => {
      const options = {
        public_id: publicId,
        overwrite: true,
        invalidate: true,
        resource_type: 'image' as const,
      };
      cloudinary.uploader
        .upload_stream(options, (error, result) => {
          if (error || !result) {
            reject(
              new AppError(503, ERROR_CODES.SERVICE_UNAVAILABLE, 'Image upload failed'),
            );
            return;
          }
          resolve({ imageUrl: result.secure_url, imagePublicId: result.public_id });
        })
        .end(data);
    });
  }

  async destroy(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId, { invalidate: true });
  }
}
