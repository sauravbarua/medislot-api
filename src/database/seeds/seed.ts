import { getDrizzleToken } from '@nestjs/drizzle';
import { NestFactory } from '@nestjs/core';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { AppModule } from '../../app.module.js';
import { AppConfig } from '../../config/app.config.js';
import { BookingService } from '../../modules/appointments/booking.service.js';
import { PasswordService } from '../../modules/auth/password.service.js';
import { AvailabilityService } from '../../modules/availability/availability.service.js';
import { seedAdmin } from './seed-admin.js';
import { seedDemoData } from './seed-demo-data.js';
import { seedReferenceData } from './seed-reference-data.js';

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error', 'warn'],
});
const db = app.get<NodePgDatabase & { $client: Pool }>(getDrizzleToken());
const config = app.get(AppConfig);
const passwords = app.get(PasswordService);

await seedReferenceData(db);
await seedAdmin(db, passwords, config.adminEmail, config.adminPassword);
console.log('Seeded specialties, clinics and the admin.');

if (config.demoPassword) {
  await seedDemoData({
    db,
    passwords,
    password: config.demoPassword,
    availability: app.get(AvailabilityService),
    booking: app.get(BookingService),
    timeZone: config.timeZone,
  });
  console.log('Seeded demo doctors, patients and appointments.');
}

await app.close();
// Ends the pool if closing the application did not.
await db.$client.end().catch(() => undefined);
