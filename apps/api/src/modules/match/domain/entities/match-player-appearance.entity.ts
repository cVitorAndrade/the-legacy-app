import {
  MATCH_CLASSIFICATION_SOURCES,
  MAX_PLAYER_MATCH_RATING,
  MIN_PLAYER_MATCH_RATING,
  PES6_POSITIONS,
  type MatchClassificationSource,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

const VALID_POSITIONS = new Set<string>(PES6_POSITIONS);
const VALID_SOURCES = new Set<string>(MATCH_CLASSIFICATION_SOURCES);

export interface MatchPlayerAppearanceProps {
  federationId: string;
  seasonId: string;
  matchId: string;
  clubId: string;
  playerId: string;
  isStarter: boolean;
  participated: boolean;
  playedPosition: string | null;
  isGoalkeeperAppearance: boolean;
  rating: number | null;
  isMotm: boolean;
  flaggedSuspendedIrregular: boolean;
  source: MatchClassificationSource;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Regra: MAT-RPT-01, FIN-PRZ-01, MAT-DIS-01 (A18-04, A18-07, A18-12)
 * Espelha as constraints de `match_player_appearances` (M10): faixa rígida `1.0..10.0` ou `null`.
 */
export class MatchPlayerAppearance {
  private _id: string;
  private props: MatchPlayerAppearanceProps;

  constructor(
    props: Replace<
      MatchPlayerAppearanceProps,
      {
        isStarter?: boolean;
        participated?: boolean;
        playedPosition?: string | null;
        isGoalkeeperAppearance?: boolean;
        rating?: number | null;
        isMotm?: boolean;
        flaggedSuspendedIrregular?: boolean;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.matchId.trim() ||
      !props.clubId.trim() ||
      !props.playerId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes em MatchPlayerAppearance.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const isStarter = props.isStarter ?? false;
    const participated = props.participated ?? true;
    const isGoalkeeperAppearance = props.isGoalkeeperAppearance ?? false;
    const isMotm = props.isMotm ?? false;
    const rating = props.rating ?? null;

    if (isStarter && !participated) {
      throw new DomainError(
        'Um jogador titular obrigatoriamente participou da partida.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      !participated &&
      (rating !== null || isMotm || isGoalkeeperAppearance)
    ) {
      throw new DomainError(
        'Jogador que não participou da partida não pode receber nota, MOTM ou participação como goleiro.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (
      rating !== null &&
      (!Number.isFinite(rating) ||
        rating < MIN_PLAYER_MATCH_RATING ||
        rating > MAX_PLAYER_MATCH_RATING)
    ) {
      throw new DomainError(
        `Nota individual deve estar entre ${MIN_PLAYER_MATCH_RATING.toFixed(1)} e ${MAX_PLAYER_MATCH_RATING.toFixed(1)}.`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const playedPosition = props.playedPosition?.trim() || null;
    if (playedPosition !== null && !VALID_POSITIONS.has(playedPosition)) {
      throw new DomainError(
        `Posição jogada inválida em MatchPlayerAppearance: "${playedPosition}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (!VALID_SOURCES.has(props.source)) {
      throw new DomainError(
        `Origem inválida em MatchPlayerAppearance: "${String(props.source)}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      matchId: props.matchId.trim(),
      clubId: props.clubId.trim(),
      playerId: props.playerId.trim(),
      isStarter,
      participated,
      playedPosition,
      isGoalkeeperAppearance,
      rating: rating !== null ? Math.round(rating * 100) / 100 : null,
      isMotm,
      flaggedSuspendedIrregular: props.flaggedSuspendedIrregular ?? false,
      source: props.source,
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
  get matchId(): string {
    return this.props.matchId;
  }
  get clubId(): string {
    return this.props.clubId;
  }
  get playerId(): string {
    return this.props.playerId;
  }
  get isStarter(): boolean {
    return this.props.isStarter;
  }
  get participated(): boolean {
    return this.props.participated;
  }
  get playedPosition(): string | null {
    return this.props.playedPosition;
  }
  get isGoalkeeperAppearance(): boolean {
    return this.props.isGoalkeeperAppearance;
  }
  get rating(): number | null {
    return this.props.rating;
  }
  get isMotm(): boolean {
    return this.props.isMotm;
  }
  get flaggedSuspendedIrregular(): boolean {
    return this.props.flaggedSuspendedIrregular;
  }
  get source(): MatchClassificationSource {
    return this.props.source;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
