import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { AppConfig } from './app.config.js';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        pinoHttp: {
          level: config.nodeEnv === 'test' ? 'silent' : 'info',
          transport:
            config.nodeEnv === 'development' ? { target: 'pino-pretty' } : undefined,
          redact: {
            paths: [
              'req.headers.cookie',
              'req.headers.authorization',
              'res.headers["set-cookie"]',
              '*.password',
              '*.otp',
            ],
            censor: '[REDACTED]',
          },
        },
      }),
    }),
  ],
})
export class LoggingModule {}
