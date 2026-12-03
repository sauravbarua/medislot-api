import type { CookieOptions, Response } from 'express';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../../common/auth/auth-cookie-names.js';
import type { AppConfig } from '../../config/app.config.js';

const AUTH_PATH = '/api/v1/auth';
export const STATE_COOKIE = 'oauth_state';

function baseOptions(config: AppConfig): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: config.nodeEnv === 'production' };
}

export function setAuthCookies(
  response: Response,
  tokens: { accessToken: string; refreshToken: string },
  config: AppConfig,
): void {
  response.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...baseOptions(config),
    path: '/',
    maxAge: config.accessTokenTtlSeconds * 1000,
  });
  response.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseOptions(config),
    path: AUTH_PATH,
    maxAge: config.refreshTokenTtlDays * 86_400_000,
  });
}

export function clearAuthCookies(response: Response, config: AppConfig): void {
  response.clearCookie(ACCESS_COOKIE, { ...baseOptions(config), path: '/' });
  response.clearCookie(REFRESH_COOKIE, { ...baseOptions(config), path: AUTH_PATH });
}

export function setStateCookie(
  response: Response,
  state: string,
  maxAgeSeconds: number,
  config: AppConfig,
): void {
  response.cookie(STATE_COOKIE, state, {
    ...baseOptions(config),
    path: AUTH_PATH,
    maxAge: maxAgeSeconds * 1000,
  });
}

export function clearStateCookie(response: Response, config: AppConfig): void {
  response.clearCookie(STATE_COOKIE, { ...baseOptions(config), path: AUTH_PATH });
}
