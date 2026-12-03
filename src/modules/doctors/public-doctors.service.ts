import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, isNull, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import {
  clinics,
  doctorProfiles,
  specialties,
  users,
} from '../../database/schema/index.js';
import { MatchingService } from '../search/matching.service.js';
import type { SearchDoctorsQueryDto } from './dto/search-doctors-query.dto.js';

// Listed explicitly: a doctor's email and personal phone are never public.
const PUBLIC_COLUMNS = {
  id: doctorProfiles.id,
  firstName: users.firstName,
  lastName: users.lastName,
  imageUrl: users.imageUrl,
  bio: doctorProfiles.bio,
  yearsOfExperience: doctorProfiles.yearsOfExperience,
  languages: doctorProfiles.languages,
  specialty: {
    id: specialties.id,
    name: specialties.name,
    slug: specialties.slug,
  },
  clinic: {
    id: clinics.id,
    name: clinics.name,
    address: clinics.address,
    postalCode: clinics.postalCode,
    city: clinics.city,
    phone: clinics.phone,
  },
};

@Injectable()
export class PublicDoctorsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly matching: MatchingService,
  ) {}

  async search({ page, pageSize, specialty, city }: SearchDoctorsQueryDto) {
    const matchedCity = city ? await this.matching.city(city) : undefined;
    if (city && !matchedCity) return { items: [], page, pageSize, total: 0 };

    const filter = this.visible(
      specialty ? eq(specialties.slug, specialty) : undefined,
      matchedCity ? eq(clinics.city, matchedCity) : undefined,
    );
    const items = await this.db
      .select(PUBLIC_COLUMNS)
      .from(doctorProfiles)
      .innerJoin(users, eq(users.id, doctorProfiles.userId))
      .innerJoin(specialties, eq(specialties.id, doctorProfiles.specialtyId))
      .innerJoin(clinics, eq(clinics.id, doctorProfiles.clinicId))
      .where(filter)
      .orderBy(asc(users.lastName), asc(users.firstName), asc(doctorProfiles.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(doctorProfiles)
      .innerJoin(users, eq(users.id, doctorProfiles.userId))
      .innerJoin(specialties, eq(specialties.id, doctorProfiles.specialtyId))
      .innerJoin(clinics, eq(clinics.id, doctorProfiles.clinicId))
      .where(filter);
    return { items, page, pageSize, total };
  }

  async get(id: string) {
    const [doctor] = await this.db
      .select(PUBLIC_COLUMNS)
      .from(doctorProfiles)
      .innerJoin(users, eq(users.id, doctorProfiles.userId))
      .innerJoin(specialties, eq(specialties.id, doctorProfiles.specialtyId))
      .innerJoin(clinics, eq(clinics.id, doctorProfiles.clinicId))
      .where(this.visible(eq(doctorProfiles.id, id)));
    if (!doctor) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Doctor not found');
    }
    return doctor;
  }

  private visible(...filters: (SQL | undefined)[]) {
    return and(
      eq(doctorProfiles.isActive, true),
      isNull(users.bannedAt),
      eq(clinics.isActive, true),
      ...filters,
    );
  }
}
