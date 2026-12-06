import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { SequelizeModule } from '@nestjs/sequelize';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import {
  AdminModule,
  ProductModule,
  ReportModule,
  DenotionModule,
  CountryCodeModule,
  CompanyCodeModule,
  UsersModule,
} from './modules';
import * as env from './config';
import { databaseConfig } from './config';
import { models } from './DB/model-generation';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware';

@Module({
  imports: [
    // 120 requests per minute per IP by default; sign in has a stricter limit of its own
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: env.THROTTLE_LIMIT }],
      skipIf: () => env.THROTTLE_DISABLED,
    }),
    SequelizeModule.forRoot(databaseConfig),
    models,
    // UsersModule: not exposed yet (the app has no accounts)
    AdminModule,
    CountryCodeModule,
    CompanyCodeModule,
    ProductModule,
    ReportModule,
    DenotionModule,
    UsersModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
