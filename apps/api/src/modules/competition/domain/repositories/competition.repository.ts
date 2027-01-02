import { CompetitionQualificationRule } from '../entities/competition-qualification-rule.entity';
import { CompetitionSeries } from '../entities/competition-series.entity';
import { CompetitionStage } from '../entities/competition-stage.entity';
import { Competition } from '../entities/competition.entity';
import { CompetitionStatus } from '../enums/competition.enum';

export interface CompetitionWithStageList {
  competition: Competition;
  stages: CompetitionStage[];
}

export interface CompetitionWithStages extends CompetitionWithStageList {
  qualificationRules: CompetitionQualificationRule[];
}

export abstract class CompetitionRepository {
  abstract createManySeries(series: CompetitionSeries[]): Promise<void>;
  abstract findSeriesByFederation(
    federationId: string,
  ): Promise<CompetitionSeries[]>;
  abstract createManyCompetitions(competitions: Competition[]): Promise<void>;
  abstract createManyStages(stages: CompetitionStage[]): Promise<void>;
  abstract createManyQualificationRules(
    rules: CompetitionQualificationRule[],
  ): Promise<void>;
  abstract findById(
    federationId: string,
    competitionId: string,
  ): Promise<CompetitionWithStages | null>;
  abstract findManyBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<CompetitionWithStages[]>;
  abstract findManyBySeasonIds(
    federationIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, CompetitionWithStageList[]>>;
  abstract updateCompetitionStatus(
    federationId: string,
    competitionId: string,
    status: CompetitionStatus,
    updatedAt: Date,
    expectedCurrentStatus?: CompetitionStatus,
  ): Promise<boolean>;
  abstract updateStageStatus(
    federationId: string,
    stageId: string,
    status: CompetitionStatus,
    updatedAt: Date,
    expectedCurrentStatus?: CompetitionStatus,
  ): Promise<boolean>;
}
