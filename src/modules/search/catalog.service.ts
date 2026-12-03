import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { clinics, specialties } from '../../database/schema/index.js';

@Injectable()
export class CatalogService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  specialties() {
    return this.db
      .select({
        id: specialties.id,
        name: specialties.name,
        slug: specialties.slug,
        description: specialties.description,
        synonyms: specialties.synonyms,
        imageUrl: specialties.imageUrl,
      })
      .from(specialties)
      .orderBy(asc(specialties.name), asc(specialties.id));
  }

  clinics() {
    return this.db
      .select({
        id: clinics.id,
        name: clinics.name,
        address: clinics.address,
        postalCode: clinics.postalCode,
        city: clinics.city,
        phone: clinics.phone,
        imageUrl: clinics.imageUrl,
      })
      .from(clinics)
      .where(eq(clinics.isActive, true))
      .orderBy(asc(clinics.city), asc(clinics.name), asc(clinics.id));
  }

  async cities(): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ city: clinics.city })
      .from(clinics)
      .where(eq(clinics.isActive, true))
      .orderBy(asc(clinics.city));
    return rows.map((row) => row.city);
  }
}
