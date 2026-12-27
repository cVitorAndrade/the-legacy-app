import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { HttpThrottlerGuard } from './http-throttler.guard';
import { RedisThrottlerStorage } from './redis-throttler.storage';

export const DEFAULT_HTTP_THROTTLE_TTL_MS = 60_000;
export const DEFAULT_HTTP_THROTTLE_LIMIT = 120;

@Module({
  providers: [RedisThrottlerStorage],
  exports: [RedisThrottlerStorage],
})
export class ThrottlerStorageModule {}

@Global()
@Module({
  imports: [
    ThrottlerStorageModule,
    ThrottlerModule.forRootAsync({
      imports: [ThrottlerStorageModule],
      inject: [RedisThrottlerStorage],
      useFactory: (storage: RedisThrottlerStorage) => ({
        throttlers: [
          {
            name: 'default',
            ttl: DEFAULT_HTTP_THROTTLE_TTL_MS,
            limit: DEFAULT_HTTP_THROTTLE_LIMIT,
          },
        ],
        storage,
      }),
    }),
  ],
  providers: [
    HttpThrottlerGuard,
    {
      provide: APP_GUARD,
      useExisting: HttpThrottlerGuard,
    },
  ],
  exports: [ThrottlerStorageModule, HttpThrottlerGuard],
})
export class ThrottlingModule {}
