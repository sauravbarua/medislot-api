import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import type { UserRole } from '../auth/authenticated-request.js';
import { Roles } from '../decorators/roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

@Roles('ADMIN')
class AdminOnly {}

const handler = () => undefined;

function contextFor(role: UserRole): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => AdminOnly,
    switchToHttp: () => ({ getRequest: () => ({ user: { id: 'id', role } }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows a listed role', () => {
    expect(guard.canActivate(contextFor('ADMIN'))).toBe(true);
  });

  it('refuses another role', () => {
    expect(() => guard.canActivate(contextFor('PATIENT'))).toThrow(
      'You cannot access this resource',
    );
  });
});
