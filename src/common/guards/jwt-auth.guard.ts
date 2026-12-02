import { CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { users } from '../../database/schema/index.js';
import { TokenService } from '../../modules/auth/token.service.js';
import { ACCESS_COOKIE } from '../auth/auth-cookie-names.js';
import type { AuthenticatedRequest } from '../auth/authenticated-request.js';
import { bearerToken, requestCookie } from '../auth/bearer-token.js';
import { IS_PUBLIC } from '../decorators/public.decorator.js';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    @InjectDrizzle() private readonly db: NodePgDatabase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(request) ?? requestCookie(request, ACCESS_COOKIE);
    if (!token) throw this.unauthenticated();

    const userId = await this.tokens.verify(token);
    const [user] = await this.db
      .select({ id: users.id, role: users.role, bannedAt: users.bannedAt })
      .from(users)
      .where(eq(users.id, userId));
    if (!user) throw this.unauthenticated();
    if (user.bannedAt) {
      throw new AppError(401, ERROR_CODES.ACCOUNT_DISABLED, 'Account is disabled');
    }

    // The role comes from the database, so a change applies immediately.
    request.user = { id: user.id, role: user.role };
    return true;
  }

  private unauthenticated(): AppError {
    return new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Authentication required');
  }
}
