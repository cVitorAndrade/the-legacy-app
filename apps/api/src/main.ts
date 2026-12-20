import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { EnvConfig } from './shared/infrastructure/env/protocols/env-config.protocol';
import { ApplicationErrorFilter } from './shared/infrastructure/http/filters/application-error.filter';
import { createGlobalValidationPipe } from './shared/infrastructure/http/pipes/create-global-validation-pipe';
import { RedisIoAdapter } from './shared/infrastructure/realtime/adapters/redis-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const envConfig = app.get(EnvConfig);

  app.useBodyParser('json', { limit: '5mb' });
  app.useGlobalFilters(new ApplicationErrorFilter());
  app.useGlobalPipes(createGlobalValidationPipe());

  app.use(cookieParser());

  app.set('trust proxy', true);

  app.enableCors({
    origin: envConfig.getWebUrl(),
    credentials: true,
  });

  const redisIoAdapter = new RedisIoAdapter(app, envConfig);
  await redisIoAdapter.connectToRedisIfConfigured();
  app.useWebSocketAdapter(redisIoAdapter);

  app.enableShutdownHooks();

  await app.listen(envConfig.getAppPort());
}
void bootstrap();
