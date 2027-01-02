import {
  MATCH_OUTCOME_KINDS,
  MATCH_REGISTRATION_METHODS,
  MATCH_SCHEDULE_STATUSES,
  MATCH_STATUSES,
  MAX_MATCH_PENALTIES_SCORE,
  MAX_MATCH_SCORE,
  MIN_MATCH_PENALTIES_SCORE,
  MIN_MATCH_SCORE,
  type ContractMatchOutcomeKind,
  type ContractMatchRegistrationMethod,
  type ContractMatchScheduleStatus,
  type ContractMatchStatus,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { Replace } from 'src/utils/replace';

const VALID_STATUSES = new Set<string>(MATCH_STATUSES);
const VALID_OUTCOMES = new Set<string>(MATCH_OUTCOME_KINDS);
const VALID_METHODS = new Set<string>(MATCH_REGISTRATION_METHODS);
const VALID_SCHEDULE_STATUSES = new Set<string>(MATCH_SCHEDULE_STATUSES);

export interface MatchTechnicalStats {
  readonly possessionHome?: number | null;
  readonly possessionAway?: number | null;
  readonly shotsHome?: number | null;
  readonly shotsAway?: number | null;
  readonly shotsOnTargetHome?: number | null;
  readonly shotsOnTargetAway?: number | null;
  readonly foulsHome?: number | null;
  readonly foulsAway?: number | null;
  readonly cornersHome?: number | null;
  readonly cornersAway?: number | null;
}

export interface MatchProps {
  federationId: string;
  seasonId: string;
  competitionId: string;
  stageId: string;
  competitionRoundId: string | null;
  groupId: string | null;
  knockoutTieId: string | null;
  legNumber: number | null;
  roundNumber: number | null;
  homeClubId: string;
  awayClubId: string;
  homeScore: number | null;
  awayScore: number | null;
  penaltiesHome: number | null;
  penaltiesAway: number | null;
  outcomeKind: ContractMatchOutcomeKind;
  status: ContractMatchStatus;
  registrationMethod: ContractMatchRegistrationMethod | null;
  scheduleStatus: ContractMatchScheduleStatus;
  scheduledAt: Date | null;
  proposedByClubId: string | null;
  serverRoom: string | null;
  scheduleNote: string | null;
  autoApprovalAt: Date | null;
  complementSubmittedAt: Date | null;
  complementSubmittedByUserId: string | null;
  confirmedAt: Date | null;
  rectifiedAt: Date | null;
  rectifiedByUserId: string | null;
  motmPlayerId: string | null;
  technicalStatsJson: JsonObject | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Regra: CMP-STG-02, MAT-RPT-01, MAT-WO-01, MAT-RET-01, PLT-TIM-01 (A18-12)
 * Espelha integralmente os CHECKs e triggers SQL da tabela `matches` (M10).
 */
export class Match {
  private _id: string;
  private props: MatchProps;

  constructor(
    props: Replace<
      MatchProps,
      {
        competitionRoundId?: string | null;
        groupId?: string | null;
        knockoutTieId?: string | null;
        legNumber?: number | null;
        roundNumber?: number | null;
        homeScore?: number | null;
        awayScore?: number | null;
        penaltiesHome?: number | null;
        penaltiesAway?: number | null;
        outcomeKind?: ContractMatchOutcomeKind;
        status?: ContractMatchStatus;
        registrationMethod?: ContractMatchRegistrationMethod | null;
        scheduleStatus?: ContractMatchScheduleStatus;
        scheduledAt?: Date | null;
        proposedByClubId?: string | null;
        serverRoom?: string | null;
        scheduleNote?: string | null;
        autoApprovalAt?: Date | null;
        complementSubmittedAt?: Date | null;
        complementSubmittedByUserId?: string | null;
        confirmedAt?: Date | null;
        rectifiedAt?: Date | null;
        rectifiedByUserId?: string | null;
        motmPlayerId?: string | null;
        technicalStatsJson?: JsonObject | null;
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
      !props.stageId.trim() ||
      !props.homeClubId.trim() ||
      !props.awayClubId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes na entidade Match.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const homeClubId = props.homeClubId.trim();
    const awayClubId = props.awayClubId.trim();
    if (homeClubId === awayClubId) {
      throw new DomainError(
        'Uma partida não pode ter o mesmo clube como mandante e visitante.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const groupId = props.groupId?.trim() || null;
    const knockoutTieId = props.knockoutTieId?.trim() || null;
    const legNumber = props.legNumber ?? null;
    const roundNumber = props.roundNumber ?? null;
    if (groupId !== null && knockoutTieId !== null) {
      throw new DomainError(
        'Uma partida não pode pertencer simultaneamente a um grupo e a um confronto eliminatório.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      (knockoutTieId === null && legNumber !== null) ||
      (knockoutTieId !== null && legNumber !== 1 && legNumber !== 2)
    ) {
      throw new DomainError(
        'legNumber deve ser 1 ou 2 exclusivamente quando knockoutTieId está presente.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      roundNumber !== null &&
      (!Number.isInteger(roundNumber) || roundNumber < 1)
    ) {
      throw new DomainError('roundNumber deve ser inteiro >= 1.', {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    const outcomeKind = props.outcomeKind ?? 'normal';
    if (!VALID_OUTCOMES.has(outcomeKind)) {
      throw new DomainError(`outcomeKind inválido: "${String(outcomeKind)}".`, {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    // Regra: MAT-WO-01 — wo_double estritamente proibido em fases KNOCKOUT
    if (knockoutTieId !== null && outcomeKind === 'wo_double') {
      throw new DomainError(
        'W.O. duplo não é permitido em partidas de fase eliminatória (KNOCKOUT).',
        { code: 'MATCH_WALKOVER_FORBIDDEN' },
      );
    }

    const status = props.status ?? 'scheduled';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError(
        `status de partida inválido: "${String(status)}".`,
        {
          code: 'MATCH_STATUS_INVALID',
        },
      );
    }

    const homeScore = props.homeScore ?? null;
    const awayScore = props.awayScore ?? null;
    if ((homeScore === null) !== (awayScore === null)) {
      throw new DomainError(
        'homeScore e awayScore devem ser informados ou nulos em conjunto.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      homeScore !== null &&
      awayScore !== null &&
      (!Number.isInteger(homeScore) ||
        !Number.isInteger(awayScore) ||
        homeScore < MIN_MATCH_SCORE ||
        homeScore > MAX_MATCH_SCORE ||
        awayScore < MIN_MATCH_SCORE ||
        awayScore > MAX_MATCH_SCORE)
    ) {
      throw new DomainError(
        `Placar fora da faixa permitida (${MIN_MATCH_SCORE}..${MAX_MATCH_SCORE}).`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const penaltiesHome = props.penaltiesHome ?? null;
    const penaltiesAway = props.penaltiesAway ?? null;
    if ((penaltiesHome === null) !== (penaltiesAway === null)) {
      throw new DomainError(
        'penaltiesHome e penaltiesAway devem ser informados ou nulos em conjunto.',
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
        'Placar de pênaltis inválido (deve estar em 0..50 e não pode terminar empatado).',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      outcomeKind === 'penalties' &&
      (penaltiesHome === null || penaltiesAway === null)
    ) {
      throw new DomainError(
        'outcomeKind "penalties" exige placar de pênaltis informado.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      knockoutTieId === null &&
      (outcomeKind === 'extra_time' ||
        outcomeKind === 'penalties' ||
        penaltiesHome !== null ||
        penaltiesAway !== null)
    ) {
      throw new DomainError(
        'Prorrogação e disputa por pênaltis são permitidas apenas em partidas eliminatórias (KNOCKOUT).',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const registrationMethod = props.registrationMethod ?? null;
    if (registrationMethod !== null && !VALID_METHODS.has(registrationMethod)) {
      throw new DomainError(
        `registrationMethod inválido: "${String(registrationMethod)}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const scheduleStatus = props.scheduleStatus ?? 'unscheduled';
    if (!VALID_SCHEDULE_STATUSES.has(scheduleStatus)) {
      throw new DomainError(
        `scheduleStatus inválido: "${String(scheduleStatus)}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    const scheduledAt = props.scheduledAt ?? null;
    const proposedByClubId = props.proposedByClubId?.trim() || null;
    if (
      scheduleStatus === 'unscheduled' &&
      (scheduledAt !== null || proposedByClubId !== null)
    ) {
      throw new DomainError(
        'Partida sem agendamento não pode possuir scheduledAt nem proposedByClubId.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (scheduleStatus !== 'unscheduled' && scheduledAt === null) {
      throw new DomainError(
        'Agendamento proposto ou confirmado exige scheduledAt em UTC.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      proposedByClubId !== null &&
      proposedByClubId !== homeClubId &&
      proposedByClubId !== awayClubId
    ) {
      throw new DomainError(
        'proposedByClubId deve corresponder a um dos dois clubes da partida.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const confirmedAt = props.confirmedAt ?? null;
    if ((status === 'confirmed') !== (confirmedAt !== null)) {
      throw new DomainError(
        'confirmedAt deve estar preenchido exclusivamente quando status === "confirmed".',
        { code: 'MATCH_STATUS_INVALID' },
      );
    }
    if (
      status === 'confirmed' &&
      outcomeKind !== 'not_played' &&
      (homeScore === null || awayScore === null)
    ) {
      throw new DomainError(
        'Partida confirmada (exceto not_played) exige placar preenchido.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const complementSubmittedAt = props.complementSubmittedAt ?? null;
    const complementSubmittedByUserId =
      props.complementSubmittedByUserId?.trim() || null;
    if (
      (complementSubmittedAt === null) !==
      (complementSubmittedByUserId === null)
    ) {
      throw new DomainError(
        'complementSubmittedAt e complementSubmittedByUserId devem ser preenchidos em par.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const rectifiedAt = props.rectifiedAt ?? null;
    const rectifiedByUserId = props.rectifiedByUserId?.trim() || null;
    if ((rectifiedAt === null) !== (rectifiedByUserId === null)) {
      throw new DomainError(
        'rectifiedAt e rectifiedByUserId devem ser preenchidos em par.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('version da partida deve ser inteiro >= 1.', {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionId: props.competitionId.trim(),
      stageId: props.stageId.trim(),
      competitionRoundId: props.competitionRoundId?.trim() || null,
      groupId,
      knockoutTieId,
      legNumber,
      roundNumber,
      homeClubId,
      awayClubId,
      homeScore,
      awayScore,
      penaltiesHome,
      penaltiesAway,
      outcomeKind,
      status,
      registrationMethod,
      scheduleStatus,
      scheduledAt,
      proposedByClubId,
      serverRoom: props.serverRoom?.trim() || null,
      scheduleNote: props.scheduleNote?.trim() || null,
      autoApprovalAt: props.autoApprovalAt ?? null,
      complementSubmittedAt,
      complementSubmittedByUserId,
      confirmedAt,
      rectifiedAt,
      rectifiedByUserId,
      motmPlayerId: props.motmPlayerId?.trim() || null,
      technicalStatsJson: props.technicalStatsJson ?? null,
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
  get competitionRoundId(): string | null {
    return this.props.competitionRoundId;
  }
  get groupId(): string | null {
    return this.props.groupId;
  }
  get knockoutTieId(): string | null {
    return this.props.knockoutTieId;
  }
  get legNumber(): number | null {
    return this.props.legNumber;
  }
  get roundNumber(): number | null {
    return this.props.roundNumber;
  }
  get homeClubId(): string {
    return this.props.homeClubId;
  }
  get awayClubId(): string {
    return this.props.awayClubId;
  }
  get homeScore(): number | null {
    return this.props.homeScore;
  }
  get awayScore(): number | null {
    return this.props.awayScore;
  }
  get penaltiesHome(): number | null {
    return this.props.penaltiesHome;
  }
  get penaltiesAway(): number | null {
    return this.props.penaltiesAway;
  }
  get outcomeKind(): ContractMatchOutcomeKind {
    return this.props.outcomeKind;
  }
  get status(): ContractMatchStatus {
    return this.props.status;
  }
  get registrationMethod(): ContractMatchRegistrationMethod | null {
    return this.props.registrationMethod;
  }
  get scheduleStatus(): ContractMatchScheduleStatus {
    return this.props.scheduleStatus;
  }
  get scheduledAt(): Date | null {
    return this.props.scheduledAt;
  }
  get proposedByClubId(): string | null {
    return this.props.proposedByClubId;
  }
  get serverRoom(): string | null {
    return this.props.serverRoom;
  }
  get scheduleNote(): string | null {
    return this.props.scheduleNote;
  }
  get autoApprovalAt(): Date | null {
    return this.props.autoApprovalAt;
  }
  get complementSubmittedAt(): Date | null {
    return this.props.complementSubmittedAt;
  }
  get complementSubmittedByUserId(): string | null {
    return this.props.complementSubmittedByUserId;
  }
  get confirmedAt(): Date | null {
    return this.props.confirmedAt;
  }
  get rectifiedAt(): Date | null {
    return this.props.rectifiedAt;
  }
  get rectifiedByUserId(): string | null {
    return this.props.rectifiedByUserId;
  }
  get motmPlayerId(): string | null {
    return this.props.motmPlayerId;
  }
  get technicalStatsJson(): JsonObject | null {
    return this.props.technicalStatsJson;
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

  get isKnockout(): boolean {
    return this.props.knockoutTieId !== null;
  }

  withUpdate(
    patch: Partial<
      Omit<
        MatchProps,
        | 'federationId'
        | 'seasonId'
        | 'competitionId'
        | 'stageId'
        | 'homeClubId'
        | 'awayClubId'
        | 'createdAt'
      >
    >,
  ): Match {
    return new Match(
      {
        ...this.props,
        ...patch,
        version: patch.version ?? this.props.version + 1,
      },
      this._id,
    );
  }
}
