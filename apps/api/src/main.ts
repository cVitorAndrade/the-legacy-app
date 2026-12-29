import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { DefaultOptionFileTemplateBootstrapService } from './modules/option-file/infrastructure/bootstrap/default-option-file-template.bootstrap';
import { EnvConfig } from './shared/infrastructure/env/protocols/env-config.protocol';
import { configureHttpApp } from './shared/infrastructure/http/configure-http-app';
import { RedisIoAdapter } from './shared/infrastructure/realtime/adapters/redis-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));

  const envConfig = app.get(EnvConfig);
  configureHttpApp(app, envConfig);

  const redisIoAdapter = new RedisIoAdapter(app, envConfig);
  await redisIoAdapter.connectToRedisIfConfigured();
  app.useWebSocketAdapter(redisIoAdapter);

  app.enableShutdownHooks();

  await app.init();
  await app
    .get(DefaultOptionFileTemplateBootstrapService)
    .ensureDevDefaultTemplate();

  await app.listen(envConfig.getAppPort());
}
void bootstrap();
