import { JsonObject } from 'src/shared/domain/types/json.type';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { CompetitionStage } from '../entities/competition-stage.entity';
import { QualificationEntryStage } from '../enums/competition.enum';

export interface LeagueStageCompileInput {
  federationId: string;
  competitionId: string;
  leagueFormat: 'points' | 'points_knockout';
  matchFormat: 'single' | 'round_trip';
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tiebreakers: string[];
  playoffQualifiers?: number;
  playoffLegs?: 'single_leg' | 'two_legs';
  playoffFinalLegs?: 'single_leg' | 'two_legs';
  createdAt: Date;
  generateId: () => string;
}

export interface CupStageCompileInput {
  federationId: string;
  competitionId: string;
  cupFormat: 'knockout' | 'groups_knockout' | 'league_knockout';
  totalSlots: number;
  groupsCount?: number;
  advancePerGroup?: number;
  groupStageMatchFormat?: 'single' | 'round_trip';
  leagueStageQualifiers?: number;
  pointsWin?: number;
  pointsDraw?: number;
  pointsLoss?: number;
  tiebreakers?: string[];
  knockoutLegs: 'single_leg' | 'two_legs';
  finalLegs: 'single_leg' | 'two_legs';
  knockoutTiebreak: 'extra_time_penalties' | 'penalties_direct';
  awayGoalsRule: boolean;
  seedingMode: 'random' | 'seeded_ranking' | 'fixed_bracket';
  thirdPlaceMatch: boolean;
  createdAt: Date;
  generateId: () => string;
}

/**
 * Compila deterministicamente uma Liga do Wizard em 1 ou 2 CompetitionStages puras (ADR 0002).
 * - points           -> [Stage 1: LEAGUE]
 * - points_knockout  -> [Stage 1: LEAGUE] -> [Stage 2: KNOCKOUT (Playoffs)]
 */
export function compileLeagueStages(
  input: LeagueStageCompileInput,
): CompetitionStage[] {
  const playoffQualifiers = input.playoffQualifiers ?? 4;
  if (
    input.leagueFormat === 'points_knockout' &&
    (!Number.isInteger(playoffQualifiers) || playoffQualifiers < 2)
  ) {
    throw new DomainError(
      'Ligas com playoffs devem classificar pelo menos 2 clubes para o mata-mata.',
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }

  const leagueConfig: JsonObject = {
    matchFormat: input.matchFormat,
    pointsWin: input.pointsWin,
    pointsDraw: input.pointsDraw,
    pointsLoss: input.pointsLoss,
    tiebreakers: input.tiebreakers,
    ...(input.leagueFormat === 'points_knockout'
      ? {
          advancementRule: {
            qualifiersCount: playoffQualifiers,
            targetStageOrder: 2,
          },
        }
      : {}),
  };

  const stages: CompetitionStage[] = [
    new CompetitionStage(
      {
        federationId: input.federationId,
        competitionId: input.competitionId,
        order: 1,
        name:
          input.leagueFormat === 'points_knockout'
            ? 'Fase Classificatória'
            : 'Pontos Corridos',
        type: 'LEAGUE',
        config: leagueConfig,
        createdAt: input.createdAt,
        updatedAt: input.createdAt,
      },
      input.generateId(),
    ),
  ];

  if (input.leagueFormat === 'points_knockout') {
    stages.push(
      new CompetitionStage(
        {
          federationId: input.federationId,
          competitionId: input.competitionId,
          order: 2,
          name: 'Playoffs',
          type: 'KNOCKOUT',
          config: {
            qualifiersCount: input.playoffQualifiers ?? 4,
            legs: input.playoffLegs ?? 'two_legs',
            finalLegs: input.playoffFinalLegs ?? 'single_leg',
            awayGoalsRule: false,
            thirdPlaceMatch: false,
          },
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
        input.generateId(),
      ),
    );
  }

  return stages;
}

/**
 * Compila deterministicamente uma Copa do Wizard em 1 ou 2 CompetitionStages puras (ADR 0002).
 * - knockout         -> [Stage 1: KNOCKOUT]
 * - groups_knockout  -> [Stage 1: GROUP_STAGE] -> [Stage 2: KNOCKOUT]
 * - league_knockout  -> [Stage 1: LEAGUE] -> [Stage 2: KNOCKOUT]
 */
export function compileCupStages(
  input: CupStageCompileInput,
): CompetitionStage[] {
  const knockoutConfig: JsonObject = {
    legs: input.knockoutLegs,
    finalLegs: input.finalLegs,
    tiebreak: input.knockoutTiebreak,
    awayGoalsRule: input.awayGoalsRule,
    seedingMode: input.seedingMode,
    thirdPlaceMatch: input.thirdPlaceMatch,
  };

  if (input.cupFormat === 'knockout') {
    return [
      new CompetitionStage(
        {
          federationId: input.federationId,
          competitionId: input.competitionId,
          order: 1,
          name: 'Mata-Mata',
          type: 'KNOCKOUT',
          config: {
            ...knockoutConfig,
            totalSlots: input.totalSlots,
          },
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
        input.generateId(),
      ),
    ];
  }

  if (input.cupFormat === 'groups_knockout') {
    const groupsCount = input.groupsCount ?? 4;
    const advancePerGroup = input.advancePerGroup ?? 2;
    if (
      !Number.isInteger(groupsCount) ||
      groupsCount < 1 ||
      !Number.isInteger(advancePerGroup) ||
      advancePerGroup < 1 ||
      groupsCount * advancePerGroup > input.totalSlots
    ) {
      throw new DomainError(
        'A configuração de grupos e classificados por grupo excede o total de vagas da copa.',
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }

    return [
      new CompetitionStage(
        {
          federationId: input.federationId,
          competitionId: input.competitionId,
          order: 1,
          name: 'Fase de Grupos',
          type: 'GROUP_STAGE',
          config: {
            groupsCount,
            advancePerGroup,
            matchFormat: input.groupStageMatchFormat ?? 'round_trip',
            pointsWin: input.pointsWin ?? 3,
            pointsDraw: input.pointsDraw ?? 1,
            pointsLoss: input.pointsLoss ?? 0,
            tiebreakers: input.tiebreakers ?? [],
            advancementRule: {
              advancePerGroup,
              targetStageOrder: 2,
            },
          },
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
        input.generateId(),
      ),
      new CompetitionStage(
        {
          federationId: input.federationId,
          competitionId: input.competitionId,
          order: 2,
          name: 'Fase Eliminatória',
          type: 'KNOCKOUT',
          config: knockoutConfig,
          createdAt: input.createdAt,
          updatedAt: input.createdAt,
        },
        input.generateId(),
      ),
    ];
  }

  // league_knockout (estilo nova Champions League)
  const qualifiers = input.leagueStageQualifiers ?? 8;
  if (
    !Number.isInteger(qualifiers) ||
    qualifiers < 2 ||
    qualifiers > input.totalSlots
  ) {
    throw new DomainError(
      'Copas em formato liga + mata-mata devem classificar entre 2 e o total de vagas da copa.',
      { code: 'INVALID_COMPETITION_STAGE' },
    );
  }
  return [
    new CompetitionStage(
      {
        federationId: input.federationId,
        competitionId: input.competitionId,
        order: 1,
        name: 'Fase de Liga',
        type: 'LEAGUE',
        config: {
          totalSlots: input.totalSlots,
          matchFormat: input.groupStageMatchFormat ?? 'single',
          pointsWin: input.pointsWin ?? 3,
          pointsDraw: input.pointsDraw ?? 1,
          pointsLoss: input.pointsLoss ?? 0,
          tiebreakers: input.tiebreakers ?? [],
          advancementRule: {
            qualifiersCount: qualifiers,
            targetStageOrder: 2,
          },
        },
        createdAt: input.createdAt,
        updatedAt: input.createdAt,
      },
      input.generateId(),
    ),
    new CompetitionStage(
      {
        federationId: input.federationId,
        competitionId: input.competitionId,
        order: 2,
        name: 'Fase Eliminatória',
        type: 'KNOCKOUT',
        config: {
          ...knockoutConfig,
          qualifiersCount: qualifiers,
        },
        createdAt: input.createdAt,
        updatedAt: input.createdAt,
      },
      input.generateId(),
    ),
  ];
}

export function resolveQualificationTargetStageOrder(
  entryStage: QualificationEntryStage,
  totalStages: number,
): number {
  if (entryStage === 'knockout_bye' && totalStages >= 2) {
    return 2;
  }
  return 1;
}
