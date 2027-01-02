import {
  MATCH_GOAL_STYLES,
  MATCH_REGISTRATION_METHODS,
  MATCH_REPORT_ROLES,
  MATCH_WALKOVER_SIDES,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_MATCH_PENALTIES_SCORE,
  MAX_MATCH_SCORE,
  MIN_IDEMPOTENCY_KEY_LENGTH,
  MIN_MATCH_PENALTIES_SCORE,
  MIN_MATCH_SCORE,
  type ContractMatchEventType,
  type ContractMatchGoalStyle,
  type ContractMatchRegistrationMethod,
  type MatchReportRole,
  type MatchWalkoverSide,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { Replace } from 'src/utils/replace';

const VALID_REPORT_ROLES = new Set<string>(MATCH_REPORT_ROLES);
const VALID_METHODS = new Set<string>(MATCH_REGISTRATION_METHODS);
const VALID_WO_SIDES = new Set<string>(MATCH_WALKOVER_SIDES);
const VALID_GOAL_STYLES = new Set<string>(MATCH_GOAL_STYLES);

export interface ProposedMatchEventInput {
  readonly clubId: string;
  readonly playerId: string | null;
  readonly relatedPlayerId?: string | null;
  readonly type: ContractMatchEventType;
  readonly goalStyle?: ContractMatchGoalStyle | null;
  readonly minute?: number | null;
}

export interface ProposedPlayerAppearanceInput {
  readonly clubId: string;
  readonly playerId: string;
  readonly isStarter: boolean;
  readonly participated: boolean;
  readonly playedPosition?: string | null;
  readonly isGoalkeeperAppearance?: boolean;
  readonly rating?: number | null;
  readonly isMotm?: boolean;
  readonly source: 'ai' | 'manual';
}

export interface MatchReportProps {
  federationId: string;
  seasonId: string;
  matchId: string;
  submittedByUserId: string;
  submittedByClubId: string | null;
  reportRole: MatchReportRole;
  homeScore: number;
  awayScore: number;
  penaltiesHome: number | null;
  penaltiesAway: number | null;
  proposedEvents: readonly ProposedMatchEventInput[];
  proposedAppearances: readonly ProposedPlayerAppearanceInput[] | null;
  motmPlayerId: string | null;
  technicalStatsJson: JsonObject | null;
  note: string | null;
  isWalkoverRequest: boolean;
  walkoverWinnerSide: MatchWalkoverSide | null;
  method: ContractMatchRegistrationMethod;
  idempotencyKey: string;
  submittedAt: Date;
  createdAt: Date;
}

/**
 * Regra: MAT-RPT-01, MAT-WO-01, PLT-TEN-01 (A18-12)
 */
export class MatchReport {
  private _id: string;
  private props: MatchReportProps;

  constructor(
    props: Replace<
      MatchReportProps,
      {
        submittedByClubId?: string | null;
        penaltiesHome?: number | null;
        penaltiesAway?: number | null;
        proposedEvents?: readonly ProposedMatchEventInput[];
        proposedAppearances?: readonly ProposedPlayerAppearanceInput[] | null;
        motmPlayerId?: string | null;
        technicalStatsJson?: JsonObject | null;
        note?: string | null;
        isWalkoverRequest?: boolean;
        walkoverWinnerSide?: MatchWalkoverSide | null;
        submittedAt?: Date;
        createdAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.matchId.trim() ||
      !props.submittedByUserId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes em MatchReport.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (!VALID_REPORT_ROLES.has(props.reportRole)) {
      throw new DomainError(
        `reportRole inválido em MatchReport: "${String(props.reportRole)}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (
      !Number.isInteger(props.homeScore) ||
      !Number.isInteger(props.awayScore) ||
      props.homeScore < MIN_MATCH_SCORE ||
      props.homeScore > MAX_MATCH_SCORE ||
      props.awayScore < MIN_MATCH_SCORE ||
      props.awayScore > MAX_MATCH_SCORE
    ) {
      throw new DomainError(
        `Placar da súmula fora da faixa permitida (${MIN_MATCH_SCORE}..${MAX_MATCH_SCORE}).`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const penaltiesHome = props.penaltiesHome ?? null;
    const penaltiesAway = props.penaltiesAway ?? null;
    if ((penaltiesHome === null) !== (penaltiesAway === null)) {
      throw new DomainError(
        'penaltiesHome e penaltiesAway devem ser preenchidos ou nulos em conjunto.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      penaltiesHome !== null &&
      penaltiesAway !== null &&
      (!Number.isInteger(penaltiesHome) ||
        !Number.isInteger(penaltiesAway) ||
        penaltiesHome < MIN_MATCH_PENALTIES_SCORE ||
        penaltiesHome > MAX_MATCH_PENALTIES_SCORE ||
        penaltiesAway < MIN_MATCH_PENALTIES_SCORE ||
        penaltiesAway > MAX_MATCH_PENALTIES_SCORE ||
        penaltiesHome === penaltiesAway)
    ) {
      throw new DomainError(
        'Placar de pênaltis inválido na súmula (0..50 e sem empate).',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const isWalkoverRequest = props.isWalkoverRequest ?? false;
    const walkoverWinnerSide = props.walkoverWinnerSide ?? null;
    if (
      (isWalkoverRequest &&
        (walkoverWinnerSide === null ||
          !VALID_WO_SIDES.has(walkoverWinnerSide))) ||
      (!isWalkoverRequest && walkoverWinnerSide !== null)
    ) {
      throw new DomainError(
        'isWalkoverRequest e walkoverWinnerSide devem ser consistentes.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (!VALID_METHODS.has(props.method)) {
      throw new DomainError(`method inválido: "${String(props.method)}".`, {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    const idempotencyKey = props.idempotencyKey.trim();
    if (
      idempotencyKey.length < MIN_IDEMPOTENCY_KEY_LENGTH ||
      idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH
    ) {
      throw new DomainError(
        `idempotencyKey deve ter entre ${MIN_IDEMPOTENCY_KEY_LENGTH} e ${MAX_IDEMPOTENCY_KEY_LENGTH} caracteres.`,
        { code: 'INVALID_IDEMPOTENCY_KEY' },
      );
    }

    const normalizedEvents = (props.proposedEvents ?? []).map((ev) => ({
      clubId: ev.clubId.trim(),
      playerId: ev.playerId?.trim() || null,
      relatedPlayerId: ev.relatedPlayerId?.trim() || null,
      type: ev.type,
      goalStyle:
        ev.goalStyle && VALID_GOAL_STYLES.has(ev.goalStyle)
          ? ev.goalStyle
          : null,
      minute: ev.minute ?? null,
    }));

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      matchId: props.matchId.trim(),
      submittedByUserId: props.submittedByUserId.trim(),
      submittedByClubId: props.submittedByClubId?.trim() || null,
      reportRole: props.reportRole,
      homeScore: props.homeScore,
      awayScore: props.awayScore,
      penaltiesHome,
      penaltiesAway,
      proposedEvents: normalizedEvents,
      proposedAppearances: props.proposedAppearances
        ? props.proposedAppearances.map((app) => ({ ...app }))
        : null,
      motmPlayerId: props.motmPlayerId?.trim() || null,
      technicalStatsJson: props.technicalStatsJson ?? null,
      note: props.note?.trim() || null,
      isWalkoverRequest,
      walkoverWinnerSide,
      method: props.method,
      idempotencyKey,
      submittedAt: props.submittedAt ?? now,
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
  get matchId(): string {
    return this.props.matchId;
  }
  get submittedByUserId(): string {
    return this.props.submittedByUserId;
  }
  get submittedByClubId(): string | null {
    return this.props.submittedByClubId;
  }
  get reportRole(): MatchReportRole {
    return this.props.reportRole;
  }
  get homeScore(): number {
    return this.props.homeScore;
  }
  get awayScore(): number {
    return this.props.awayScore;
  }
  get penaltiesHome(): number | null {
    return this.props.penaltiesHome;
  }
  get penaltiesAway(): number | null {
    return this.props.penaltiesAway;
  }
  get proposedEvents(): readonly ProposedMatchEventInput[] {
    return this.props.proposedEvents;
  }
  get proposedAppearances(): readonly ProposedPlayerAppearanceInput[] | null {
    return this.props.proposedAppearances;
  }
  get motmPlayerId(): string | null {
    return this.props.motmPlayerId;
  }
  get technicalStatsJson(): JsonObject | null {
    return this.props.technicalStatsJson;
  }
  get note(): string | null {
    return this.props.note;
  }
  get isWalkoverRequest(): boolean {
    return this.props.isWalkoverRequest;
  }
  get walkoverWinnerSide(): MatchWalkoverSide | null {
    return this.props.walkoverWinnerSide;
  }
  get method(): ContractMatchRegistrationMethod {
    return this.props.method;
  }
  get idempotencyKey(): string {
    return this.props.idempotencyKey;
  }
  get submittedAt(): Date {
    return this.props.submittedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
