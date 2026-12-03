import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AppConfigModule } from '../../config/app-config.module.js';
import { AppConfig } from '../../config/app.config.js';
import { EmbeddingsModule } from './embeddings.module.js';

@Module({
  imports: [
    AppConfigModule,
    DrizzleModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({ drizzle, connection: config.databaseUrl }),
    }),
    EmbeddingsModule,
  ],
})
export class EmbeddingsCliModule {}
