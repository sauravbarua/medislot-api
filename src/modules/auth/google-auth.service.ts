import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { users } from '../../database/schema/index.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';
import { AuthService } from './auth.service.js';
import { type GoogleIdentity, GoogleIdentityClient } from './google-identity.client.js';
import { RefreshTokenService } from './refresh-token.service.js';

export const STATE_TTL_SECONDS = 600;

interface PendingLogin {
  codeVerifier: string;
  confirmsAdult: boolean;
}

@Injectable()
export class GoogleAuthService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly redis: RedisService,
    private readonly google: GoogleIdentityClient,
    private readonly refreshTokens: RefreshTokenService,
    private readonly auth: AuthService,
  ) {}

  async start(confirmsAdult: boolean) {
    const state = randomBytes(32).toString('base64url');
    const { url, codeVerifier } = await this.google.authorization(state);
    const pending: PendingLogin = { codeVerifier, confirmsAdult };
    await this.redis.client.set(
      `oauth:state:${state}`,
      JSON.stringify(pending),
      'EX',
      STATE_TTL_SECONDS,
    );
    return { url, state };
  }

  async complete(code: string, state: string, cookieState: string | undefined) {
    const invalidState = () =>
      new AppError(400, ERROR_CODES.OAUTH_STATE_INVALID, 'Sign-in expired, try again');
    if (cookieState !== state) throw invalidState();
    // Read and delete together: a state works once.
    const stored = await this.redis.client.getdel(`oauth:state:${state}`);
    if (!stored) throw invalidState();
    const { codeVerifier, confirmsAdult } = JSON.parse(stored) as PendingLogin;

    let identity: GoogleIdentity;
    try {
      identity = await this.google.exchange(code, codeVerifier);
    } catch {
      throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Google sign-in failed');
    }
    return this.auth.startSession(await this.resolveUser(identity, confirmsAdult));
  }

  private async resolveUser(
    identity: GoogleIdentity,
    confirmsAdult: boolean,
  ): Promise<string> {
    if (!identity.emailVerified) throw this.notAllowed();

    const [known] = await this.db
      .select()
      .from(users)
      .where(eq(users.googleId, identity.googleId));
    if (known) {
      this.assertActivePatient(known);
      return known.id;
    }

    const [account] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, identity.email));
    if (account) {
      this.assertActivePatient(account);
      if (account.googleId) throw this.notAllowed();

      // An unverified account may have been created by someone else: drop its password.
      const unverified = !account.emailVerifiedAt;
      await this.db
        .update(users)
        .set({
          googleId: identity.googleId,
          ...(unverified ? { passwordHash: null, emailVerifiedAt: sql`now()` } : {}),
        })
        .where(eq(users.id, account.id));
      if (unverified) await this.refreshTokens.revokeAllForUser(account.id);
      return account.id;
    }

    if (!confirmsAdult) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'You must confirm that you are 18 or older',
      );
    }
    const [created] = await this.db
      .insert(users)
      .values({
        email: identity.email,
        googleId: identity.googleId,
        role: 'PATIENT',
        firstName: identity.firstName,
        lastName: identity.lastName,
        emailVerifiedAt: sql`now()`,
      })
      .returning({ id: users.id });
    return created.id;
  }

  private assertActivePatient(user: { role: string; bannedAt: Date | null }): void {
    if (user.role !== 'PATIENT') throw this.notAllowed();
    if (user.bannedAt) {
      throw new AppError(401, ERROR_CODES.ACCOUNT_DISABLED, 'Account is disabled');
    }
  }

  private notAllowed(): AppError {
    return new AppError(
      403,
      ERROR_CODES.GOOGLE_NOT_ALLOWED,
      'Google sign-in is not allowed for this account',
    );
  }
}
