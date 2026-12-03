import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { users } from '../../database/schema/index.js';
import { EmailQueue } from '../../infrastructure/queues/email.queue.js';
import { type OtpPurpose, OtpService } from './otp.service.js';
import { PasswordService } from './password.service.js';
import { RefreshTokenService } from './refresh-token.service.js';

interface SignUp {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

@Injectable()
export class AccountService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly passwords: PasswordService,
    private readonly otp: OtpService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly emails: EmailQueue,
  ) {}

  async signUp({ email, password, firstName, lastName }: SignUp): Promise<void> {
    // Hashed first, so existing and new addresses cost the same.
    const passwordHash = await this.passwords.hash(password);
    await this.db
      .insert(users)
      .values({ email, role: 'PATIENT', firstName, lastName })
      .onConflictDoNothing({ target: users.email });
    // Only a new or still unverified patient account takes the new details.
    await this.db
      .update(users)
      .set({ passwordHash, firstName, lastName })
      .where(this.unverifiedPatient(email));
    await this.sendCode('verification', email);
  }

  async verifyEmail(email: string, code: string): Promise<void> {
    await this.otp.verify('verification', email, code);
    await this.db
      .update(users)
      .set({ emailVerifiedAt: sql`now()` })
      .where(this.unverifiedPatient(email));
  }

  resendVerification(email: string): Promise<void> {
    return this.sendCode('verification', email);
  }

  forgotPassword(email: string): Promise<void> {
    return this.sendCode('password-reset', email);
  }

  async resetPassword(email: string, code: string, password: string): Promise<void> {
    await this.otp.verify('password-reset', email, code);
    const passwordHash = await this.passwords.hash(password);
    const [user] = await this.db
      .update(users)
      // Receiving the code proves ownership of the address.
      .set({ passwordHash, emailVerifiedAt: sql`coalesce(email_verified_at, now())` })
      .where(and(eq(users.email, email), isNull(users.bannedAt)))
      .returning({ id: users.id });
    if (user) await this.refreshTokens.revokeAllForUser(user.id);
  }

  private async sendCode(purpose: OtpPurpose, email: string): Promise<void> {
    const code = await this.otp.issue(purpose, email);
    if (!code) return;

    const [user] = await this.db.select().from(users).where(eq(users.email, email));
    const eligible =
      user !== undefined &&
      !user.bannedAt &&
      (purpose === 'password-reset' ||
        (user.role === 'PATIENT' && !user.emailVerifiedAt));
    await this.emails.add({
      template: purpose === 'verification' ? 'verification-code' : 'password-reset-code',
      to: email,
      firstName: eligible ? user.firstName : '',
      code,
      skip: !eligible,
    });
  }

  private unverifiedPatient(email: string) {
    return and(
      eq(users.email, email),
      eq(users.role, 'PATIENT'),
      isNull(users.emailVerifiedAt),
      isNull(users.bannedAt),
      isNull(users.googleId),
    );
  }
}
