import { randomUUID } from 'crypto';
import { Replace } from 'src/utils/replace';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import type { JsonObject } from 'src/shared/domain/types/json.type';
import { OutboxEventStatus } from '../enums/outbox-event-status.enum';

export type OutboxPayload = JsonObject;

function normalizeOptionalString(value?: string | null): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export interface OutboxEventProps {
  federationId: string | null;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: OutboxPayload;
  correlationId: string | null;
  status: OutboxEventStatus;
  attempts: number;
  availableAt: Date;
  processedAt: Date | null;
  lastError: string | null;
  createdAt: Date;
}

export class OutboxEvent {
  private readonly _id: string;
  private readonly props: OutboxEventProps;

  constructor(
    props: Replace<
      OutboxEventProps,
      {
        federationId?: string | null;
        correlationId?: string | null;
        status?: OutboxEventStatus;
        attempts?: number;
        availableAt?: Date;
        processedAt?: Date | null;
        lastError?: string | null;
        createdAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.aggregateType.trim() ||
      !props.aggregateId.trim() ||
      !props.eventType.trim()
    ) {
      throw new DomainError(
        'AggregateType, aggregateId e eventType são obrigatórios no evento de outbox.',
        {
          code: 'INVALID_OUTBOX_EVENT',
        },
      );
    }

    const attempts = props.attempts ?? 0;
    if (!Number.isInteger(attempts) || attempts < 0) {
      throw new DomainError(
        'A contagem de tentativas do evento de outbox deve ser um inteiro não negativo.',
        {
          code: 'INVALID_OUTBOX_ATTEMPTS',
        },
      );
    }

    const now = props.createdAt ?? new Date();

    this._id = id ?? randomUUID();
    this.props = {
      federationId: normalizeOptionalString(props.federationId),
      aggregateType: props.aggregateType.trim(),
      aggregateId: props.aggregateId.trim(),
      eventType: props.eventType.trim(),
      payload: props.payload,
      correlationId: normalizeOptionalString(props.correlationId),
      status: props.status ?? OutboxEventStatus.PENDING,
      attempts,
      availableAt: props.availableAt ?? now,
      processedAt: props.processedAt ?? null,
      lastError: props.lastError ?? null,
      createdAt: now,
    };
  }

  get id(): string {
    return this._id;
  }

  get federationId(): string | null {
    return this.props.federationId;
  }

  get aggregateType(): string {
    return this.props.aggregateType;
  }

  get aggregateId(): string {
    return this.props.aggregateId;
  }

  get eventType(): string {
    return this.props.eventType;
  }

  get payload(): OutboxPayload {
    return this.props.payload;
  }

  get correlationId(): string | null {
    return this.props.correlationId;
  }

  get status(): OutboxEventStatus {
    return this.props.status;
  }

  get attempts(): number {
    return this.props.attempts;
  }

  get availableAt(): Date {
    return this.props.availableAt;
  }

  get processedAt(): Date | null {
    return this.props.processedAt;
  }

  get lastError(): string | null {
    return this.props.lastError;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  markProcessed(processedAt: Date): void {
    if (this.props.status !== OutboxEventStatus.PENDING) {
      throw new DomainError(
        'Somente eventos pendentes podem ser marcados como processados.',
        {
          code: 'OUTBOX_EVENT_INVALID_TRANSITION',
          kind: 'CONFLICT',
        },
      );
    }

    this.props.status = OutboxEventStatus.PROCESSED;
    this.props.processedAt = processedAt;
    this.props.lastError = null;
  }

  markFailed(errorMessage: string, retryAt?: Date): void {
    if (this.props.status !== OutboxEventStatus.PENDING) {
      throw new DomainError(
        'Somente eventos pendentes podem registrar falha de processamento.',
        {
          code: 'OUTBOX_EVENT_INVALID_TRANSITION',
          kind: 'CONFLICT',
        },
      );
    }

    const normalizedError = errorMessage.trim();
    if (!normalizedError) {
      throw new DomainError(
        'A mensagem de erro do evento de outbox é obrigatória.',
        {
          code: 'INVALID_OUTBOX_ERROR_MESSAGE',
        },
      );
    }

    this.props.attempts += 1;
    this.props.lastError = normalizedError;

    if (retryAt) {
      this.props.status = OutboxEventStatus.PENDING;
      this.props.availableAt = retryAt;
    } else {
      this.props.status = OutboxEventStatus.FAILED;
    }
  }
}
