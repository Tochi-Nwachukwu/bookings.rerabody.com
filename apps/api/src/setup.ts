import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Shared app configuration, used by main.ts and the e2e tests. */
export function configureApp(app: INestApplication) {
  app.enableCors({ origin: process.env.WEB_URL, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
