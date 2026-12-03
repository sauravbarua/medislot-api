import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import {
  clinics,
  doctorProfiles,
  specialties,
  users,
} from '../../database/schema/index.js';

interface ProfileChanges {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  city?: string | null;
}

@Injectable()
export class UsersService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** The short user object returned by login. */
  async getSessionUser(userId: string) {
    const [row] = await this.db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        firstName: users.firstName,
        lastName: users.lastName,
        doctorProfileId: doctorProfiles.id,
      })
      .from(users)
      .leftJoin(doctorProfiles, eq(doctorProfiles.userId, users.id))
      .where(eq(users.id, userId));
    if (!row) throw this.notFound();

    const { doctorProfileId, ...user } = row;
    return doctorProfileId ? { ...user, doctorProfileId } : user;
  }

  /** Every non-secret field. Columns are listed so new secrets cannot leak. */
  async getProfile(userId: string) {
    const [user] = await this.db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        firstName: users.firstName,
        lastName: users.lastName,
        phone: users.phone,
        city: users.city,
        imageUrl: users.imageUrl,
        emailVerifiedAt: users.emailVerifiedAt,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.id, userId));
    if (!user) throw this.notFound();
    if (user.role !== 'DOCTOR') return user;

    const [doctor] = await this.db
      .select({
        id: doctorProfiles.id,
        bio: doctorProfiles.bio,
        yearsOfExperience: doctorProfiles.yearsOfExperience,
        languages: doctorProfiles.languages,
        isActive: doctorProfiles.isActive,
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
      })
      .from(doctorProfiles)
      .innerJoin(specialties, eq(specialties.id, doctorProfiles.specialtyId))
      .innerJoin(clinics, eq(clinics.id, doctorProfiles.clinicId))
      .where(eq(doctorProfiles.userId, userId));
    return { ...user, doctorProfile: doctor ?? null };
  }

  async updateProfile(userId: string, changes: ProfileChanges) {
    await this.db.update(users).set(changes).where(eq(users.id, userId));
    return this.getProfile(userId);
  }

  private notFound(): AppError {
    return new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
  }
}
