import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { users } from '../../database/schema/index.js';
import { UsersService } from '../users/users.service.js';
import { PasswordService } from './password.service.js';
import { RefreshTokenService } from './refresh-token.service.js';
import { TokenService } from './token.service.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly users: UsersService,
  ) {}

  async login(email: string, password: string) {
    const [account] = await this.db.select().from(users).where(eq(users.email, email));
    const valid = await this.passwords.verify(password, account?.passwordHash);
    if (!account || !valid) {
      throw new AppError(
        401,
        ERROR_CODES.INVALID_CREDENTIALS,
        'Invalid email or password',
      );
    }
    // Checked after the password, so these answers reveal nothing to a guesser.
    if (account.bannedAt) {
      throw new AppError(401, ERROR_CODES.ACCOUNT_DISABLED, 'Account is disabled');
    }
    if (!account.emailVerifiedAt) {
      throw new AppError(403, ERROR_CODES.EMAIL_NOT_VERIFIED, 'Email is not verified');
    }
    return this.startSession(account.id);
  }

  async startSession(userId: string) {
    const user = await this.users.getSessionUser(userId);
    return {
      user,
      accessToken: await this.tokens.sign(user),
      refreshToken: await this.refreshTokens.issue(userId),
    };
  }

  async refresh(refreshToken: string) {
    const rotated = await this.refreshTokens.rotate(refreshToken);
    const user = await this.users.getSessionUser(rotated.userId);
    return {
      accessToken: await this.tokens.sign(user),
      refreshToken: rotated.token,
    };
  }

  logout(refreshToken: string): Promise<void> {
    return this.refreshTokens.revokeFamilyOf(refreshToken);
  }
}
