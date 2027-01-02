import {
  COMPETITION_ACRONYM_MAX_LENGTH,
  COMPETITION_ACRONYM_MIN_LENGTH,
  COMPETITION_NAME_MAX_LENGTH,
  COMPETITION_NAME_MIN_LENGTH,
  HEX_COLOR_PATTERN,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_DIVISIONS,
  MIN_CLUBS_PER_LEAGUE,
} from '@repo/contracts';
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
    if (
      name.length < COMPETITION_NAME_MIN_LENGTH ||
      name.length > COMPETITION_NAME_MAX_LENGTH
    ) {
      throw new DomainError(
        `O nome da competição deve ter entre ${COMPETITION_NAME_MIN_LENGTH} e ${COMPETITION_NAME_MAX_LENGTH} caracteres.`,
        { code: 'INVALID_COMPETITION' },
      );
    }
    if (
      acronym.length < COMPETITION_ACRONYM_MIN_LENGTH ||
      acronym.length > COMPETITION_ACRONYM_MAX_LENGTH
    ) {
      throw new DomainError(
        `A sigla da competição deve ter entre ${COMPETITION_ACRONYM_MIN_LENGTH} e ${COMPETITION_ACRONYM_MAX_LENGTH} caracteres.`,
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

    if (
      !Number.isInteger(props.clubsCount) ||
      props.clubsCount < MIN_CLUBS_PER_LEAGUE
    ) {
      throw new DomainError(
        'A competição deve prever pelo menos 2 clubes participantes.',
        { code: 'INVALID_COMPETITION' },
      );
    }

    const maxClubsAllowed =
      props.kind === 'league' ? MAX_CLUBS_PER_LEAGUE : MAX_CLUBS;
    if (props.clubsCount > maxClubsAllowed) {
      throw new DomainError(
        `A competição excede o limite máximo de ${maxClubsAllowed} clubes.`,
        { code: 'INVALID_COMPETITION' },
      );
    }

    const category = props.category ?? null;
    if (category !== null && !VALID_CATEGORIES.has(category)) {
      throw new DomainError('Categoria de copa inválida.', {
        code: 'INVALID_COMPETITION',
      });
    }

    const divisionLevel = props.divisionLevel ?? null;
    if (props.kind === 'league') {
      if (category !== null) {
        throw new DomainError('Uma liga não pode definir categoria de copa.', {
          code: 'INVALID_COMPETITION',
        });
      }
      if (
        divisionLevel === null ||
        !Number.isInteger(divisionLevel) ||
        divisionLevel < 1 ||
        divisionLevel > MAX_DIVISIONS
      ) {
        throw new DomainError(
          `Uma liga exige divisionLevel inteiro entre 1 e ${MAX_DIVISIONS}.`,
          { code: 'INVALID_COMPETITION' },
        );
      }
    } else {
      if (category === null) {
        throw new DomainError('Uma copa exige categoria válida.', {
          code: 'INVALID_COMPETITION',
        });
      }
      if (divisionLevel !== null) {
        throw new DomainError('Uma copa não pode definir divisionLevel.', {
          code: 'INVALID_COMPETITION',
        });
      }
    }

    const color = props.color.trim();
    if (!HEX_COLOR_PATTERN.test(color)) {
      throw new DomainError(
        'A cor da competição deve ser um hexadecimal válido (#RRGGBB).',
        { code: 'INVALID_COMPETITION' },
      );
    }

    // Regra: CMP-ZON-01 — zero playoffs de acesso/permanência (somente movimentação direta)
    const promotionSlots = props.promotionSlots ?? 0;
    const relegationSlots = props.relegationSlots ?? 0;
    const promotionDestinationId = props.promotionDestinationId?.trim() || null;
    const relegationDestinationId =
      props.relegationDestinationId?.trim() || null;

    if (
      !Number.isInteger(promotionSlots) ||
      promotionSlots < 0 ||
      !Number.isInteger(relegationSlots) ||
      relegationSlots < 0
    ) {
      throw new DomainError(
        'Vagas de acesso e rebaixamento devem ser inteiros maiores ou iguais a zero.',
        { code: 'INVALID_COMPETITION' },
      );
    }

    const resolvedId = id ?? randomUUID();
    if (
      promotionDestinationId === resolvedId ||
      relegationDestinationId === resolvedId
    ) {
      throw new DomainError(
        'Uma competição não pode apontar para si mesma como destino de acesso ou rebaixamento.',
        { code: 'INVALID_COMPETITION' },
      );
    }

    if (props.kind === 'cup') {
      if (
        promotionSlots !== 0 ||
        relegationSlots !== 0 ||
        promotionDestinationId !== null ||
        relegationDestinationId !== null
      ) {
        throw new DomainError(
          'Copas não podem possuir vagas ou destinos de acesso/rebaixamento.',
          { code: 'INVALID_COMPETITION' },
        );
      }
    } else {
      if (promotionSlots + relegationSlots >= props.clubsCount) {
        throw new DomainError(
          'A soma de vagas de acesso e rebaixamento deve ser menor que o total de clubes da competição.',
          { code: 'INVALID_COMPETITION' },
        );
      }
      if (
        divisionLevel === 1 &&
        (promotionSlots > 0 || promotionDestinationId !== null)
      ) {
        throw new DomainError(
          'A 1ª divisão não pode possuir vagas ou destino de acesso.',
          { code: 'INVALID_COMPETITION' },
        );
      }
    }

    const status = props.status ?? 'pending';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de competição inválido.', {
        code: 'INVALID_COMPETITION',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = resolvedId;
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      seriesId: props.seriesId.trim(),
      sourceClientId: props.sourceClientId?.trim() || null,
      kind: props.kind,
      category,
      name,
      acronym,
      color,
      divisionLevel,
      clubsCount: props.clubsCount,
      format: props.format,
      scheduleConfig: props.scheduleConfig,
      promotionSlots,
      relegationSlots,
      promotionDestinationId,
      relegationDestinationId,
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

  // Regra: CMP-CAL-02, CMP-QLF-02 — transições explícitas de ciclo de vida da competição
  start(now: Date): void {
    if (this.props.status === 'skipped') {
      throw new DomainError(
        `A competição "${this.props.name}" foi pulada nesta temporada ("skipped") e não pode ser iniciada.`,
        { code: 'COMPETITION_SKIPPED' },
      );
    }
    if (this.props.status !== 'pending') {
      throw new DomainError(
        `A competição "${this.props.name}" já está com status "${this.props.status}" e não pode ser iniciada novamente.`,
        { code: 'COMPETITION_ALREADY_STARTED' },
      );
    }
    this.props.status = 'active';
    this.props.updatedAt = now;
  }

  finish(now: Date): void {
    if (this.props.status !== 'active') {
      throw new DomainError(
        `A competição "${this.props.name}" precisa estar ativa para ser encerrada.`,
        { code: 'INVALID_COMPETITION_STATUS_TRANSITION' },
      );
    }
    this.props.status = 'finished';
    this.props.updatedAt = now;
  }

  markSkipped(now: Date): void {
    if (this.props.status !== 'pending' && this.props.status !== 'skipped') {
      throw new DomainError(
        `A competição "${this.props.name}" já foi iniciada ou encerrada e não pode ser marcada como pulada.`,
        { code: 'INVALID_COMPETITION_STATUS_TRANSITION' },
      );
    }
    this.props.status = 'skipped';
    this.props.updatedAt = now;
  }
}
