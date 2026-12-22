import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@rentup/shared';
import { RolesGuard } from './roles.guard';

function mockContext(role?: UserRole): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        user: role ? { id: 'u1', phoneE164: '+919999999999', role } : undefined,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('allows access when no roles metadata is set', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(mockContext(UserRole.USER))).toBe(true);
  });

  it('allows ADMIN when ADMIN role is required', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue([UserRole.ADMIN]) } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(mockContext(UserRole.ADMIN))).toBe(true);
  });

  it('blocks USER when ADMIN role is required', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue([UserRole.ADMIN]) } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(() => guard.canActivate(mockContext(UserRole.USER))).toThrow(ForbiddenException);
  });

  it('blocks unauthenticated request when role is required', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue([UserRole.SUPPORT_MODERATOR]) } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(() => guard.canActivate(mockContext(undefined))).toThrow(ForbiddenException);
  });

  it('allows SUPPORT_MODERATOR on moderation endpoints', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.ADMIN, UserRole.SUPPORT_MODERATOR]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(mockContext(UserRole.SUPPORT_MODERATOR))).toBe(true);
  });
});
