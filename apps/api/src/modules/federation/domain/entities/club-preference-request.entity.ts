import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export const CLUB_PREFERENCE_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
] as const;

export type ClubPreferenceRequestStatus =
  (typeof CLUB_PREFERENCE_REQUEST_STATUSES)[number];

export const MAX_CLUB_PREFERENCES = 3;
export const MAX_PREFERENCE_NOTE_LENGTH = 240;

const VALID_STATUSES = new Set<string>(CLUB_PREFERENCE_REQUEST_STATUSES);

export interface ClubPreferenceRequestProps {
  federationId: string;
  seasonId: string;
  memberId: string;
  preferredClubIds: string[];
  anyAvailableClub: boolean;
  note: string | null;
  status: ClubPreferenceRequestStatus;
  assignedClubId: string | null;
  resolvedByUserId: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Regra: FED-MEM-04, FED-MEM-12
export class ClubPreferenceRequest {
  private readonly _id: string;
  private readonly props: ClubPreferenceRequestProps;

  constructor(
    props: Replace<
      ClubPreferenceRequestProps,
      {
        preferredClubIds?: string[];
        anyAvailableClub?: boolean;
        note?: string | null;
        status?: ClubPreferenceRequestStatus;
        assignedClubId?: string | null;
        resolvedByUserId?: string | null;
        resolvedAt?: Date | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    const seasonId = props.seasonId.trim();
    const memberId = props.memberId.trim();
    if (!federationId || !seasonId || !memberId) {
      throw new DomainError(
        'federationId, seasonId e memberId são obrigatórios no pedido de preferência.',
        { code: 'INVALID_CLUB_PREFERENCE_REQUEST' },
      );
    }

    const status = props.status ?? 'pending';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de pedido de preferência inválido.', {
        code: 'INVALID_CLUB_PREFERENCE_REQUEST',
      });
    }

    const preferredClubIds = (props.preferredClubIds ?? [])
      .map((item) => item.trim())
      .filter(Boolean);
    const anyAvailableClub = props.anyAvailableClub ?? false;

    if (preferredClubIds.length > MAX_CLUB_PREFERENCES) {
      throw new DomainError(
        `Escolha no máximo ${MAX_CLUB_PREFERENCES} clubes na lista de preferências.`,
        { code: 'TOO_MANY_PREFERENCES' },
      );
    }

    const uniqueIds = new Set(preferredClubIds);
    if (uniqueIds.size !== preferredClubIds.length) {
      throw new DomainError(
        'Um mesmo clube não pode aparecer duplicado na lista de preferências.',
        { code: 'DUPLICATE_PREFERENCE' },
      );
    }

    if (!anyAvailableClub && preferredClubIds.length === 0) {
      throw new DomainError(
        'Selecione entre 1 e 3 clubes em ordem de preferência ou marque que aceita qualquer clube disponível.',
        { code: 'EMPTY_PREFERENCES' },
      );
    }

    const note = props.note?.trim() || null;
    if (note && note.length > MAX_PREFERENCE_NOTE_LENGTH) {
      throw new DomainError(
        `A observação deve ter no máximo ${MAX_PREFERENCE_NOTE_LENGTH} caracteres.`,
        { code: 'NOTE_TOO_LONG' },
      );
    }

    const assignedClubId = props.assignedClubId?.trim() || null;
    const resolvedByUserId = props.resolvedByUserId?.trim() || null;
    const resolvedAt = props.resolvedAt ?? null;

    if (status === 'approved' && (!assignedClubId || resolvedAt === null)) {
      throw new DomainError(
        'Pedido aprovado exige assignedClubId e resolvedAt.',
        { code: 'INVALID_CLUB_PREFERENCE_REQUEST' },
      );
    }
    if (
      status === 'rejected' &&
      (assignedClubId !== null || resolvedAt === null)
    ) {
      throw new DomainError(
        'Pedido recusado exige resolvedAt e assignedClubId nulo.',
        { code: 'INVALID_CLUB_PREFERENCE_REQUEST' },
      );
    }
    if (
      (status === 'pending' || status === 'cancelled') &&
      (assignedClubId !== null ||
        resolvedAt !== null ||
        resolvedByUserId !== null)
    ) {
      throw new DomainError(
        'Pedido pendente ou cancelado não pode possuir dados de resolução.',
        { code: 'INVALID_CLUB_PREFERENCE_REQUEST' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      seasonId,
      memberId,
      preferredClubIds,
      anyAvailableClub,
      note,
      status,
      assignedClubId,
      resolvedByUserId,
      resolvedAt,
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
  get preferredClubIds(): string[] {
    return [...this.props.preferredClubIds];
  }
  get anyAvailableClub(): boolean {
    return this.props.anyAvailableClub;
  }
  get note(): string | null {
    return this.props.note;
  }
  get status(): ClubPreferenceRequestStatus {
    return this.props.status;
  }
  get assignedClubId(): string | null {
    return this.props.assignedClubId;
  }
  get resolvedByUserId(): string | null {
    return this.props.resolvedByUserId;
  }
  get resolvedAt(): Date | null {
    return this.props.resolvedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  approve(params: {
    assignedClubId: string;
    resolvedByUserId: string;
    now: Date;
  }): ClubPreferenceRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas pedidos de preferência pendentes podem ser aprovados.',
        { code: 'PREFERENCE_REQUEST_NOT_PENDING' },
      );
    }

    return new ClubPreferenceRequest(
      {
        ...this.props,
        status: 'approved',
        assignedClubId: params.assignedClubId.trim(),
        resolvedByUserId: params.resolvedByUserId.trim(),
        resolvedAt: params.now,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  reject(params: {
    resolvedByUserId: string;
    now: Date;
  }): ClubPreferenceRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas pedidos de preferência pendentes podem ser recusados.',
        { code: 'PREFERENCE_REQUEST_NOT_PENDING' },
      );
    }

    return new ClubPreferenceRequest(
      {
        ...this.props,
        status: 'rejected',
        assignedClubId: null,
        resolvedByUserId: params.resolvedByUserId.trim(),
        resolvedAt: params.now,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  cancel(now: Date): ClubPreferenceRequest {
    if (this.props.status !== 'pending') {
      throw new DomainError(
        'Apenas pedidos de preferência pendentes podem ser cancelados.',
        { code: 'PREFERENCE_REQUEST_NOT_PENDING' },
      );
    }

    return new ClubPreferenceRequest(
      {
        ...this.props,
        status: 'cancelled',
        assignedClubId: null,
        resolvedByUserId: null,
        resolvedAt: null,
        updatedAt: now,
      },
      this._id,
    );
  }
}
