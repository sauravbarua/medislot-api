import { createHmac, randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AppError } from '../../common/errors/app-error.js';
import { ERROR_CODES } from '../../common/errors/error-codes.js';
import { AppConfig } from '../../config/app.config.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';

export type OtpPurpose = 'verification' | 'password-reset';

const TTL_SECONDS = 600;
const COOLDOWN_SECONDS = 60;
const DAILY_SEND_CAP = 10;
const MAX_ATTEMPTS = 5;

// One script, so two parallel checks cannot both succeed.
const VERIFY_SCRIPT = `
if redis.call('exists', KEYS[1]) == 0 then return 'expired' end
local attempts = redis.call('hincrby', KEYS[1], 'attempts', 1)
local ok = redis.call('hget', KEYS[1], 'code') == ARGV[1]
if ok or attempts >= tonumber(ARGV[2]) then redis.call('del', KEYS[1]) end
if ok then return 'ok' end
return 'invalid'
`;

@Injectable()
export class OtpService {
  constructor(
    private readonly redis: RedisService,
    private readonly config: AppConfig,
  ) {}

  /** Returns a new code, or null during the cooldown or past the daily cap. */
  async issue(purpose: OtpPurpose, email: string): Promise<string | null> {
    const id = this.hmac(purpose, email);
    const { client } = this.redis;

    const free = await client.set(`otp:wait:${id}`, '1', 'EX', COOLDOWN_SECONDS, 'NX');
    if (free !== 'OK') return null;
    const sent = await client.incr(`otp:sent:${id}`);
    if (sent === 1) await client.expire(`otp:sent:${id}`, 86_400);
    if (sent > DAILY_SEND_CAP) return null;

    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const key = `otp:code:${id}`;
    await client
      .multi()
      .del(key)
      .hset(key, { code: this.hmac(purpose, email, code), attempts: 0 })
      .expire(key, TTL_SECONDS)
      .exec();
    return code;
  }

  /** Checks and consumes a code. */
  async verify(purpose: OtpPurpose, email: string, code: string): Promise<void> {
    const result = await this.redis.client.eval(
      VERIFY_SCRIPT,
      1,
      `otp:code:${this.hmac(purpose, email)}`,
      this.hmac(purpose, email, code),
      MAX_ATTEMPTS,
    );
    if (result === 'ok') return;
    if (result === 'expired') {
      throw new AppError(400, ERROR_CODES.OTP_EXPIRED, 'The code has expired');
    }
    throw new AppError(400, ERROR_CODES.OTP_INVALID, 'The code is not valid');
  }

  private hmac(...parts: string[]): string {
    return createHmac('sha256', this.config.otpHmacSecret)
      .update(parts.join(':'))
      .digest('hex');
  }
}
