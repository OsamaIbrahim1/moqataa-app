import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, Role } from '../utils';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles) return true;

    const user = context.switchToHttp().getRequest().authUser;
    if (!user?.role)
      throw new UnauthorizedException({
        message: 'please login first',
        status: 401,
      });
    // the demo account is a read-only admin: it passes wherever an admin may read, never where an admin may write
    if (user.role === Role.DEMO) {
      const method = String(
        context.switchToHttp().getRequest().method,
      ).toUpperCase();
      if (
        requiredRoles.includes(Role.ADMIN) &&
        (method === 'GET' || method === 'HEAD')
      )
        return true;
      throw new ForbiddenException({
        message: 'The demo account is read-only',
        status: 403,
      });
    }
    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException({
        message: 'You do not have permission to access this resource',
        status: 403,
      });
    }
    return true;
  }
}
