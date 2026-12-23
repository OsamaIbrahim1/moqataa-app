import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../utils';
import { RolesGuard } from './role.guard';

function run(
  required: Role[] | undefined,
  role: string | undefined,
  method = 'GET',
) {
  const reflector = {
    getAllAndOverride: jest.fn(() => required),
  } as unknown as Reflector;
  const ctx: any = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ method, authUser: role ? { role } : undefined }),
    }),
  };
  return new RolesGuard(reflector).canActivate(ctx);
}

describe('RolesGuard', () => {
  it('lets everyone through when no role is required', async () => {
    await expect(run(undefined, undefined)).resolves.toBe(true);
  });
  it('rejects anonymous callers with 401', async () => {
    await expect(run([Role.ADMIN], undefined)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
  it('lets an admin do everything', async () => {
    await expect(run([Role.ADMIN], 'admin', 'DELETE')).resolves.toBe(true);
  });
  it('lets the demo account read admin routes', async () => {
    await expect(run([Role.ADMIN], 'demo', 'GET')).resolves.toBe(true);
  });
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'blocks the demo account on %s',
    async (method) => {
      await expect(run([Role.ADMIN], 'demo', method)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    },
  );
  it('keeps ordinary users out of admin routes', async () => {
    await expect(run([Role.ADMIN], 'user')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
