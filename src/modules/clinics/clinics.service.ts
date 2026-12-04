import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, count, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import type { UploadedImage } from '../../common/uploads/image.pipe.js';
import { clinics, doctorProfiles } from '../../database/schema/index.js';
import { AssetsQueue } from '../../infrastructure/queues/assets.queue.js';
import { ImageStorage } from '../../infrastructure/storage/image-storage.service.js';
import type { ClinicData } from './dto/clinic.dto.js';

@Injectable()
export class ClinicsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly storage: ImageStorage,
    private readonly assets: AssetsQueue,
  ) {}

  /** Includes inactive clinics, so an admin can reactivate them. */
  async list(page: number, pageSize: number) {
    const rows = await this.db
      .select()
      .from(clinics)
      .orderBy(asc(clinics.city), asc(clinics.name), asc(clinics.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const [{ total }] = await this.db.select({ total: count() }).from(clinics);
    return { items: rows.map((row) => this.view(row)), page, pageSize, total };
  }

  async create(data: ClinicData, image?: UploadedImage) {
    const [row] = await this.db.insert(clinics).values(data).returning();
    if (!image) return this.view(row);
    try {
      return await this.attach(row.id, image);
    } catch (error) {
      // No half-created clinic when the upload fails.
      await this.db.delete(clinics).where(eq(clinics.id, row.id));
      throw error;
    }
  }

  async update(id: string, data: ClinicData, image?: UploadedImage) {
    const [row] = await this.db
      .update(clinics)
      .set(data)
      .where(eq(clinics.id, id))
      .returning();
    if (!row) throw this.notFound();
    return image ? this.attach(id, image) : this.view(row);
  }

  async remove(id: string): Promise<void> {
    const [used] = await this.db
      .select({ id: doctorProfiles.id })
      .from(doctorProfiles)
      .where(eq(doctorProfiles.clinicId, id))
      .limit(1);
    if (used) {
      throw new AppError(409, ERROR_CODES.IN_USE, 'Doctors use this clinic');
    }
    const [row] = await this.db.delete(clinics).where(eq(clinics.id, id)).returning();
    if (!row) throw this.notFound();
    if (row.imagePublicId) await this.assets.deleteImage(row.imagePublicId);
  }

  private async attach(id: string, image: UploadedImage) {
    const stored = await this.storage.upload(`medislot/clinics/${id}`, image.buffer);
    const [row] = await this.db
      .update(clinics)
      .set(stored)
      .where(eq(clinics.id, id))
      .returning();
    return this.view(row);
  }

  private view(row: typeof clinics.$inferSelect) {
    const { id, name, address, postalCode, city, phone, isActive, imageUrl } = row;
    return { id, name, address, postalCode, city, phone, isActive, imageUrl };
  }

  private notFound(): AppError {
    return new AppError(404, ERROR_CODES.NOT_FOUND, 'Clinic not found');
  }
}
