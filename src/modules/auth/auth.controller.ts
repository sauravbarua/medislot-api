import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { REFRESH_COOKIE } from '../../common/auth/auth-cookie-names.js';
import { requestCookie } from '../../common/auth/bearer-token.js';
import { CheckOrigin } from '../../common/decorators/check-origin.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import { clearAuthCookies, setAuthCookies } from './auth-cookies.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';

@ApiTags('auth')
@Public()
@CheckOrigin()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const { user, ...tokens } = await this.auth.login(body.email, body.password);
    setAuthCookies(response, tokens, this.config);
    return { user };
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(204)
  @Post('refresh')
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = requestCookie(request, REFRESH_COOKIE);
    if (!token) {
      throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Authentication required');
    }
    setAuthCookies(response, await this.auth.refresh(token), this.config);
  }

  @HttpCode(204)
  @Post('logout')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = requestCookie(request, REFRESH_COOKIE);
    if (token) await this.auth.logout(token);
    clearAuthCookies(response, this.config);
  }
}
