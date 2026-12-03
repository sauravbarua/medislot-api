import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { AppConfig } from './app.config.js';
import { loggerOptions } from './logger-options.js';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({ pinoHttp: loggerOptions(config.nodeEnv) }),
    }),
  ],
})
export class LoggingModule {}
