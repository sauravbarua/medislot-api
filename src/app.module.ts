import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { DrizzleModule } from '@nestjs/drizzle';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { createZodValidationPipe } from 'nestjs-zod';
import type { ZodError } from 'zod';
import { AppError } from './common/errors/app-error.js';
import { ERROR_CODES } from './common/errors/error-codes.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { AppConfigModule } from './config/app-config.module.js';
import { AppConfig } from './config/app.config.js';
import { LoggingModule } from './config/logging.module.js';
import { AppointmentsModule } from './modules/appointments/appointments.module.js';
import { DoctorsModule } from './modules/doctors/doctors.module.js';
import { HealthModule } from './modules/health/health.module.js';

const ZodPipe = createZodValidationPipe({
  createValidationException: (error) =>
    new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Validation failed',
      (error as ZodError).issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    ),
});

@Module({
  imports: [
    AppConfigModule,
    LoggingModule,
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 100 }] }),
    DrizzleModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({ drizzle, connection: config.databaseUrl }),
    }),
    HealthModule,
    DoctorsModule,
    AppointmentsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_PIPE, useClass: ZodPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
