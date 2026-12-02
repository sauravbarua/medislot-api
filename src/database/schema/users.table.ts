import { sql } from 'drizzle-orm';
import { check, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { timestamps } from './timestamps.columns.js';
import { userRole } from './user-role.enum.js';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'),
    role: userRole('role').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    phone: text('phone'),
    city: text('city'),
    imageUrl: text('image_url'),
    imagePublicId: text('image_public_id'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    googleId: text('google_id').unique(),
    bannedAt: timestamp('banned_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [check('users_email_lowercase_ck', sql`${t.email} = lower(${t.email})`)],
);
