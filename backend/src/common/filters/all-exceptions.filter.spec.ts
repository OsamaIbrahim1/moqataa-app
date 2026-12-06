import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

function run(exception: unknown) {
  const res: any = {
    headers: {},
    setHeader: jest.fn((k, v) => (res.headers[k] = v)),
    status: jest.fn(() => res),
    json: jest.fn(),
  };
  const host: any = {
    switchToHttp: () => ({
      getResponse: () => res,
      getRequest: () => ({ method: 'GET', originalUrl: '/x?y=1' }),
    }),
  };
  new AllExceptionsFilter().catch(exception, host);
  return {
    res,
    status: res.status.mock.calls[0][0],
    body: res.json.mock.calls[0][0],
  };
}

describe('AllExceptionsFilter', () => {
  it('keeps the status and message of HttpExceptions and adds the legacy `error` field', () => {
    const { status, body } = run(
      new NotFoundException({ message: 'Product not found', status: 404 }),
    );
    expect(status).toBe(404);
    expect(body).toMatchObject({
      status: 404,
      message: 'Product not found',
      error: 'Product not found',
    });
    expect(typeof body.timestamp).toBe('string');
  });

  it('joins validation messages into `error` and keeps the array in `message`', () => {
    const { status, body } = run(
      new BadRequestException([
        'name must be longer',
        'rate must not be less than 1',
      ]),
    );
    expect(status).toBe(400);
    expect(body.message).toEqual([
      'name must be longer',
      'rate must not be less than 1',
    ]);
    expect(body.error).toBe(
      'name must be longer, rate must not be less than 1',
    );
  });

  it('turns unknown errors into a 500 and logs instead of crashing', () => {
    const { status, body } = run(new Error('boom'));
    expect(status).toBe(500);
    expect(body.message).toBe('An unexpected error occurred.');
  });

  it('maps a duplicate key to 409 and a bad upload to 400', () => {
    expect(run({ name: 'SequelizeUniqueConstraintError' }).status).toBe(409);
    expect(
      run(Object.assign(new Error('file format is not allowed!'))).status,
    ).toBe(400);
  });

  it('moves retryAfter out of the body into the Retry-After header', () => {
    const { res, body } = run(
      new HttpException({ message: 'slow down', retryAfter: 90 }, 429),
    );
    expect(res.headers['Retry-After']).toBe('90');
    expect(body.retryAfter).toBeUndefined();
  });
});
