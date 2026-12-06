import { randomUUID } from 'crypto';
import { Replace } from 'src/utils/replace';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import type { JsonObject } from 'src/shared/domain/types/json.type';

export type AuditJsonPayload = JsonObject;

function normalizeOptionalString(value?: string | null): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export interface AuditLogProps {
  federationId: string | null;
  actorUserId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: AuditJsonPayload | null;
  after: AuditJsonPayload | null;
  metadata: AuditJsonPayload | null;
  ipAddress: string | null;
  correlationId: string | null;
  createdAt: Date;
}

export class AuditLog {
  private readonly _id: string;
  private readonly props: AuditLogProps;

  constructor(
    props: Replace<
      AuditLogProps,
      {
        federationId?: string | null;
        actorUserId?: string | null;
        actorRole?: string | null;
        before?: AuditJsonPayload | null;
        after?: AuditJsonPayload | null;
        metadata?: AuditJsonPayload | null;
        ipAddress?: string | null;
        correlationId?: string | null;
        createdAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.action.trim()) {
      throw new DomainError('A ação do log de auditoria é obrigatória.', {
        code: 'INVALID_AUDIT_LOG_ACTION',
      });
    }

    if (!props.entityType.trim() || !props.entityId.trim()) {
      throw new DomainError(
        'A entidade alvo do log de auditoria é obrigatória.',
        {
          code: 'INVALID_AUDIT_LOG_ENTITY',
        },
      );
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId: normalizeOptionalString(props.federationId),
      actorUserId: normalizeOptionalString(props.actorUserId),
      actorRole: normalizeOptionalString(props.actorRole),
      action: props.action.trim(),
      entityType: props.entityType.trim(),
      entityId: props.entityId.trim(),
      before: props.before ?? null,
      after: props.after ?? null,
      metadata: props.metadata ?? null,
      ipAddress: normalizeOptionalString(props.ipAddress),
      correlationId: normalizeOptionalString(props.correlationId),
      createdAt: props.createdAt ?? new Date(),
    };
  }

  get id(): string {
    return this._id;
  }

  get federationId(): string | null {
    return this.props.federationId;
  }

  get actorUserId(): string | null {
    return this.props.actorUserId;
  }

  get actorRole(): string | null {
    return this.props.actorRole;
  }

  get action(): string {
    return this.props.action;
  }

  get entityType(): string {
    return this.props.entityType;
  }

  get entityId(): string {
    return this.props.entityId;
  }

  get before(): AuditJsonPayload | null {
    return this.props.before;
  }

  get after(): AuditJsonPayload | null {
    return this.props.after;
  }

  get metadata(): AuditJsonPayload | null {
    return this.props.metadata;
  }

  get ipAddress(): string | null {
    return this.props.ipAddress;
  }

  get correlationId(): string | null {
    return this.props.correlationId;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }
}
