import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { Replace } from 'src/utils/replace';
import {
  COMPETITION_FORMATS,
  COMPETITION_KINDS,
  COMPETITION_STATUSES,
  CUP_CATEGORIES,
  CompetitionFormat,
  CompetitionKind,
  CompetitionStatus,
  CupCategory,
} from '../enums/competition.enum';

const VALID_KINDS = new Set<string>(COMPETITION_KINDS);
const VALID_CATEGORIES = new Set<string>(CUP_CATEGORIES);
const VALID_FORMATS = new Set<string>(COMPETITION_FORMATS);
const VALID_STATUSES = new Set<string>(COMPETITION_STATUSES);

export interface CompetitionProps {
  federationId: string;
  seasonId: string;
  seriesId: string;
  sourceClientId: string | null;
  kind: CompetitionKind;
  category: CupCategory | null;
  name: string;
  acronym: string;
  color: string;
  divisionLevel: number | null;
  clubsCount: number;
  format: CompetitionFormat;
  scheduleConfig: JsonObject;
  promotionSlots: number;
  relegationSlots: number;
  promotionPlayoffSlots: number;
  relegationPlayoffSlots: number;
  promotionDestinationId: string | null;
  relegationDestinationId: string | null;
  status: CompetitionStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class Competition {
  private _id: string;
  private props: CompetitionProps;

  constructor(
    props: Replace<
      CompetitionProps,
      {
        sourceClientId?: string | null;
        category?: CupCategory | null;
        divisionLevel?: number | null;
        promotionSlots?: number;
        relegationSlots?: number;
        promotionPlayoffSlots?: number;
        relegationPlayoffSlots?: number;
        promotionDestinationId?: string | null;
        relegationDestinationId?: string | null;
        status?: CompetitionStatus;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    // Regra: CMP-SER-01
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.seriesId.trim()
    ) {
      throw new DomainError(
        'federationId, seasonId e seriesId são obrigatórios para criar uma competição.',
        { code: 'INVALID_COMPETITION' },
      );
    }

    if (!VALID_KINDS.has(props.kind)) {
      throw new DomainError('Tipo de competição inválido.', {
        code: 'INVALID_COMPETITION',
      });
    }

    const name = props.name.trim();
    const acronym = props.acronym.trim().toUpperCase();
    if (name.length < 2 || acronym.length < 2) {
      throw new DomainError(
        'Nome e sigla da competição devem ter ao menos 2 caracteres.',
        { code: 'INVALID_COMPETITION' },
      );
    }

    if (!VALID_FORMATS.has(props.format)) {
      throw new DomainError('Formato de competição inválido.', {
        code: 'INVALID_COMPETITION',
      });
    }

    const isLeagueFormat =
      props.format === 'points' || props.format === 'points_knockout';
    const isCupFormat =
      props.format === 'knockout' ||
      props.format === 'groups_knockout' ||
      props.format === 'league_knockout';

    if (props.kind === 'league' && !isLeagueFormat) {
      throw new DomainError(
        'Uma liga deve usar formato "points" ou "points_knockout".',
        { code: 'INVALID_COMPETITION' },
      );
    }

    if (props.kind === 'cup' && !isCupFormat) {
      throw new DomainError(
        'Uma copa deve usar formato "knockout", "groups_knockout" ou "league_knockout".',
        { code: 'INVALID_COMPETITION' },
      );
    }

    if (!Number.isInteger(props.clubsCount) || props.clubsCount < 2) {
      throw new DomainError(
        'A competição deve prever pelo menos 2 clubes participantes.',
        { code: 'INVALID_COMPETITION' },
      );
    }

    const promotionSlots = props.promotionSlots ?? 0;
    const relegationSlots = props.relegationSlots ?? 0;
    const promotionPlayoffSlots = props.promotionPlayoffSlots ?? 0;
    const relegationPlayoffSlots = props.relegationPlayoffSlots ?? 0;

    if (
      !Number.isInteger(promotionSlots) ||
      promotionSlots < 0 ||
      !Number.isInteger(relegationSlots) ||
      relegationSlots < 0 ||
      !Number.isInteger(promotionPlayoffSlots) ||
      promotionPlayoffSlots < 0 ||
      !Number.isInteger(relegationPlayoffSlots) ||
      relegationPlayoffSlots < 0
    ) {
      throw new DomainError(
        'Vagas de acesso e rebaixamento devem ser inteiros maiores ou iguais a zero.',
        { code: 'INVALID_COMPETITION' },
      );
    }

    if (
      promotionSlots +
        relegationSlots +
        promotionPlayoffSlots +
        relegationPlayoffSlots >
      props.clubsCount
    ) {
      throw new DomainError(
        'A soma de vagas de acesso e rebaixamento não pode exceder o total de clubes da competição.',
        { code: 'INVALID_COMPETITION' },
      );
    }

    const category = props.category ?? null;
    if (category !== null && !VALID_CATEGORIES.has(category)) {
      throw new DomainError('Categoria de copa inválida.', {
        code: 'INVALID_COMPETITION',
      });
    }

    const status = props.status ?? 'pending';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de competição inválido.', {
        code: 'INVALID_COMPETITION',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      seriesId: props.seriesId.trim(),
      sourceClientId: props.sourceClientId?.trim() || null,
      kind: props.kind,
      category,
      name,
      acronym,
      color: props.color.trim() || '#9cff93',
      divisionLevel: props.divisionLevel ?? null,
      clubsCount: props.clubsCount,
      format: props.format,
      scheduleConfig: props.scheduleConfig,
      promotionSlots: props.promotionSlots ?? 0,
      relegationSlots: props.relegationSlots ?? 0,
      promotionPlayoffSlots: props.promotionPlayoffSlots ?? 0,
      relegationPlayoffSlots: props.relegationPlayoffSlots ?? 0,
      promotionDestinationId: props.promotionDestinationId ?? null,
      relegationDestinationId: props.relegationDestinationId ?? null,
      status,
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
  get seriesId(): string {
    return this.props.seriesId;
  }
  get sourceClientId(): string | null {
    return this.props.sourceClientId;
  }
  get kind(): CompetitionKind {
    return this.props.kind;
  }
  get category(): CupCategory | null {
    return this.props.category;
  }
  get name(): string {
    return this.props.name;
  }
  get acronym(): string {
    return this.props.acronym;
  }
  get color(): string {
    return this.props.color;
  }
  get divisionLevel(): number | null {
    return this.props.divisionLevel;
  }
  get clubsCount(): number {
    return this.props.clubsCount;
  }
  get format(): CompetitionFormat {
    return this.props.format;
  }
  get scheduleConfig(): JsonObject {
    return this.props.scheduleConfig;
  }
  get promotionSlots(): number {
    return this.props.promotionSlots;
  }
  get relegationSlots(): number {
    return this.props.relegationSlots;
  }
  get promotionPlayoffSlots(): number {
    return this.props.promotionPlayoffSlots;
  }
  get relegationPlayoffSlots(): number {
    return this.props.relegationPlayoffSlots;
  }
  get promotionDestinationId(): string | null {
    return this.props.promotionDestinationId;
  }
  get relegationDestinationId(): string | null {
    return this.props.relegationDestinationId;
  }
  get status(): CompetitionStatus {
    return this.props.status;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
