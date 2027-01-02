import {
  COMPETITION_ROUND_STATUSES,
  type CompetitionRoundStatus,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

const VALID_STATUSES = new Set<string>(COMPETITION_ROUND_STATUSES);

export interface MatchRoundProps {
  federationId: string;
  seasonId: string;
  competitionId: string;
  stageId: string;
  roundNumber: number;
  label: string;
  opensAt: Date | null;
  closesAt: Date | null;
  graceEndsAt: Date | null;
  extendedClosesAt: Date | null;
  status: CompetitionRoundStatus;
  closedAt: Date | null;
  payrollBilledAt: Date | null;
  trainingProcessedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Entidade de rodada operacional do contexto `match` (tabela `competition_rounds`).
 * Regra: MAT-PRZ-01, CMP-CAL-02, FIN-SAL-01, PLT-TIM-01 (A07-04, A18-05, A18-12).
 */
export class MatchRound {
  private _id: string;
  private props: MatchRoundProps;

  constructor(
    props: Replace<
      MatchRoundProps,
      {
        opensAt?: Date | null;
        closesAt?: Date | null;
        graceEndsAt?: Date | null;
        extendedClosesAt?: Date | null;
        status?: CompetitionRoundStatus;
        closedAt?: Date | null;
        payrollBilledAt?: Date | null;
        trainingProcessedAt?: Date | null;
        version?: number;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.competitionId.trim() ||
      !props.stageId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes em MatchRound.',
        { code: 'MATCH_ROUND_ACTION_FORBIDDEN' },
      );
    }

    if (!Number.isInteger(props.roundNumber) || props.roundNumber < 1) {
      throw new DomainError('roundNumber deve ser inteiro >= 1.', {
        code: 'MATCH_ROUND_ACTION_FORBIDDEN',
      });
    }

    const label = props.label.trim();
    if (label.length < 1 || label.length > 80) {
      throw new DomainError(
        'label da rodada deve ter entre 1 e 80 caracteres.',
        {
          code: 'MATCH_ROUND_ACTION_FORBIDDEN',
        },
      );
    }

    const status = props.status ?? 'pending';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError(`status de rodada inválido: "${String(status)}".`, {
        code: 'MATCH_ROUND_ACTION_FORBIDDEN',
      });
    }

    const opensAt = props.opensAt ?? null;
    const closesAt = props.closesAt ?? null;
    const graceEndsAt = props.graceEndsAt ?? null;
    const extendedClosesAt = props.extendedClosesAt ?? null;
    const closedAt = props.closedAt ?? null;
    const version = props.version ?? 1;

    if (status !== 'pending' && opensAt === null) {
      throw new DomainError(
        'Rodada não pendente exige opensAt preenchido em UTC.',
        { code: 'MATCH_ROUND_ACTION_FORBIDDEN' },
      );
    }
    if (
      closesAt !== null &&
      opensAt !== null &&
      closesAt.getTime() <= opensAt.getTime()
    ) {
      throw new DomainError(
        'closesAt deve ser estritamente posterior a opensAt.',
        { code: 'MATCH_ROUND_ACTION_FORBIDDEN' },
      );
    }
    if (
      graceEndsAt !== null &&
      (closesAt === null || graceEndsAt.getTime() < closesAt.getTime())
    ) {
      throw new DomainError(
        'graceEndsAt exige closesAt e deve ser >= closesAt.',
        { code: 'MATCH_ROUND_ACTION_FORBIDDEN' },
      );
    }
    if (
      extendedClosesAt !== null &&
      (closesAt === null ||
        extendedClosesAt.getTime() <= (graceEndsAt ?? closesAt).getTime())
    ) {
      throw new DomainError(
        'extendedClosesAt deve ser estritamente posterior a graceEndsAt/closesAt.',
        { code: 'MATCH_ROUND_ACTION_FORBIDDEN' },
      );
    }
    if (status === 'grace' && (closesAt === null || graceEndsAt === null)) {
      throw new DomainError('Rodada em "grace" exige closesAt e graceEndsAt.', {
        code: 'MATCH_ROUND_ACTION_FORBIDDEN',
      });
    }
    if (status === 'extended' && extendedClosesAt === null) {
      throw new DomainError('Rodada em "extended" exige extendedClosesAt.', {
        code: 'MATCH_ROUND_ACTION_FORBIDDEN',
      });
    }
    if ((status === 'closed') !== (closedAt !== null)) {
      throw new DomainError(
        'closedAt deve estar preenchido exclusivamente quando status === "closed".',
        { code: 'MATCH_ROUND_ACTION_FORBIDDEN' },
      );
    }
    if (
      closedAt !== null &&
      opensAt !== null &&
      closedAt.getTime() < opensAt.getTime()
    ) {
      throw new DomainError('closedAt não pode ser anterior a opensAt.', {
        code: 'MATCH_ROUND_ACTION_FORBIDDEN',
      });
    }
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('version de MatchRound deve ser inteiro >= 1.', {
        code: 'MATCH_ROUND_ACTION_FORBIDDEN',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionId: props.competitionId.trim(),
      stageId: props.stageId.trim(),
      roundNumber: props.roundNumber,
      label,
      opensAt,
      closesAt,
      graceEndsAt,
      extendedClosesAt,
      status,
      closedAt,
      payrollBilledAt: props.payrollBilledAt ?? null,
      trainingProcessedAt: props.trainingProcessedAt ?? null,
      version,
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
  get competitionId(): string {
    return this.props.competitionId;
  }
  get stageId(): string {
    return this.props.stageId;
  }
  get roundNumber(): number {
    return this.props.roundNumber;
  }
  get label(): string {
    return this.props.label;
  }
  get opensAt(): Date | null {
    return this.props.opensAt;
  }
  get closesAt(): Date | null {
    return this.props.closesAt;
  }
  get graceEndsAt(): Date | null {
    return this.props.graceEndsAt;
  }
  get extendedClosesAt(): Date | null {
    return this.props.extendedClosesAt;
  }
  get status(): CompetitionRoundStatus {
    return this.props.status;
  }
  get closedAt(): Date | null {
    return this.props.closedAt;
  }
  get payrollBilledAt(): Date | null {
    return this.props.payrollBilledAt;
  }
  get trainingProcessedAt(): Date | null {
    return this.props.trainingProcessedAt;
  }
  get version(): number {
    return this.props.version;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  get effectiveClosesAt(): Date | null {
    return this.props.extendedClosesAt ?? this.props.closesAt;
  }

  get isOpenForPlay(): boolean {
    return (
      this.props.status === 'open' ||
      this.props.status === 'grace' ||
      this.props.status === 'extended'
    );
  }

  withUpdate(
    patch: Partial<
      Omit<
        MatchRoundProps,
        | 'federationId'
        | 'seasonId'
        | 'competitionId'
        | 'stageId'
        | 'roundNumber'
        | 'createdAt'
      >
    >,
  ): MatchRound {
    return new MatchRound(
      {
        ...this.props,
        ...patch,
        version: patch.version ?? this.props.version + 1,
      },
      this._id,
    );
  }
}
