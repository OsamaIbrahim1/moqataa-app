import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import * as env from './config';

async function bootstrap() {
  env.validateEnv();
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  if (env.SWAGGER_ENABLED) {
    const config = new DocumentBuilder()
      .setTitle('Moqataa API')
      .setDescription(
        'Boycott products API: products, company barcodes, country codes, reports and donations.\n\n' +
          'Admin routes need the header `accesstoken: <PREFIX><jwt>`; the sign in response returns the token. ' +
          'Press "Authorize" and paste it with the prefix (default `moqataa_`).',
      )
      .setVersion('2.0')
      // behind a reverse proxy that serves the API under /api, "Try it out" must call /api/... (set SWAGGER_SERVER_URL=/api)
      .addServer(env.SWAGGER_SERVER_URL || '/')
      .addApiKey(
        { type: 'apiKey', name: 'accesstoken', in: 'header' },
        'accesstoken',
      )
      .build();
    SwaggerModule.setup(
      'docs',
      app,
      SwaggerModule.createDocument(app, config),
      { swaggerOptions: { persistAuthorization: true } },
    );
  }

  app.enableShutdownHooks();
  await app.listen(env.PORT);
  new Logger('Bootstrap').log(
    `listening on :${env.PORT}${env.SWAGGER_ENABLED ? ' (docs at /docs)' : ''}`,
  );
}

bootstrap();
