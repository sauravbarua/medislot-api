import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthUser } from '../../common/auth/authenticated-request.js';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';

@Injectable()
export class TokenService {
  constructor(private readonly jwt: JwtService) {}

  sign(user: AuthUser): Promise<string> {
    return this.jwt.signAsync({ sub: user.id, role: user.role });
  }

  /** Returns the user id of a valid access token. */
  async verify(token: string): Promise<string> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token);
      return payload.sub;
    } catch (error) {
      if (error instanceof Error && error.name === 'TokenExpiredError') {
        throw new AppError(401, ERROR_CODES.TOKEN_EXPIRED, 'Access token expired');
      }
      throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Invalid access token');
    }
  }
}
