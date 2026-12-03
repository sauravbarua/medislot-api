import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { requestCookie } from '../../common/auth/bearer-token.js';
import { CheckOrigin } from '../../common/decorators/check-origin.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { AppConfig } from '../../config/app.config.js';
import {
  clearStateCookie,
  setAuthCookies,
  setStateCookie,
  STATE_COOKIE,
} from './auth-cookies.js';
import { GoogleCallbackDto } from './dto/google-callback.dto.js';
import { GoogleStartDto } from './dto/google-start.dto.js';
import { GoogleAuthService, STATE_TTL_SECONDS } from './google-auth.service.js';

@ApiTags('auth')
@Public()
@CheckOrigin()
@Throttle({ default: { limit: 10, ttl: 60_000 } })
@Controller('auth/google')
export class GoogleController {
  constructor(
    private readonly google: GoogleAuthService,
    private readonly config: AppConfig,
  ) {}

  @HttpCode(200)
  @Post('start')
  async start(
    @Body() body: GoogleStartDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { url, state } = await this.google.start(body.confirmsAdult);
    setStateCookie(response, state, STATE_TTL_SECONDS, this.config);
    return { url };
  }

  @HttpCode(200)
  @Post('callback')
  async callback(
    @Body() body: GoogleCallbackDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { user, ...tokens } = await this.google.complete(
      body.code,
      body.state,
      requestCookie(request, STATE_COOKIE),
    );
    clearStateCookie(response, this.config);
    setAuthCookies(response, tokens, this.config);
    return { user };
  }
}
