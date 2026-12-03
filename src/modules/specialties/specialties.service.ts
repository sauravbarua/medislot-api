import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import type { UploadedImage } from '../../common/uploads/image.pipe.js';
import { doctorProfiles, specialties } from '../../database/schema/index.js';
import { violatedUniqueConstraint } from '../../database/unique-violation.js';
import { AssetsQueue } from '../../infrastructure/queues/assets.queue.js';
import { EmbeddingsQueue } from '../../infrastructure/queues/embeddings.queue.js';
import { ImageStorage } from '../../infrastructure/storage/image-storage.service.js';
import type { SpecialtyData } from './dto/specialty.dto.js';

@Injectable()
export class SpecialtiesService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly storage: ImageStorage,
    private readonly assets: AssetsQueue,
    private readonly embeddings: EmbeddingsQueue,
  ) {}

  async create(data: SpecialtyData, image?: UploadedImage) {
    const [row] = await this.unique(this.db.insert(specialties).values(data).returning());
    let view = this.view(row);
    if (image) {
      try {
        view = await this.attach(row.id, image);
      } catch (error) {
        // No half-created specialty when the upload fails.
        await this.db.delete(specialties).where(eq(specialties.id, row.id));
        throw error;
      }
    }
    await this.embeddings.add({ specialtyId: row.id });
    return view;
  }

  async update(id: string, data: SpecialtyData, image?: UploadedImage) {
    const [row] = await this.unique(
      this.db.update(specialties).set(data).where(eq(specialties.id, id)).returning(),
    );
    if (!row) throw this.notFound();
    await this.embeddings.add({ specialtyId: id });
    return image ? this.attach(id, image) : this.view(row);
  }

  async remove(id: string): Promise<void> {
    const [used] = await this.db
      .select({ id: doctorProfiles.id })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.specialtyId, id))
      .limit(1);
    if (used) {
      throw new AppError(409, ERROR_CODES.IN_USE, 'Doctors use this specialty');
    }
    // The embedding row is removed by the database cascade.
    const [row] = await this.db
      .delete(specialties)
      .where(eq(specialties.id, id))
      .returning();
    if (!row) throw this.notFound();
    if (row.imagePublicId) await this.assets.deleteImage(row.imagePublicId);
  }

  private async attach(id: string, image: UploadedImage) {
    const stored = await this.storage.upload(`medislot/specialties/${id}`, image.buffer);
    const [row] = await this.db
      .update(specialties)
      .set(stored)
      .where(eq(specialties.id, id))
      .returning();
    return this.view(row);
  }

  private view(row: typeof specialties.$inferSelect) {
    const { id, name, slug, description, synonyms, imageUrl } = row;
    return { id, name, slug, description, synonyms, imageUrl };
  }

  private async unique<T>(query: PromiseLike<T>): Promise<T> {
    try {
      return await query;
    } catch (error) {
      if (!violatedUniqueConstraint(error)) throw error;
      throw new AppError(409, ERROR_CODES.ALREADY_EXISTS, 'This slug is already used');
    }
  }

  private notFound(): AppError {
    return new AppError(404, ERROR_CODES.NOT_FOUND, 'Specialty not found');
  }
}
