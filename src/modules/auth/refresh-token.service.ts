import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, isNull, type SQL, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import { refreshTokens, users } from '../../database/schema/index.js';

type Transaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

type Rotation =
  | { status: 'ROTATED'; userId: string; token: string }
  | { status: 'INVALID' | 'JUST_ROTATED' | 'DISABLED' };

const sha256 = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class RefreshTokenService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly config: AppConfig,
  ) {}

  async issue(
    userId: string,
    familyId: string = randomUUID(),
    executor: Pick<NodePgDatabase, 'insert'> = this.db,
  ): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await executor.insert(refreshTokens).values({
      userId,
      familyId,
      tokenHash: sha256(token),
      expiresAt: sql`now() + make_interval(days => ${this.config.refreshTokenTtlDays}::int)`,
    });
    return token;
  }

  async rotate(token: string): Promise<{ userId: string; token: string }> {
    const found = await this.find(token);
    if (!found) throw this.invalid();

    // Errors are thrown after the commit, so that revocations are not rolled back.
    const result = await this.db.transaction(async (tx): Promise<Rotation> => {
      const user = await this.lockUser(tx, found.userId);
      if (user.bannedAt) {
        await this.revoke(tx, eq(refreshTokens.userId, found.userId));
        return { status: 'DISABLED' };
      }

      const claimed = await tx
        .update(refreshTokens)
        .set({ revokedAt: sql`clock_timestamp()` })
        .where(
          and(
            eq(refreshTokens.id, found.id),
            isNull(refreshTokens.revokedAt),
            gt(refreshTokens.expiresAt, sql`now()`),
          ),
        )
        .returning({ id: refreshTokens.id });
      if (claimed.length > 0) {
        const next = await this.issue(found.userId, found.familyId, tx);
        return { status: 'ROTATED', userId: found.userId, token: next };
      }

      return this.handleSpent(tx, found);
    });

    switch (result.status) {
      case 'ROTATED':
        return { userId: result.userId, token: result.token };
      case 'DISABLED':
        throw new AppError(401, ERROR_CODES.ACCOUNT_DISABLED, 'Account is disabled');
      case 'JUST_ROTATED':
        throw new AppError(401, ERROR_CODES.TOKEN_ROTATED, 'Token was just rotated');
      default:
        throw this.invalid();
    }
  }

  async revokeFamilyOf(token: string): Promise<void> {
    const found = await this.find(token);
    if (!found) return;
    await this.db.transaction(async (tx) => {
      await this.lockUser(tx, found.userId);
      await this.revoke(tx, eq(refreshTokens.familyId, found.familyId));
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.lockUser(tx, userId);
      await this.revoke(tx, eq(refreshTokens.userId, userId));
    });
  }

  // A token that could not be claimed is expired, or was already revoked.
  private async handleSpent(
    tx: Transaction,
    found: { id: string; familyId: string },
  ): Promise<Rotation> {
    const [state] = await tx
      .select({
        revoked: sql<boolean>`${refreshTokens.revokedAt} is not null`,
        reused: sql<boolean>`coalesce(clock_timestamp() - ${refreshTokens.revokedAt} > interval '10 seconds', false)`,
      })
      .from(refreshTokens)
      .where(eq(refreshTokens.id, found.id));
    if (!state.revoked) return { status: 'INVALID' };

    const family = eq(refreshTokens.familyId, found.familyId);
    if (state.reused) {
      await this.revoke(tx, family);
      return { status: 'INVALID' };
    }

    const alive = await tx
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(and(family, isNull(refreshTokens.revokedAt)));
    return { status: alive.length > 0 ? 'JUST_ROTATED' : 'INVALID' };
  }

  private async find(token: string) {
    const [row] = await this.db
      .select({
        id: refreshTokens.id,
        userId: refreshTokens.userId,
        familyId: refreshTokens.familyId,
      })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(token)));
    return row;
  }

  // One lock per user, so a rotation cannot slip past a revocation.
  private async lockUser(tx: Transaction, userId: string) {
    const [user] = await tx
      .select({ bannedAt: users.bannedAt })
      .from(users)
      .where(eq(users.id, userId))
      .for('update');
    return user;
  }

  private async revoke(tx: Transaction, condition: SQL): Promise<void> {
    await tx
      .update(refreshTokens)
      .set({ revokedAt: sql`clock_timestamp()` })
      .where(and(condition, isNull(refreshTokens.revokedAt)));
  }

  private invalid(): AppError {
    return new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Invalid refresh token');
  }
}
