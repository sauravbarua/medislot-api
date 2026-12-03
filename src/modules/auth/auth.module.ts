import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppConfig } from '../../config/app.config.js';
import { QueuesModule } from '../../infrastructure/queues/queues.module.js';
import { RedisModule } from '../../infrastructure/redis/redis.module.js';
import { UsersModule } from '../users/users.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { GoogleAuthService } from './google-auth.service.js';
import { GoogleIdentityClient } from './google-identity.client.js';
import { GoogleController } from './google.controller.js';
import { OtpService } from './otp.service.js';
import { PasswordService } from './password.service.js';
import { RefreshTokenService } from './refresh-token.service.js';
import { TokenService } from './token.service.js';

const ISSUER = 'medislot-api';
const AUDIENCE = 'medislot-web';

@Module({
  imports: [
    UsersModule,
    RedisModule,
    QueuesModule,
    JwtModule.registerAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        secret: config.jwtAccessSecret,
        signOptions: {
          algorithm: 'HS256',
          issuer: ISSUER,
          audience: AUDIENCE,
          expiresIn: config.accessTokenTtlSeconds,
        },
        verifyOptions: { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE },
      }),
    }),
  ],
  controllers: [AuthController, AccountController, GoogleController],
  providers: [
    AuthService,
    AccountService,
    GoogleAuthService,
    GoogleIdentityClient,
    OtpService,
    PasswordService,
    TokenService,
    RefreshTokenService,
  ],
  exports: [PasswordService, TokenService, RefreshTokenService],
})
export class AuthModule {}
