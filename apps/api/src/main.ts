import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, { rawBody: true });

  const config = app.get(ConfigService);
  const port = config.get<number>('apiPort') ?? 4000;
  const corsOrigins = config.get<string[]>('corsOrigins') ?? ['http://localhost:3000'];

  app.use(helmet());
  app.use(cookieParser());

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    })
  );

  app.enableShutdownHooks();

  await app.listen(port);
  logger.log(
    `${config.get<string>('brandName')} API listening on http://localhost:${port}/api/v1 (livePayments=${config.get<boolean>('livePaymentsEnabled')})`
  );
}

void bootstrap();
