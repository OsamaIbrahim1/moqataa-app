import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import { Admin, User } from '../DB/Schemas';
import * as env from '../config';
import { Role } from '../utils';

// Header: accesstoken: <PREFIX_LOGIN_TOKEN><jwt>
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @InjectModel(Admin) private adminModel: typeof Admin,
    @InjectModel(User) private userModel: typeof User,
    private jwtService: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const header = req.headers.accesstoken;

    if (!header)
      throw new UnauthorizedException({
        message: 'please login first',
        status: 401,
      });
    if (!String(header).startsWith(env.PREFIX_LOGIN_TOKEN)) {
      throw new UnauthorizedException({
        message: 'invalid token prefix',
        status: 401,
      });
    }

    let payload: { id?: number; role?: string };
    try {
      payload = this.jwtService.verify(
        String(header).slice(env.PREFIX_LOGIN_TOKEN.length),
        { secret: env.SECRET_LOGIN_TOKEN },
      );
    } catch (err) {
      throw new UnauthorizedException({
        message:
          err.name === 'TokenExpiredError'
            ? 'token expired, please login again'
            : 'invalid token',
        status: 401,
      });
    }
    if (!payload.id)
      throw new UnauthorizedException({
        message: 'invalid token payload',
        status: 401,
      });

    const model: any =
      payload.role === Role.ADMIN
        ? this.adminModel
        : payload.role === Role.USER
          ? this.userModel
          : null;
    if (!model)
      throw new ForbiddenException({ message: 'unknown role', status: 403 });

    const account = await model.findByPk(payload.id, {
      attributes: ['id', 'email', 'role'],
    });
    if (!account)
      throw new UnauthorizedException({
        message: 'account no longer exists',
        status: 401,
      });

    req.authUser = account;
    return true;
  }
}
