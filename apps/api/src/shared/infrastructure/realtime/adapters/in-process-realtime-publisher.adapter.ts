import { Injectable, Logger } from '@nestjs/common';
import {
  RealtimeBroadcastEvent,
  RealtimeBroadcasterFn,
  RealtimePublisher,
} from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';

@Injectable()
export class InProcessRealtimePublisherAdapter implements RealtimePublisher {
  private readonly logger = new Logger(InProcessRealtimePublisherAdapter.name);
  private readonly broadcasters = new Map<string, RealtimeBroadcasterFn>();

  registerBroadcaster(namespace: string, handler: RealtimeBroadcasterFn): void {
    this.broadcasters.set(namespace, handler);
  }

  unregisterBroadcaster(namespace: string): void {
    this.broadcasters.delete(namespace);
  }

  publish(message: RealtimeBroadcastEvent): void {
    const handler = this.broadcasters.get(message.namespace);
    if (!handler) {
      // Regra: AUC-RT-01 / observabilidade-e-erros (A14-10) — falha explicitamente para que
      // o OutboxRelayService execute retry com backoff quando o broadcaster ainda não subiu.
      const errorMessage = `Nenhum broadcaster registrado para namespace "${message.namespace}" ao publicar "${message.event}" (sala "${message.room}").`;
      this.logger.warn(errorMessage);
      throw new Error(errorMessage);
    }
    try {
      handler(message);
    } catch (error) {
      this.logger.warn(
        `Falha ao emitir evento realtime "${message.event}" para sala "${message.room}": ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw error;
    }
  }
}
