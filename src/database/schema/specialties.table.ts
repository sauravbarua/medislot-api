import { sql } from 'drizzle-orm';
import { pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { timestamps } from './timestamps.columns.js';

export const specialties = pgTable('specialties', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull(),
  synonyms: text('synonyms')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  imageUrl: text('image_url'),
  imagePublicId: text('image_public_id'),
  ...timestamps,
});
