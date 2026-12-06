import {
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AdminService } from './admin.services';

const PASSWORD = 'Secret1!';

function makeAdmin(overrides: Record<string, any> = {}) {
  const admin: any = {
    id: 1,
    name: 'Ada',
    email: 'ada@example.com',
    role: 'admin',
    image: {},
    token: '',
    isEmailVerified: true,
    password: bcrypt.hashSync(PASSWORD, 4),
    failedLoginAttempts: 0,
    lockUntil: null,
    ...overrides,
  };
  admin.update = jest.fn(async (values: object) =>
    Object.assign(admin, values),
  );
  return admin;
}

function makeService(admin: any) {
  const adminModel: any = { findOne: jest.fn(async () => admin) };
  const jwt: any = { signAsync: jest.fn(async () => 'signed.jwt') };
  const mail: any = { configured: false, sendEmail: jest.fn() };
  const none: any = {};
  return {
    service: new AdminService(
      adminModel,
      none,
      none,
      none,
      none,
      none,
      jwt,
      mail,
    ),
    adminModel,
    jwt,
  };
}

describe('AdminService sign in', () => {
  it('returns a token and never the password hash', async () => {
    const admin = makeAdmin({ failedLoginAttempts: 2 });
    const { service } = makeService(admin);
    const result: any = await service.signInAdminServices({
      email: admin.email,
      password: PASSWORD,
    });
    expect(result.token).toBe('signed.jwt');
    expect(result.password).toBeUndefined();
    expect(admin.failedLoginAttempts).toBe(0); // success resets the counter
  });

  it('answers the same for an unknown e-mail and a wrong password', async () => {
    const unknown = makeService(null).service;
    const known = makeService(makeAdmin()).service;
    const a = await unknown
      .signInAdminServices({ email: 'x@example.com', password: PASSWORD })
      .catch((e) => e);
    const b = await known
      .signInAdminServices({ email: 'ada@example.com', password: 'wrong-pass' })
      .catch((e) => e);
    expect(a).toBeInstanceOf(UnauthorizedException);
    expect(b).toBeInstanceOf(UnauthorizedException);
    expect(a.getResponse()).toEqual(b.getResponse());
  });

  it('locks the account after the allowed number of failures, even for the right password', async () => {
    const admin = makeAdmin();
    const { service } = makeService(admin);
    for (let i = 0; i < 3; i++) {
      await expect(
        service.signInAdminServices({
          email: admin.email,
          password: 'wrong-pass',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
    expect(admin.lockUntil.getTime()).toBeGreaterThan(Date.now());

    const locked: any = await service
      .signInAdminServices({ email: admin.email, password: PASSWORD })
      .catch((e) => e);
    expect(locked).toBeInstanceOf(HttpException);
    expect(locked.getStatus()).toBe(429);
    expect(locked.getResponse()).toMatchObject({ code: 'ACCOUNT_LOCKED' });
    expect(locked.getResponse().retryAfter).toBeGreaterThan(0);
  });

  it('lets the admin in again once the lock has expired', async () => {
    const admin = makeAdmin({ lockUntil: new Date(Date.now() - 1000) });
    const { service } = makeService(admin);
    const result: any = await service.signInAdminServices({
      email: admin.email,
      password: PASSWORD,
    });
    expect(result.token).toBe('signed.jwt');
    expect(admin.lockUntil).toBeNull();
  });

  it('refuses an admin whose e-mail is not verified', async () => {
    const { service } = makeService(makeAdmin({ isEmailVerified: false }));
    await expect(
      service.signInAdminServices({
        email: 'ada@example.com',
        password: PASSWORD,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('AdminService sign up', () => {
  it('is invitation only', async () => {
    const { service } = makeService(null);
    const body: any = {
      name: 'New',
      email: 'new@example.com',
      password: PASSWORD,
    };
    await expect(
      service.signUpAdminServices({}, body, undefined, undefined),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.signUpAdminServices({}, body, undefined, 'wrong-code'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
