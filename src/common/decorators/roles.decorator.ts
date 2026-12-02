import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../auth/authenticated-request.js';

export const ROLES = 'roles';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES, roles);
