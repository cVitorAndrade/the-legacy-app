import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export const FEDERATION_JOIN_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
] as const;

export type FederationJoinRequestStatus =
  (typeof FEDERATION_JOIN_REQUEST_STATUSES)[number];

export const MAX_JOIN_REQUEST_MESSAGE_LENGTH = 240;

const VALID_STATUSES = new Set<string>(FEDERATION_JOIN_REQUEST_STATUSES);

export interface FederationJoinRequestProps {
  federationId: string;
  userId: string;
  message: string | null;
  status: FederationJoinRequestStatus;
  reviewedByUserId: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Regra: FED-MEM-12
export class FederationJoinRequest {
  private readonly _id: string;
  private readonly props: FederationJoinRequestProps;

  constructor(
    props: Replace<
      FederationJoinRequestProps,
      {
        message?: string | null;
        status?: FederationJoinRequestStatus;
        reviewedByUserId?: string | null;
        reviewedAt?: Date | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    const userId = props.userId.trim();
    if (!federationId || !userId) {
      throw new DomainError(
        'federationId e userId são obrigatórios no pedido de entrada.',
        { code: 'INVALID_JOIN_REQUEST' },
      );
    }

    const status = props.status ?? 'pending';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de pedido de entrada inválido.', {
        code: 'INVALID_JOIN_REQUEST',
      });
    }

    const message = props.message?.trim() || null;
    if (message && message.length > MAX_JOIN_REQUEST_MESSAGE_LENGTH) {
      throw new DomainError(
        `A mensagem do pedido de entrada deve ter no máximo ${MAX_JOIN_REQUEST_MESSAGE_LENGTH} caracteres.`,
        { code: 'INVALID_JOIN_REQUEST' },
      );
    }

    const reviewedByUserId = props.reviewedByUserId?.trim() || null;
    const reviewedAt = props.reviewedAt ?? null;
    const isReviewedStatus = status === 'approved' || status === 'rejected';
    if (isReviewedStatus && reviewedAt === null) {
      throw new DomainError(
        'Pedido aprovado ou recusado deve possuir reviewedAt.',
        { code: 'INVALID_JOIN_REQUEST' },
      );
    }
    if (
      !isReviewedStatus &&
      (reviewedAt !== null || reviewedByUserId !== null)
    ) {
      throw new DomainError(
        'Pedido pendente ou cancelado não pode possuir dados de revisão.',
        { code: 'INVALID_JOIN_REQUEST' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      userId,
      message,
      status,
      reviewedByUserId,
      reviewedAt,
      createdAt: now,
      updatedAt: props.updatedAt ?? now,
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get userId(): string {
    return this.props.userId;
  }
  get message(): string | null {
    return this.props.message;
  }
  get status(): FederationJoinRequestStatus {
    return this.props.status;
  }
  get reviewedByUserId(): string | null {
    return this.props.reviewedByUserId;
  }
  get reviewedAt(): Date | null {
    return this.props.reviewedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  approve(params: {
    reviewedByUserId: string;
    now: Date;
  }): FederationJoinRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas pedidos de entrada pendentes podem ser aprovados.',
        { code: 'JOIN_REQUEST_NOT_PENDING' },
      );
    }

    return new FederationJoinRequest(
      {
        ...this.props,
        status: 'approved',
        reviewedByUserId: params.reviewedByUserId.trim(),
        reviewedAt: params.now,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  reject(params: {
    reviewedByUserId: string;
    now: Date;
  }): FederationJoinRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas pedidos de entrada pendentes podem ser recusados.',
        { code: 'JOIN_REQUEST_NOT_PENDING' },
      );
    }

    return new FederationJoinRequest(
      {
        ...this.props,
        status: 'rejected',
        reviewedByUserId: params.reviewedByUserId.trim(),
        reviewedAt: params.now,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  cancel(now: Date): FederationJoinRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas pedidos de entrada pendentes podem ser cancelados.',
        { code: 'JOIN_REQUEST_NOT_PENDING' },
      );
    }

    return new FederationJoinRequest(
      {
        ...this.props,
        status: 'cancelled',
        reviewedByUserId: null,
        reviewedAt: null,
        updatedAt: now,
      },
      this._id,
    );
  }
}
