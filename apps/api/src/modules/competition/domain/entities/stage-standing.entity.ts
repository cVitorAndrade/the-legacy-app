import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export type StandingFormOutcome = 'W' | 'D' | 'L';

export interface StageGroupProps {
  federationId: string;
  seasonId: string;
  competitionId: string;
  stageId: string;
  name: string;
  shortName: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Regra: CMP-FMT-01, CMP-STG-01 (A17-12)
 */
export class StageGroup {
  private _id: string;
  private props: StageGroupProps;

  constructor(
    props: Replace<
      StageGroupProps,
      {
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
        'federationId, seasonId, competitionId e stageId são obrigatórios para criar um grupo.',
        { code: 'INVALID_STAGE_GROUP' },
      );
    }

    const name = props.name.trim();
    const shortName = props.shortName.trim();
    if (name.length < 1 || name.length > 60) {
      throw new DomainError(
        'O nome do grupo deve ter entre 1 e 60 caracteres.',
        { code: 'INVALID_STAGE_GROUP' },
      );
    }
    if (shortName.length < 1 || shortName.length > 16) {
      throw new DomainError(
        'A sigla do grupo deve ter entre 1 e 16 caracteres.',
        { code: 'INVALID_STAGE_GROUP' },
      );
    }
    if (!Number.isInteger(props.order) || props.order < 1) {
      throw new DomainError('A ordem do grupo deve ser inteiro >= 1.', {
        code: 'INVALID_STAGE_GROUP',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionId: props.competitionId.trim(),
      stageId: props.stageId.trim(),
      name,
      shortName,
      order: props.order,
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
  get name(): string {
    return this.props.name;
  }
  get shortName(): string {
    return this.props.shortName;
  }
  get order(): number {
    return this.props.order;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}

export interface StageStandingProps {
  federationId: string;
  seasonId: string;
  competitionId: string;
  stageId: string;
  groupId: string | null;
  clubId: string;
  position: number;
  previousRank: number | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  pointsDeduction: number;
  yellowCards: number;
  secondYellowCards: number;
  redCards: number;
  form: StandingFormOutcome[];
  homePlayed: number;
  homeWon: number;
  homeDrawn: number;
  homeLost: number;
  homeGoalsFor: number;
  homeGoalsAgainst: number;
  homePoints: number;
  homeForm: StandingFormOutcome[];
  awayPlayed: number;
  awayWon: number;
  awayDrawn: number;
  awayLost: number;
  awayGoalsFor: number;
  awayGoalsAgainst: number;
  awayPoints: number;
  awayForm: StandingFormOutcome[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

function assertNonNegativeInt(value: number, field: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new DomainError(`${field} deve ser inteiro >= 0.`, {
      code: 'INVALID_STAGE_STANDING',
    });
  }
}

/**
 * Regra: CMP-STG-01, FIN-CAP-01, MAT-DIS-01 (A17-12)
 * Espelha estritamente as constraints matemáticas de `stage_standings` (M10).
 */
export class StageStanding {
  private _id: string;
  private props: StageStandingProps;

  constructor(
    props: Replace<
      StageStandingProps,
      {
        groupId?: string | null;
        previousRank?: number | null;
        played?: number;
        won?: number;
        drawn?: number;
        lost?: number;
        goalsFor?: number;
        goalsAgainst?: number;
        goalDifference?: number;
        points?: number;
        pointsDeduction?: number;
        yellowCards?: number;
        secondYellowCards?: number;
        redCards?: number;
        form?: StandingFormOutcome[];
        homePlayed?: number;
        homeWon?: number;
        homeDrawn?: number;
        homeLost?: number;
        homeGoalsFor?: number;
        homeGoalsAgainst?: number;
        homePoints?: number;
        homeForm?: StandingFormOutcome[];
        awayPlayed?: number;
        awayWon?: number;
        awayDrawn?: number;
        awayLost?: number;
        awayGoalsFor?: number;
        awayGoalsAgainst?: number;
        awayPoints?: number;
        awayForm?: StandingFormOutcome[];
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
      !props.clubId.trim()
    ) {
      throw new DomainError(
        'federationId, seasonId, competitionId, stageId e clubId são obrigatórios para StageStanding.',
        { code: 'INVALID_STAGE_STANDING' },
      );
    }

    if (!Number.isInteger(props.position) || props.position < 1) {
      throw new DomainError('position deve ser inteiro >= 1.', {
        code: 'INVALID_STAGE_STANDING',
      });
    }

    const previousRank = props.previousRank ?? null;
    if (
      previousRank !== null &&
      (!Number.isInteger(previousRank) || previousRank < 1)
    ) {
      throw new DomainError('previousRank deve ser inteiro >= 1.', {
        code: 'INVALID_STAGE_STANDING',
      });
    }

    const homeWon = props.homeWon ?? 0;
    const homeDrawn = props.homeDrawn ?? 0;
    const homeLost = props.homeLost ?? 0;
    const homePlayed = props.homePlayed ?? homeWon + homeDrawn + homeLost;
    const homeGoalsFor = props.homeGoalsFor ?? 0;
    const homeGoalsAgainst = props.homeGoalsAgainst ?? 0;
    const homePoints = props.homePoints ?? 0;

    const awayWon = props.awayWon ?? 0;
    const awayDrawn = props.awayDrawn ?? 0;
    const awayLost = props.awayLost ?? 0;
    const awayPlayed = props.awayPlayed ?? awayWon + awayDrawn + awayLost;
    const awayGoalsFor = props.awayGoalsFor ?? 0;
    const awayGoalsAgainst = props.awayGoalsAgainst ?? 0;
    const awayPoints = props.awayPoints ?? 0;

    const won = props.won ?? homeWon + awayWon;
    const drawn = props.drawn ?? homeDrawn + awayDrawn;
    const lost = props.lost ?? homeLost + awayLost;
    const played = props.played ?? won + drawn + lost;
    const goalsFor = props.goalsFor ?? homeGoalsFor + awayGoalsFor;
    const goalsAgainst =
      props.goalsAgainst ?? homeGoalsAgainst + awayGoalsAgainst;
    const goalDifference = props.goalDifference ?? goalsFor - goalsAgainst;
    const pointsDeduction = props.pointsDeduction ?? 0;
    const points = props.points ?? homePoints + awayPoints - pointsDeduction;

    const yellowCards = props.yellowCards ?? 0;
    const secondYellowCards = props.secondYellowCards ?? 0;
    const redCards = props.redCards ?? 0;
    const version = props.version ?? 1;

    assertNonNegativeInt(played, 'played');
    assertNonNegativeInt(won, 'won');
    assertNonNegativeInt(drawn, 'drawn');
    assertNonNegativeInt(lost, 'lost');
    assertNonNegativeInt(goalsFor, 'goalsFor');
    assertNonNegativeInt(goalsAgainst, 'goalsAgainst');
    assertNonNegativeInt(pointsDeduction, 'pointsDeduction');
    assertNonNegativeInt(yellowCards, 'yellowCards');
    assertNonNegativeInt(secondYellowCards, 'secondYellowCards');
    assertNonNegativeInt(redCards, 'redCards');
    assertNonNegativeInt(homePlayed, 'homePlayed');
    assertNonNegativeInt(homeWon, 'homeWon');
    assertNonNegativeInt(homeDrawn, 'homeDrawn');
    assertNonNegativeInt(homeLost, 'homeLost');
    assertNonNegativeInt(homeGoalsFor, 'homeGoalsFor');
    assertNonNegativeInt(homeGoalsAgainst, 'homeGoalsAgainst');
    assertNonNegativeInt(homePoints, 'homePoints');
    assertNonNegativeInt(awayPlayed, 'awayPlayed');
    assertNonNegativeInt(awayWon, 'awayWon');
    assertNonNegativeInt(awayDrawn, 'awayDrawn');
    assertNonNegativeInt(awayLost, 'awayLost');
    assertNonNegativeInt(awayGoalsFor, 'awayGoalsFor');
    assertNonNegativeInt(awayGoalsAgainst, 'awayGoalsAgainst');
    assertNonNegativeInt(awayPoints, 'awayPoints');

    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('version deve ser inteiro >= 1.', {
        code: 'INVALID_STAGE_STANDING',
      });
    }

    // Regra: CMP-STG-01 — espelha stage_standings_splits_math_check (M10)
    if (
      played !== won + drawn + lost ||
      homePlayed !== homeWon + homeDrawn + homeLost ||
      awayPlayed !== awayWon + awayDrawn + awayLost ||
      played !== homePlayed + awayPlayed ||
      won !== homeWon + awayWon ||
      drawn !== homeDrawn + awayDrawn ||
      lost !== homeLost + awayLost ||
      goalsFor !== homeGoalsFor + awayGoalsFor ||
      goalsAgainst !== homeGoalsAgainst + awayGoalsAgainst ||
      goalDifference !== goalsFor - goalsAgainst ||
      points !== homePoints + awayPoints - pointsDeduction
    ) {
      throw new DomainError(
        'Contadores e splits (geral/mandante/visitante) de StageStanding estão matematicamente inconsistentes.',
        { code: 'INVALID_STAGE_STANDING' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    const VALID_FORM_OUTCOMES = new Set<string>(['W', 'D', 'L']);
    const validateForm = (
      items: readonly StandingFormOutcome[] | undefined,
      field: string,
    ): StandingFormOutcome[] => {
      const list = [...(items ?? [])];
      if (list.length > 5) {
        throw new DomainError(
          `Campo "${field}" aceita no máximo 5 resultados recentes.`,
          { code: 'INVALID_STAGE_STANDING', details: { field } },
        );
      }
      for (const item of list) {
        if (!VALID_FORM_OUTCOMES.has(item)) {
          throw new DomainError(
            `Resultado "${String(item)}" inválido em "${field}" (use W, D ou L).`,
            { code: 'INVALID_STAGE_STANDING', details: { field } },
          );
        }
      }
      return list;
    };

    const form = validateForm(props.form, 'form');
    const homeForm = validateForm(props.homeForm, 'homeForm');
    const awayForm = validateForm(props.awayForm, 'awayForm');

    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionId: props.competitionId.trim(),
      stageId: props.stageId.trim(),
      groupId: props.groupId?.trim() || null,
      clubId: props.clubId.trim(),
      position: props.position,
      previousRank,
      played,
      won,
      drawn,
      lost,
      goalsFor,
      goalsAgainst,
      goalDifference,
      points,
      pointsDeduction,
      yellowCards,
      secondYellowCards,
      redCards,
      form,
      homePlayed,
      homeWon,
      homeDrawn,
      homeLost,
      homeGoalsFor,
      homeGoalsAgainst,
      homePoints,
      homeForm,
      awayPlayed,
      awayWon,
      awayDrawn,
      awayLost,
      awayGoalsFor,
      awayGoalsAgainst,
      awayPoints,
      awayForm,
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
  get groupId(): string | null {
    return this.props.groupId;
  }
  get clubId(): string {
    return this.props.clubId;
  }
  get position(): number {
    return this.props.position;
  }
  get previousRank(): number | null {
    return this.props.previousRank;
  }
  get played(): number {
    return this.props.played;
  }
  get won(): number {
    return this.props.won;
  }
  get drawn(): number {
    return this.props.drawn;
  }
  get lost(): number {
    return this.props.lost;
  }
  get goalsFor(): number {
    return this.props.goalsFor;
  }
  get goalsAgainst(): number {
    return this.props.goalsAgainst;
  }
  get goalDifference(): number {
    return this.props.goalDifference;
  }
  get points(): number {
    return this.props.points;
  }
  get pointsDeduction(): number {
    return this.props.pointsDeduction;
  }
  get yellowCards(): number {
    return this.props.yellowCards;
  }
  get secondYellowCards(): number {
    return this.props.secondYellowCards;
  }
  get redCards(): number {
    return this.props.redCards;
  }
  get form(): readonly StandingFormOutcome[] {
    return this.props.form;
  }
  get homePlayed(): number {
    return this.props.homePlayed;
  }
  get homeWon(): number {
    return this.props.homeWon;
  }
  get homeDrawn(): number {
    return this.props.homeDrawn;
  }
  get homeLost(): number {
    return this.props.homeLost;
  }
  get homeGoalsFor(): number {
    return this.props.homeGoalsFor;
  }
  get homeGoalsAgainst(): number {
    return this.props.homeGoalsAgainst;
  }
  get homePoints(): number {
    return this.props.homePoints;
  }
  get homeForm(): readonly StandingFormOutcome[] {
    return this.props.homeForm;
  }
  get awayPlayed(): number {
    return this.props.awayPlayed;
  }
  get awayWon(): number {
    return this.props.awayWon;
  }
  get awayDrawn(): number {
    return this.props.awayDrawn;
  }
  get awayLost(): number {
    return this.props.awayLost;
  }
  get awayGoalsFor(): number {
    return this.props.awayGoalsFor;
  }
  get awayGoalsAgainst(): number {
    return this.props.awayGoalsAgainst;
  }
  get awayPoints(): number {
    return this.props.awayPoints;
  }
  get awayForm(): readonly StandingFormOutcome[] {
    return this.props.awayForm;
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
