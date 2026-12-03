import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppConfig } from './config/app.config.js';

// Shared by main.ts and the HTTP tests, so both run the same app.
export function configureApp(app: NestExpressApplication): void {
  // Take the client IP from X-Forwarded-For only when a local or private-network
  // proxy (nginx, Docker) sends it.
  app.set('trust proxy', 'loopback, uniquelocal');
  app.use(helmet());
  app.enableCors({ origin: app.get(AppConfig).webOrigin, credentials: true });
  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');
}
