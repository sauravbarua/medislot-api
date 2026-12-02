import type { INestApplication } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { AuthUser, UserRole } from '../../src/common/auth/authenticated-request.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { insertUser } from '../factories/data.factory.js';

export function createAuthHelpers(app: INestApplication) {
  const db = app.get<NodePgDatabase>(getDrizzleToken());
  const tokens = app.get(TokenService, { strict: false });

  return {
    createTestUser: async (role: UserRole): Promise<AuthUser> => ({
      id: await insertUser(db, { role }),
      role,
    }),
    authHeaders: async (user: AuthUser) => ({
      Authorization: `Bearer ${await tokens.sign(user)}`,
    }),
  };
}
