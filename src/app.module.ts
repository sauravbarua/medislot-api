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
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { OriginGuard } from './common/guards/origin.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { AppConfigModule } from './config/app-config.module.js';
import { AppConfig } from './config/app.config.js';
import { LoggingModule } from './config/logging.module.js';
import { QueuesModule } from './infrastructure/queues/queues.module.js';
import { AppointmentsModule } from './modules/appointments/appointments.module.js';
import { DoctorAppointmentsModule } from './modules/appointments/doctor-appointments.module.js';
import { AssistantModule } from './modules/assistant/assistant.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ClinicsModule } from './modules/clinics/clinics.module.js';
import { DashboardsModule } from './modules/dashboards/dashboards.module.js';
import { DoctorManagementModule } from './modules/doctors/doctor-management.module.js';
import { DoctorsModule } from './modules/doctors/doctors.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { SearchModule } from './modules/search/search.module.js';
import { SpecialtiesModule } from './modules/specialties/specialties.module.js';
import { UsersModule } from './modules/users/users.module.js';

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
    QueuesModule,
    AuthModule,
    UsersModule,
    HealthModule,
    SearchModule,
    DoctorsModule,
    DoctorManagementModule,
    SpecialtiesModule,
    ClinicsModule,
    AppointmentsModule,
    DoctorAppointmentsModule,
    DashboardsModule,
    AssistantModule,
  ],
  providers: [
    // Guards run in this order.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_PIPE, useClass: ZodPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
