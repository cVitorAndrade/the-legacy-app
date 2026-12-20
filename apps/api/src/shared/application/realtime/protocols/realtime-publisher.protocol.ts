export interface RealtimeBroadcastEvent {
  namespace: string;
  room: string;
  event: string;
  payload: Record<string, unknown>;
}

export type RealtimeBroadcasterFn = (message: RealtimeBroadcastEvent) => void;

/**
 * Porta da camada de aplicação para publicação pós-commit de eventos em tempo real (Socket.IO / Redis Adapter).
 * Regra: AUC-RT-01 / consistencia-e-concorrencia.
 */
export abstract class RealtimePublisher {
  abstract publish(message: RealtimeBroadcastEvent): void;
  abstract registerBroadcaster(
    namespace: string,
    handler: RealtimeBroadcasterFn,
  ): void;
  abstract unregisterBroadcaster(namespace: string): void;
}
