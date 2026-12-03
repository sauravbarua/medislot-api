import { integer, pgTable, text, timestamp, uuid, vector } from 'drizzle-orm/pg-core';
import { EMBEDDING_COLUMN_DIMENSIONS } from './embedding-dimensions.js';
import { specialties } from './specialties.table.js';

// No vector index: about 30 rows, so an exact scan is enough.
export const specialtyEmbeddings = pgTable('specialty_embeddings', {
  specialtyId: uuid('specialty_id')
    .primaryKey()
    .references(() => specialties.id, { onDelete: 'cascade' }),
  model: text('model').notNull(),
  dimensions: integer('dimensions').notNull(),
  contentHash: text('content_hash').notNull(),
  embedding: vector('embedding', { dimensions: EMBEDDING_COLUMN_DIMENSIONS }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
