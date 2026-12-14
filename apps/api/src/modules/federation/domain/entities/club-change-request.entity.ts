import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export const CLUB_CHANGE_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
] as const;

export type ClubChangeRequestStatus =
  (typeof CLUB_CHANGE_REQUEST_STATUSES)[number];

export const MAX_CLUB_CHANGE_REASON_LENGTH = 240;

const VALID_STATUSES = new Set<string>(CLUB_CHANGE_REQUEST_STATUSES);

export interface ClubChangeRequestProps {
  federationId: string;
  seasonId: string;
  memberId: string;
  currentClubId: string;
  requestedClubId: string | null;
  reason: string | null;
  status: ClubChangeRequestStatus;
  reviewedByUserId: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Regra: FED-MEM-10
export class ClubChangeRequest {
  private readonly _id: string;
  private readonly props: ClubChangeRequestProps;

  constructor(
    props: Replace<
      ClubChangeRequestProps,
      {
        requestedClubId?: string | null;
        reason?: string | null;
        status?: ClubChangeRequestStatus;
        reviewedByUserId?: string | null;
        reviewedAt?: Date | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    const seasonId = props.seasonId.trim();
    const memberId = props.memberId.trim();
    const currentClubId = props.currentClubId.trim();

    if (!federationId || !seasonId || !memberId || !currentClubId) {
      throw new DomainError(
        'federationId, seasonId, memberId e currentClubId são obrigatórios na solicitação de troca/liberação.',
        { code: 'INVALID_CLUB_CHANGE_REQUEST' },
      );
    }

    const status = props.status ?? 'pending';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de solicitação de troca inválido.', {
        code: 'INVALID_CLUB_CHANGE_REQUEST',
      });
    }

    const requestedClubId = props.requestedClubId?.trim() || null;
    if (requestedClubId !== null && requestedClubId === currentClubId) {
      throw new DomainError(
        'O clube solicitado para troca deve ser diferente do clube atual.',
        { code: 'SAME_CLUB_CHANGE_REQUEST' },
      );
    }

    const reason = props.reason?.trim() || null;
    if (reason && reason.length > MAX_CLUB_CHANGE_REASON_LENGTH) {
      throw new DomainError(
        `A justificativa deve ter no máximo ${MAX_CLUB_CHANGE_REASON_LENGTH} caracteres.`,
        { code: 'INVALID_CLUB_CHANGE_REQUEST' },
      );
    }

    const reviewedByUserId = props.reviewedByUserId?.trim() || null;
    const reviewedAt = props.reviewedAt ?? null;
    const isReviewedStatus = status === 'approved' || status === 'rejected';
    if (isReviewedStatus && reviewedAt === null) {
      throw new DomainError(
        'Solicitação aprovada ou recusada deve possuir reviewedAt.',
        { code: 'INVALID_CLUB_CHANGE_REQUEST' },
      );
    }
    if (
      !isReviewedStatus &&
      (reviewedAt !== null || reviewedByUserId !== null)
    ) {
      throw new DomainError(
        'Solicitação pendente ou cancelada não pode possuir dados de revisão.',
        { code: 'INVALID_CLUB_CHANGE_REQUEST' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      seasonId,
      memberId,
      currentClubId,
      requestedClubId,
      reason,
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
  get seasonId(): string {
    return this.props.seasonId;
  }
  get memberId(): string {
    return this.props.memberId;
  }
  get currentClubId(): string {
    return this.props.currentClubId;
  }
  get requestedClubId(): string | null {
    return this.props.requestedClubId;
  }
  get reason(): string | null {
    return this.props.reason;
  }
  get status(): ClubChangeRequestStatus {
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
  get isReleaseOnly(): boolean {
    return this.props.requestedClubId === null;
  }

  approve(params: { reviewedByUserId: string; now: Date }): ClubChangeRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas solicitações pendentes podem ser aprovadas.',
        { code: 'CLUB_CHANGE_REQUEST_NOT_PENDING' },
      );
    }

    return new ClubChangeRequest(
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

  reject(params: { reviewedByUserId: string; now: Date }): ClubChangeRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas solicitações pendentes podem ser recusadas.',
        { code: 'CLUB_CHANGE_REQUEST_NOT_PENDING' },
      );
    }

    return new ClubChangeRequest(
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

  cancel(now: Date): ClubChangeRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas solicitações pendentes podem ser canceladas.',
        { code: 'CLUB_CHANGE_REQUEST_NOT_PENDING' },
      );
    }

    return new ClubChangeRequest(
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
