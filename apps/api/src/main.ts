import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { initErrorTracking } from './observability/sentry';

async function bootstrap(): Promise<void> {
  initErrorTracking();

  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: process.env.ADMIN_ORIGIN?.split(',') ?? [
      'http://localhost:3000',
      'http://localhost:3002',
    ],
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Doorstep API')
    .setDescription('Doorstep campus delivery platform API (Phase 0 Foundations)')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(
    JSON.stringify({
      level: 'info',
      event: 'api.started',
      port,
      env: process.env.APP_ENV ?? 'local',
      timestampUtc: new Date().toISOString(),
    }),
  );
}

void bootstrap();
