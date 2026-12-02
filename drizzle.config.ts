import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  dialect: 'postgresql',
  // Compiled output: drizzle-kit's loader may not map ".js" import paths to ".ts" files.
  schema: './dist/database/schema/index.js',
  out: './src/database/migrations',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
