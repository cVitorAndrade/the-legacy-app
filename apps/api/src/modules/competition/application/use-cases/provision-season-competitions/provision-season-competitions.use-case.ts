import { Injectable } from '@nestjs/common';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionSeries } from 'src/modules/competition/domain/entities/competition-series.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import {
  CupCategory,
  QualificationEntryStage,
  QualificationSourceType,
} from 'src/modules/competition/domain/enums/competition.enum';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  compileCupStages,
  compileLeagueStages,
  resolveQualificationTargetStageOrder,
} from 'src/modules/competition/domain/services/competition-stage-compiler';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface ProvisionLeagueInput {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  clubsCount: number;
  color: string;
  leagueFormat: 'points' | 'points_knockout';
  format: 'single' | 'round_trip';
  playoffQualifiers?: number;
  playoffLegs?: 'single_leg' | 'two_legs';
  playoffFinalLegs?: 'single_leg' | 'two_legs';
  pointsWin?: number;
  pointsDraw?: number;
  pointsLoss?: number;
  tiebreakers?: string[];
  promotionSlots?: number;
  promotionDestinationId?: string;
  relegationSlots?: number;
  relegationDestinationId?: string;
  scheduleConfig?: JsonObject;
}

export interface ProvisionCupQualificationInput {
  sourceType: QualificationSourceType;
  sourceCompetitionId?: string;
  positionFrom: number;
  slotsCount: number;
  entryStage: QualificationEntryStage;
}

export interface ProvisionCupInput {
  id: string;
  name: string;
  acronym: string;
  category: CupCategory;
  color: string;
  totalSlots: number;
  cupFormat: 'knockout' | 'groups_knockout' | 'league_knockout';
  groupsCount?: number;
  advancePerGroup?: number;
  groupStageMatchFormat?: 'single' | 'round_trip';
  leagueStageQualifiers?: number;
  pointsWin?: number;
  pointsDraw?: number;
  pointsLoss?: number;
  knockoutLegs?: 'single_leg' | 'two_legs';
  finalLegs?: 'single_leg' | 'two_legs';
  knockoutTiebreak?: 'extra_time_penalties' | 'penalties_direct';
  awayGoalsRule?: boolean;
  seedingMode?: 'random' | 'seeded_ranking' | 'fixed_bracket';
  thirdPlaceMatch?: boolean;
  tiebreakers?: string[];
  qualificationRules?: ProvisionCupQualificationInput[];
  scheduleConfig?: JsonObject;
}

export interface ProvisionedDivisionRef {
  id: string;
  tempId: string;
  divisionLevel: number;
  clubsCount: number;
}

export interface ProvisionSeasonCompetitionsResult {
  leaguesCount: number;
  cupsCount: number;
  divisions: ProvisionedDivisionRef[];
  competitionIdByTempId: Map<string, string>;
}

function isEmptyRef(value: string | undefined): boolean {
  return !value || value === 'none' || value.trim().length === 0;
}

@Injectable()
export class ProvisionSeasonCompetitionsUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly random: Random,
  ) {}

  async execute(params: {
    federationId: string;
    seasonId: string;
    leagues: ProvisionLeagueInput[];
    cups: ProvisionCupInput[];
    createdAt: Date;
  }): Promise<ProvisionSeasonCompetitionsResult> {
    const competitionIdByTempId = new Map<string, string>();
    const seriesIdByTempId = new Map<string, string>();
    const leagueTempIds = new Set<string>();

    for (const league of params.leagues) {
      competitionIdByTempId.set(league.id, this.random.uuid());
      seriesIdByTempId.set(league.id, this.random.uuid());
      leagueTempIds.add(league.id);
    }
    for (const cup of params.cups) {
      competitionIdByTempId.set(cup.id, this.random.uuid());
      seriesIdByTempId.set(cup.id, this.random.uuid());
    }

    const seriesList: CompetitionSeries[] = [];
    const competitions: Competition[] = [];
    const stages: CompetitionStage[] = [];
    const qualificationRules: CompetitionQualificationRule[] = [];
    const divisions: ProvisionedDivisionRef[] = [];

    for (const league of params.leagues) {
      const compId = competitionIdByTempId.get(league.id)!;
      const seriesId = seriesIdByTempId.get(league.id)!;

      // Regra: CMP-SER-01
      seriesList.push(
        new CompetitionSeries(
          {
            federationId: params.federationId,
            kind: 'league',
            name: league.name,
            acronym: league.acronym,
            color: league.color,
            divisionLevel: league.divisionLevel,
            createdAt: params.createdAt,
            updatedAt: params.createdAt,
          },
          seriesId,
        ),
      );

      let promotionDestinationId: string | null = null;
      if (!isEmptyRef(league.promotionDestinationId)) {
        const resolved = competitionIdByTempId.get(
          league.promotionDestinationId!,
        );
        if (!resolved || !leagueTempIds.has(league.promotionDestinationId!)) {
          throw new DomainError(
            `Destino de acesso inválido "${league.promotionDestinationId}" na liga "${league.name}".`,
            { code: 'INVALID_COMPETITION_REFERENCE' },
          );
        }
        promotionDestinationId = resolved;
      }

      let relegationDestinationId: string | null = null;
      if (!isEmptyRef(league.relegationDestinationId)) {
        const resolved = competitionIdByTempId.get(
          league.relegationDestinationId!,
        );
        if (!resolved || !leagueTempIds.has(league.relegationDestinationId!)) {
          throw new DomainError(
            `Destino de rebaixamento inválido "${league.relegationDestinationId}" na liga "${league.name}".`,
            { code: 'INVALID_COMPETITION_REFERENCE' },
          );
        }
        relegationDestinationId = resolved;
      }

      const entity = new Competition(
        {
          federationId: params.federationId,
          seasonId: params.seasonId,
          seriesId,
          sourceClientId: league.id,
          kind: 'league',
          name: league.name,
          acronym: league.acronym,
          color: league.color,
          divisionLevel: league.divisionLevel,
          clubsCount: league.clubsCount,
          format: league.leagueFormat,
          scheduleConfig: league.scheduleConfig ?? {},
          promotionSlots: league.promotionSlots ?? 0,
          relegationSlots: league.relegationSlots ?? 0,
          promotionDestinationId,
          relegationDestinationId,
          createdAt: params.createdAt,
          updatedAt: params.createdAt,
        },
        compId,
      );

      competitions.push(entity);
      divisions.push({
        id: entity.id,
        tempId: league.id,
        divisionLevel: league.divisionLevel,
        clubsCount: league.clubsCount,
      });

      const leagueStages = compileLeagueStages({
        federationId: params.federationId,
        competitionId: entity.id,
        leagueFormat: league.leagueFormat,
        matchFormat: league.format,
        pointsWin: league.pointsWin ?? 3,
        pointsDraw: league.pointsDraw ?? 1,
        pointsLoss: league.pointsLoss ?? 0,
        tiebreakers: league.tiebreakers ?? [],
        playoffQualifiers: league.playoffQualifiers,
        playoffLegs: league.playoffLegs,
        playoffFinalLegs: league.playoffFinalLegs,
        createdAt: params.createdAt,
        generateId: () => this.random.uuid(),
      });
      stages.push(...leagueStages);
    }

    for (const cup of params.cups) {
      const compId = competitionIdByTempId.get(cup.id)!;
      const seriesId = seriesIdByTempId.get(cup.id)!;

      // Regra: CMP-SER-01
      seriesList.push(
        new CompetitionSeries(
          {
            federationId: params.federationId,
            kind: 'cup',
            category: cup.category,
            name: cup.name,
            acronym: cup.acronym,
            color: cup.color,
            createdAt: params.createdAt,
            updatedAt: params.createdAt,
          },
          seriesId,
        ),
      );

      const entity = new Competition(
        {
          federationId: params.federationId,
          seasonId: params.seasonId,
          seriesId,
          sourceClientId: cup.id,
          kind: 'cup',
          category: cup.category,
          name: cup.name,
          acronym: cup.acronym,
          color: cup.color,
          clubsCount: cup.totalSlots,
          format: cup.cupFormat,
          scheduleConfig: cup.scheduleConfig ?? {},
          createdAt: params.createdAt,
          updatedAt: params.createdAt,
        },
        compId,
      );
      competitions.push(entity);

      const cupStages = compileCupStages({
        federationId: params.federationId,
        competitionId: entity.id,
        cupFormat: cup.cupFormat,
        totalSlots: cup.totalSlots,
        groupsCount: cup.groupsCount,
        advancePerGroup: cup.advancePerGroup,
        groupStageMatchFormat: cup.groupStageMatchFormat,
        leagueStageQualifiers: cup.leagueStageQualifiers,
        pointsWin: cup.pointsWin,
        pointsDraw: cup.pointsDraw,
        pointsLoss: cup.pointsLoss,
        knockoutLegs: cup.knockoutLegs ?? 'two_legs',
        finalLegs: cup.finalLegs ?? 'single_leg',
        knockoutTiebreak: cup.knockoutTiebreak ?? 'extra_time_penalties',
        awayGoalsRule: cup.awayGoalsRule ?? false,
        seedingMode: cup.seedingMode ?? 'random',
        thirdPlaceMatch: cup.thirdPlaceMatch ?? false,
        tiebreakers: cup.tiebreakers,
        createdAt: params.createdAt,
        generateId: () => this.random.uuid(),
      });
      stages.push(...cupStages);

      for (const [ruleIndex, rule] of (
        cup.qualificationRules ?? []
      ).entries()) {
        let sourceCompetitionId: string | null = null;
        let sourceSeriesId: string | null = null;
        const requiresCompetitionRef =
          rule.sourceType !== 'all_federation' &&
          rule.sourceType !== 'manual_invite';
        if (requiresCompetitionRef) {
          if (isEmptyRef(rule.sourceCompetitionId)) {
            throw new DomainError(
              `Competição de origem obrigatória para "${rule.sourceType}" na copa "${cup.name}".`,
              { code: 'INVALID_COMPETITION_REFERENCE' },
            );
          }
          const resolved = competitionIdByTempId.get(rule.sourceCompetitionId!);
          if (!resolved) {
            throw new DomainError(
              `Competição de origem inválida "${rule.sourceCompetitionId}" nas regras de classificação da copa "${cup.name}".`,
              { code: 'INVALID_COMPETITION_REFERENCE' },
            );
          }
          sourceCompetitionId = resolved;
          sourceSeriesId =
            seriesIdByTempId.get(rule.sourceCompetitionId!) ?? null;
        }

        const targetStageOrder = resolveQualificationTargetStageOrder(
          rule.entryStage,
          cupStages.length,
        );

        qualificationRules.push(
          new CompetitionQualificationRule(
            {
              federationId: params.federationId,
              targetCompetitionId: entity.id,
              sourceType: rule.sourceType,
              sourceCompetitionId,
              sourceSeriesId,
              positionFrom: rule.positionFrom,
              slotsCount: rule.slotsCount,
              entryStage: rule.entryStage,
              targetStageOrder,
              priority: ruleIndex,
              createdAt: params.createdAt,
            },
            this.random.uuid(),
          ),
        );
      }
    }

    await this.competitionRepository.createManySeries(seriesList);
    await this.competitionRepository.createManyCompetitions(competitions);
    await this.competitionRepository.createManyStages(stages);
    await this.competitionRepository.createManyQualificationRules(
      qualificationRules,
    );

    return {
      leaguesCount: params.leagues.length,
      cupsCount: params.cups.length,
      divisions,
      competitionIdByTempId,
    };
  }
}
