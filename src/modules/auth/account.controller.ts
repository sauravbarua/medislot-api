import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CheckOrigin } from '../../common/decorators/check-origin.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { AccountService } from './account.service.js';
import { EmailDto } from './dto/email.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { SignUpDto } from './dto/sign-up.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';

// The same answer whether or not the address exists.
const SENT = { message: 'If the address is eligible, a code has been sent.' };
const perMinute = (limit: number) => ({ default: { limit, ttl: 60_000 } });

@ApiTags('auth')
@Public()
@CheckOrigin()
@Controller('auth')
export class AccountController {
  constructor(private readonly accounts: AccountService) {}

  @Throttle(perMinute(5))
  @HttpCode(202)
  @Post('sign-up')
  async signUp(@Body() body: SignUpDto) {
    await this.accounts.signUp(body);
    return SENT;
  }

  @Throttle(perMinute(10))
  @HttpCode(204)
  @Post('verify-email')
  async verifyEmail(@Body() body: VerifyEmailDto): Promise<void> {
    await this.accounts.verifyEmail(body.email, body.code);
  }

  @Throttle(perMinute(3))
  @HttpCode(202)
  @Post('resend-verification')
  async resend(@Body() body: EmailDto) {
    await this.accounts.resendVerification(body.email);
    return SENT;
  }

  @Throttle(perMinute(3))
  @HttpCode(202)
  @Post('forgot-password')
  async forgot(@Body() body: EmailDto) {
    await this.accounts.forgotPassword(body.email);
    return SENT;
  }

  @Throttle(perMinute(10))
  @HttpCode(204)
  @Post('reset-password')
  async reset(@Body() body: ResetPasswordDto): Promise<void> {
    await this.accounts.resetPassword(body.email, body.code, body.password);
  }
}
