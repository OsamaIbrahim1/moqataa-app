import { INestApplication, ValidationPipe } from '@nestjs/common';
import { json } from 'express';
import helmet from 'helmet';
import * as hpp from 'hpp';
import * as compression from 'compression';
import * as env from './config';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

// Everything that makes the app behave the same in production and in the end-to-end tests.
export function configureApp(app: INestApplication) {
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({
    origin: env.CORS_ORIGINS.length ? env.CORS_ORIGINS : true,
    methods: ['GET', 'PUT', 'PATCH', 'POST', 'DELETE'],
    allowedHeaders: [
      'Content-Type',
      'accesstoken',
      'x-invite-code',
      'x-request-id',
    ],
    exposedHeaders: ['x-request-id', 'Retry-After'],
  });
  app.use(helmet());
  app.use(hpp());
  app.use(compression());
  // imports send up to 2000 spreadsheet rows at once, so the "/bulk" routes get a bigger limit than the rest
  const bulkJson = json({ limit: '2mb' });
  app.use((req: any, res: any, next: any) =>
    /\/bulk$/.test(req.path) ? bulkJson(req, res, next) : next(),
  );
  app.use(json({ limit: '100kb' }));
  (app.getHttpAdapter().getInstance() as any).set('trust proxy', 1);
  return app;
}
