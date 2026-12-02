import type { Request } from 'express';
import type { users } from '../../database/schema/index.js';

export type UserRole = (typeof users.$inferSelect)['role'];

export interface AuthUser {
  id: string;
  role: UserRole;
}

export type AuthenticatedRequest = Request & { user?: AuthUser };
