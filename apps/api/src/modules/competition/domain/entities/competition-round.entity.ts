import {
  COMPETITION_ROUND_STATUSES,
  TROPHY_CATEGORIES,
  type CompetitionRoundStatus,
  type TrophyCategory,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { Replace } from 'src/utils/replace';

const VALID_ROUND_STATUSES = new Set<string>(COMPETITION_ROUND_STATUSES);
const VALID_TROPHY_CATEGORIES = new Set<string>(TROPHY_CATEGORIES);

export interface CompetitionRoundProps {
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
 * Regra: MAT-PRZ-01, FIN-SAL-01, PLT-TIM-01 (A07-11, A18-12)
 */
export class CompetitionRound {
  private _id: string;
  private props: CompetitionRoundProps;

  constructor(
    props: Replace<
      CompetitionRoundProps,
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
        'Identificadores obrigatórios ausentes em CompetitionRound.',
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }

    if (!Number.isInteger(props.roundNumber) || props.roundNumber < 1) {
      throw new DomainError('roundNumber deve ser inteiro >= 1.', {
        code: 'INVALID_COMPETITION_ROUND',
      });
    }

    const label = props.label.trim();
    if (label.length < 1 || label.length > 80) {
      throw new DomainError(
        'label da rodada deve ter entre 1 e 80 caracteres.',
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }

    const status = props.status ?? 'pending';
    if (!VALID_ROUND_STATUSES.has(status)) {
      throw new DomainError(`status de rodada inválido: "${status}".`, {
        code: 'INVALID_COMPETITION_ROUND',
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
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }
    if (
      closesAt !== null &&
      opensAt !== null &&
      closesAt.getTime() <= opensAt.getTime()
    ) {
      throw new DomainError(
        'closesAt deve ser estritamente maior que opensAt.',
        {
          code: 'INVALID_COMPETITION_ROUND',
        },
      );
    }
    if (
      graceEndsAt !== null &&
      (closesAt === null || graceEndsAt.getTime() < closesAt.getTime())
    ) {
      throw new DomainError(
        'graceEndsAt exige closesAt e deve ser >= closesAt.',
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }
    if (
      extendedClosesAt !== null &&
      (closesAt === null ||
        extendedClosesAt.getTime() <= (graceEndsAt ?? closesAt).getTime())
    ) {
      throw new DomainError(
        'extendedClosesAt deve ser maior que graceEndsAt/closesAt.',
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }
    if (status === 'grace' && (closesAt === null || graceEndsAt === null)) {
      throw new DomainError(
        'Rodada em status "grace" exige closesAt e graceEndsAt.',
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }
    if (status === 'extended' && extendedClosesAt === null) {
      throw new DomainError(
        'Rodada em status "extended" exige extendedClosesAt.',
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }
    if ((status === 'closed') !== (closedAt !== null)) {
      throw new DomainError(
        'closedAt deve estar preenchido exclusivamente quando status === "closed".',
        { code: 'INVALID_COMPETITION_ROUND' },
      );
    }
    if (
      closedAt !== null &&
      opensAt !== null &&
      closedAt.getTime() < opensAt.getTime()
    ) {
      throw new DomainError('closedAt não pode ser anterior a opensAt.', {
        code: 'INVALID_COMPETITION_ROUND',
      });
    }
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('version deve ser inteiro >= 1.', {
        code: 'INVALID_COMPETITION_ROUND',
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
}

export interface TrophyProps {
  federationId: string;
  seasonId: string;
  competitionSeriesId: string | null;
  competitionId: string | null;
  clubId: string | null;
  managerMemberId: string | null;
  userId: string | null;
  playerId: string | null;
  category: TrophyCategory;
  title: string;
  trophyAssetUrl: string | null;
  snapshotMeta: JsonObject;
  awardedAt: Date;
  createdAt: Date;
}

/**
 * Regra: GAM-TRF-01, IDN-DEL-01 (A17-07, A17-12, ADR 0005)
 */
export class Trophy {
  private _id: string;
  private props: TrophyProps;

  constructor(
    props: Replace<
      TrophyProps,
      {
        competitionSeriesId?: string | null;
        competitionId?: string | null;
        clubId?: string | null;
        managerMemberId?: string | null;
        userId?: string | null;
        playerId?: string | null;
        trophyAssetUrl?: string | null;
        snapshotMeta?: JsonObject;
        awardedAt?: Date;
        createdAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.federationId.trim() || !props.seasonId.trim()) {
      throw new DomainError(
        'federationId e seasonId são obrigatórios para criar um troféu.',
        { code: 'INVALID_TROPHY' },
      );
    }
    if (!VALID_TROPHY_CATEGORIES.has(props.category)) {
      throw new DomainError(
        `Categoria de troféu inválida: "${String(props.category)}".`,
        { code: 'INVALID_TROPHY' },
      );
    }
    const title = props.title.trim();
    if (title.length < 1 || title.length > 120) {
      throw new DomainError(
        'O título do troféu deve ter entre 1 e 120 caracteres.',
        { code: 'INVALID_TROPHY' },
      );
    }

    const clubId = props.clubId?.trim() || null;
    const managerMemberId = props.managerMemberId?.trim() || null;
    const userId = props.userId?.trim() || null;
    const playerId = props.playerId?.trim() || null;
    if (
      clubId === null &&
      managerMemberId === null &&
      userId === null &&
      playerId === null
    ) {
      throw new DomainError(
        'Um troféu exige pelo menos um destinatário (clube, técnico, usuário ou jogador).',
        { code: 'INVALID_TROPHY' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionSeriesId: props.competitionSeriesId?.trim() || null,
      competitionId: props.competitionId?.trim() || null,
      clubId,
      managerMemberId,
      userId,
      playerId,
      category: props.category,
      title,
      trophyAssetUrl: props.trophyAssetUrl?.trim() || null,
      snapshotMeta: props.snapshotMeta ?? {},
      awardedAt: props.awardedAt ?? now,
      createdAt: now,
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
  get competitionSeriesId(): string | null {
    return this.props.competitionSeriesId;
  }
  get competitionId(): string | null {
    return this.props.competitionId;
  }
  get clubId(): string | null {
    return this.props.clubId;
  }
  get managerMemberId(): string | null {
    return this.props.managerMemberId;
  }
  get userId(): string | null {
    return this.props.userId;
  }
  get playerId(): string | null {
    return this.props.playerId;
  }
  get category(): TrophyCategory {
    return this.props.category;
  }
  get title(): string {
    return this.props.title;
  }
  get trophyAssetUrl(): string | null {
    return this.props.trophyAssetUrl;
  }
  get snapshotMeta(): JsonObject {
    return this.props.snapshotMeta;
  }
  get awardedAt(): Date {
    return this.props.awardedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
