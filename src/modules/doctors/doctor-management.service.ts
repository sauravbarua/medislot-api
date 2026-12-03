import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import {
  clinics,
  doctorProfiles,
  specialties,
  users,
} from '../../database/schema/index.js';
import { violatedUniqueConstraint } from '../../database/unique-violation.js';
import { EmailQueue } from '../../infrastructure/queues/email.queue.js';
import { RefreshTokenService } from '../auth/refresh-token.service.js';
import type { CreateDoctorDto } from './dto/create-doctor.dto.js';
import type { UpdateDoctorProfileDto } from './dto/update-doctor-profile.dto.js';

@Injectable()
export class DoctorManagementService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly emails: EmailQueue,
    private readonly refreshTokens: RefreshTokenService,
    private readonly config: AppConfig,
  ) {}

  async create(data: CreateDoctorDto) {
    const { email, firstName, lastName, ...profile } = data;
    await this.assertReferences(profile.specialtyId, profile.clinicId);

    const id = await this.db
      .transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({
            email,
            firstName,
            lastName,
            role: 'DOCTOR',
            emailVerifiedAt: sql`now()`,
          })
          .returning({ id: users.id });
        const [created] = await tx
          .insert(doctorProfiles)
          .values({ ...profile, userId: user.id })
          .returning({ id: doctorProfiles.id });
        return created.id;
      })
      .catch((error: unknown) => {
        if (!violatedUniqueConstraint(error)) throw error;
        throw new AppError(409, ERROR_CODES.ALREADY_EXISTS, 'This email is already used');
      });

    // The doctor sets a first password through the reset flow.
    await this.emails.add({
      template: 'doctor-welcome',
      to: email,
      firstName,
      url: `${this.config.webOrigin}/forgot-password?email=${encodeURIComponent(email)}`,
    });
    return { id };
  }

  async list(page: number, pageSize: number) {
    const items = await this.db
      .select({
        id: doctorProfiles.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        isActive: doctorProfiles.isActive,
        specialty: { id: specialties.id, name: specialties.name },
        clinic: { id: clinics.id, name: clinics.name, city: clinics.city },
      })
      .from(doctorProfiles)
      .innerJoin(users, eq(users.id, doctorProfiles.userId))
      .innerJoin(specialties, eq(specialties.id, doctorProfiles.specialtyId))
      .innerJoin(clinics, eq(clinics.id, doctorProfiles.clinicId))
      .orderBy(asc(users.lastName), asc(users.firstName), asc(doctorProfiles.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const [{ total }] = await this.db.select({ total: count() }).from(doctorProfiles);
    return { items, page, pageSize, total };
  }

  /** Existing future appointments are kept. */
  async setActive(doctorId: string, active: boolean): Promise<void> {
    const userId = await this.db.transaction(async (tx) => {
      const [profile] = await tx
        .update(doctorProfiles)
        .set({ isActive: active })
        .where(eq(doctorProfiles.id, doctorId))
        .returning({ userId: doctorProfiles.userId });
      if (!profile) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Doctor not found');
      }
      await tx
        .update(users)
        .set({ bannedAt: active ? null : sql`now()` })
        .where(eq(users.id, profile.userId));
      return profile.userId;
    });
    if (!active) await this.refreshTokens.revokeAllForUser(userId);
  }

  async updateOwnProfile(userId: string, changes: UpdateDoctorProfileDto) {
    await this.db
      .update(doctorProfiles)
      .set(changes)
      .where(eq(doctorProfiles.userId, userId));
  }

  private async assertReferences(specialtyId: string, clinicId: string) {
    const [specialty] = await this.db
      .select({ id: specialties.id })
      .from(specialties)
      .where(eq(specialties.id, specialtyId));
    const [clinic] = await this.db
      .select({ id: clinics.id })
      .from(clinics)
      .where(and(eq(clinics.id, clinicId), eq(clinics.isActive, true)));
    if (!specialty || !clinic) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Unknown specialty or inactive clinic',
      );
    }
  }
}
