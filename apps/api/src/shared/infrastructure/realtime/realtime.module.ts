import { Global, Module } from '@nestjs/common';
import { RealtimePublisher } from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';
import { InProcessRealtimePublisherAdapter } from './adapters/in-process-realtime-publisher.adapter';
import { WsRateLimiterService } from './adapters/ws-rate-limiter.service';

@Global()
@Module({
  providers: [
    {
      provide: RealtimePublisher,
      useClass: InProcessRealtimePublisherAdapter,
    },
    WsRateLimiterService,
  ],
  exports: [RealtimePublisher, WsRateLimiterService],
})
export class RealtimeModule {}
