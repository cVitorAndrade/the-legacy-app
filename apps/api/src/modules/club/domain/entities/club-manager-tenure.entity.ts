import { randomUUID } from 'crypto';
import {
  CLUB_BINDING_ORIGINS,
  ClubBindingOrigin,
} from 'src/shared/domain/enums/club-binding-origin.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export { CLUB_BINDING_ORIGINS as CLUB_MANAGER_TENURE_BINDING_ORIGINS };
export type ClubManagerTenureBindingOrigin = ClubBindingOrigin;

export const CLUB_MANAGER_TENURE_END_REASONS = [
  'club_change_approved',
  'club_release_approved',
  'admin_unassigned',
  'member_removed',
  'federation_archived',
] as const;

export type ClubManagerTenureEndReason =
  (typeof CLUB_MANAGER_TENURE_END_REASONS)[number];

const VALID_BINDING_ORIGINS = new Set<string>(CLUB_BINDING_ORIGINS);
const VALID_END_REASONS = new Set<string>(CLUB_MANAGER_TENURE_END_REASONS);

export interface ClubManagerTenureProps {
  federationId: string;
  clubId: string;
  memberId: string;
  startedSeasonId: string;
  endedSeasonId: string | null;
  bindingOrigin: ClubManagerTenureBindingOrigin;
  startedAt: Date;
  endedAt: Date | null;
  endReason: ClubManagerTenureEndReason | null;
}

/**
 * Regra: FED-MEM-11 — Histórico imutável de mandatos de técnicos por clube/federação.
 * Cada vínculo ativo corresponde a exatamente 1 registro com `endedAt = null`
 * (reforçado por índices únicos parciais por `clubId` e `memberId` no PostgreSQL).
 */
export class ClubManagerTenure {
  private readonly _id: string;
  private readonly props: ClubManagerTenureProps;

  constructor(
    props: Replace<
      ClubManagerTenureProps,
      {
        endedSeasonId?: string | null;
        startedAt?: Date;
        endedAt?: Date | null;
        endReason?: ClubManagerTenureEndReason | null;
      }
    >,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    const clubId = props.clubId.trim();
    const memberId = props.memberId.trim();
    const startedSeasonId = props.startedSeasonId.trim();

    if (!federationId || !clubId || !memberId || !startedSeasonId) {
      throw new DomainError(
        'federationId, clubId, memberId e startedSeasonId são obrigatórios em ClubManagerTenure.',
        { code: 'INVALID_CLUB_MANAGER_TENURE' },
      );
    }

    if (!VALID_BINDING_ORIGINS.has(props.bindingOrigin)) {
      throw new DomainError(
        'Origem de vínculo inválida para ClubManagerTenure.',
        { code: 'INVALID_CLUB_MANAGER_TENURE' },
      );
    }

    const startedAt = props.startedAt ?? new Date();
    const endedAt = props.endedAt ?? null;
    const endedSeasonId = props.endedSeasonId?.trim() || null;
    const endReason = props.endReason ?? null;

    if (endReason !== null && !VALID_END_REASONS.has(endReason)) {
      throw new DomainError(
        'Motivo de encerramento inválido para ClubManagerTenure.',
        { code: 'INVALID_CLUB_MANAGER_TENURE' },
      );
    }

    if (endedAt === null && (endedSeasonId !== null || endReason !== null)) {
      throw new DomainError(
        'Mandato ativo (endedAt nulo) não pode definir endedSeasonId ou endReason.',
        { code: 'INVALID_CLUB_MANAGER_TENURE' },
      );
    }

    // Regra: FED-MEM-11 (A16-10) — mandato encerrado exige endReason preenchido
    if (endedAt !== null && endReason === null) {
      throw new DomainError(
        'Mandato encerrado (endedAt preenchido) exige endReason informado.',
        { code: 'INVALID_CLUB_MANAGER_TENURE' },
      );
    }

    if (endedAt !== null && endedAt.getTime() < startedAt.getTime()) {
      throw new DomainError(
        'Data de encerramento do mandato não pode ser anterior ao início.',
        { code: 'INVALID_CLUB_MANAGER_TENURE' },
      );
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      clubId,
      memberId,
      startedSeasonId,
      endedSeasonId,
      bindingOrigin: props.bindingOrigin,
      startedAt,
      endedAt,
      endReason,
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get clubId(): string {
    return this.props.clubId;
  }
  get memberId(): string {
    return this.props.memberId;
  }
  get startedSeasonId(): string {
    return this.props.startedSeasonId;
  }
  get endedSeasonId(): string | null {
    return this.props.endedSeasonId;
  }
  get bindingOrigin(): ClubManagerTenureBindingOrigin {
    return this.props.bindingOrigin;
  }
  get startedAt(): Date {
    return this.props.startedAt;
  }
  get endedAt(): Date | null {
    return this.props.endedAt;
  }
  get endReason(): ClubManagerTenureEndReason | null {
    return this.props.endReason;
  }
  get isActive(): boolean {
    return this.props.endedAt === null;
  }

  close(params: {
    endedAt: Date;
    endedSeasonId?: string | null;
    endReason: ClubManagerTenureEndReason;
  }): ClubManagerTenure {
    if (!this.isActive) {
      throw new DomainError('Mandato de técnico já está encerrado.', {
        code: 'CLUB_MANAGER_TENURE_ALREADY_CLOSED',
      });
    }

    return new ClubManagerTenure(
      {
        ...this.props,
        endedAt: params.endedAt,
        endedSeasonId: params.endedSeasonId ?? null,
        endReason: params.endReason,
      },
      this._id,
    );
  }
}
