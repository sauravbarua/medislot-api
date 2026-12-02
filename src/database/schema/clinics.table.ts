import { boolean, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { timestamps } from './timestamps.columns.js';

export const clinics = pgTable('clinics', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  postalCode: text('postal_code').notNull(),
  city: text('city').notNull(),
  phone: text('phone').notNull(),
  imageUrl: text('image_url'),
  imagePublicId: text('image_public_id'),
  isActive: boolean('is_active').notNull().default(true),
  ...timestamps,
});
