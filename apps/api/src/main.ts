import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { assertProductionEnv } from './config/env';
import { configureApp } from './setup';

async function bootstrap() {
  assertProductionEnv();
  // rawBody is needed later to verify Stripe webhook signatures.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  configureApp(app);
  await app.listen(process.env.PORT ?? 4000);
}
void bootstrap();
