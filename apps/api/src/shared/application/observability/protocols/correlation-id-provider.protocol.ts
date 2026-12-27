export abstract class CorrelationIdProvider {
  abstract getCorrelationId(): string | null;
}
