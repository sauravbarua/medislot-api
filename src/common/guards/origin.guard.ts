import { CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AppConfig } from '../../config/app.config.js';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../auth/auth-cookie-names.js';
import { bearerToken, requestCookie } from '../auth/bearer-token.js';
import { CHECK_ORIGIN } from '../decorators/check-origin.decorator.js';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class OriginGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: AppConfig,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (!UNSAFE_METHODS.has(request.method)) return true;

    const always = this.reflector.getAllAndOverride<boolean | undefined>(CHECK_ORIGIN, [
      context.getHandler(),
      context.getClass(),
    ]);
    const usesCookies =
      !bearerToken(request) &&
      Boolean(
        requestCookie(request, ACCESS_COOKIE) ?? requestCookie(request, REFRESH_COOKIE),
      );

    if ((always || usesCookies) && request.headers.origin !== this.config.webOrigin) {
      throw new AppError(403, ERROR_CODES.FORBIDDEN, 'Origin is not allowed');
    }
    return true;
  }
}
