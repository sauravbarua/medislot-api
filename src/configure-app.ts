import cookieParser from 'cookie-parser';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppConfig } from './config/app.config.js';

// Shared by main.ts and the HTTP tests, so both run the same app.
export function configureApp(app: NestExpressApplication): void {
  app.use(helmet());
  app.enableCors({ origin: app.get(AppConfig).webOrigin, credentials: true });
  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');
}
