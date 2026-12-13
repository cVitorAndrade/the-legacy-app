import {
  Competition as PrismaCompetition,
  CompetitionQualificationRule as PrismaQualificationRule,
  CompetitionSeries as PrismaCompetitionSeries,
  CompetitionStage as PrismaCompetitionStage,
  Prisma,
} from '@repo/database';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionSeries } from 'src/modules/competition/domain/entities/competition-series.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import {
  COMPETITION_FORMATS,
  COMPETITION_KINDS,
  COMPETITION_STAGE_TYPES,
  COMPETITION_STATUSES,
  CUP_CATEGORIES,
  CompetitionFormat,
  CompetitionKind,
  CompetitionStageType,
  CompetitionStatus,
  CupCategory,
  QUALIFICATION_ENTRY_STAGES,
  QUALIFICATION_SOURCE_TYPES,
  QualificationEntryStage,
  QualificationSourceType,
} from 'src/modules/competition/domain/enums/competition.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';

const VALID_KINDS = new Set<string>(COMPETITION_KINDS);
const VALID_CATEGORIES = new Set<string>(CUP_CATEGORIES);
const VALID_FORMATS = new Set<string>(COMPETITION_FORMATS);
const VALID_STATUSES = new Set<string>(COMPETITION_STATUSES);
const VALID_STAGE_TYPES = new Set<string>(COMPETITION_STAGE_TYPES);
const VALID_QUAL_SOURCES = new Set<string>(QUALIFICATION_SOURCE_TYPES);
const VALID_QUAL_ENTRIES = new Set<string>(QUALIFICATION_ENTRY_STAGES);

function parseJsonObject(raw: Prisma.JsonValue, field: string): JsonObject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(`JSON "${field}" corrompido na competição.`, {
      code: 'INVALID_COMPETITION',
    });
  }
  return raw as JsonObject;
}

export class PrismaCompetitionMapper {
  static toSeriesPersistence(
    series: CompetitionSeries,
  ): Prisma.CompetitionSeriesCreateManyInput {
    return {
      id: series.id,
      federationId: series.federationId,
      kind: series.kind,
      category: series.category,
      name: series.name,
      acronym: series.acronym,
      color: series.color,
      divisionLevel: series.divisionLevel,
      trophyName: series.trophyName,
      trophyAssetUrl: series.trophyAssetUrl,
      isActive: series.isActive,
      createdAt: series.createdAt,
      updatedAt: series.updatedAt,
    };
  }

  static toSeriesDomain(raw: PrismaCompetitionSeries): CompetitionSeries {
    if (!VALID_KINDS.has(raw.kind)) {
      throw new DomainError(
        `kind de série de competição corrompido: "${raw.kind}".`,
        { code: 'INVALID_COMPETITION_SERIES' },
      );
    }
    if (raw.category !== null && !VALID_CATEGORIES.has(raw.category)) {
      throw new DomainError(
        `category de série de competição corrompida: "${raw.category}".`,
        { code: 'INVALID_COMPETITION_SERIES' },
      );
    }

    return new CompetitionSeries(
      {
        federationId: raw.federationId,
        kind: raw.kind as CompetitionKind,
        category: raw.category as CupCategory | null,
        name: raw.name,
        acronym: raw.acronym,
        color: raw.color,
        divisionLevel: raw.divisionLevel,
        trophyName: raw.trophyName,
        trophyAssetUrl: raw.trophyAssetUrl,
        isActive: raw.isActive,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toCompetitionPersistence(
    competition: Competition,
  ): Prisma.CompetitionCreateManyInput {
    return {
      id: competition.id,
      federationId: competition.federationId,
      seasonId: competition.seasonId,
      seriesId: competition.seriesId,
      sourceClientId: competition.sourceClientId,
      kind: competition.kind,
      category: competition.category,
      name: competition.name,
      acronym: competition.acronym,
      color: competition.color,
      divisionLevel: competition.divisionLevel,
      clubsCount: competition.clubsCount,
      format: competition.format,
      scheduleConfig: competition.scheduleConfig as Prisma.InputJsonValue,
      promotionSlots: competition.promotionSlots,
      relegationSlots: competition.relegationSlots,
      promotionPlayoffSlots: competition.promotionPlayoffSlots,
      relegationPlayoffSlots: competition.relegationPlayoffSlots,
      promotionDestinationId: competition.promotionDestinationId,
      relegationDestinationId: competition.relegationDestinationId,
      status: competition.status,
      createdAt: competition.createdAt,
      updatedAt: competition.updatedAt,
    };
  }

  static toCompetitionDomain(raw: PrismaCompetition): Competition {
    if (!VALID_KINDS.has(raw.kind)) {
      throw new DomainError(`kind de competição corrompido: "${raw.kind}".`, {
        code: 'INVALID_COMPETITION',
      });
    }
    if (raw.category !== null && !VALID_CATEGORIES.has(raw.category)) {
      throw new DomainError(
        `category de competição corrompida: "${raw.category}".`,
        { code: 'INVALID_COMPETITION' },
      );
    }
    if (!VALID_FORMATS.has(raw.format)) {
      throw new DomainError(
        `format de competição corrompido: "${raw.format}".`,
        { code: 'INVALID_COMPETITION' },
      );
    }
    if (!VALID_STATUSES.has(raw.status)) {
      throw new DomainError(
        `status de competição corrompido: "${raw.status}".`,
        { code: 'INVALID_COMPETITION' },
      );
    }

    return new Competition(
      {
        federationId: raw.federationId,
        seasonId: raw.seasonId,
        seriesId: raw.seriesId,
        sourceClientId: raw.sourceClientId,
        kind: raw.kind as CompetitionKind,
        category: raw.category as CupCategory | null,
        name: raw.name,
        acronym: raw.acronym,
        color: raw.color,
        divisionLevel: raw.divisionLevel,
        clubsCount: raw.clubsCount,
        format: raw.format as CompetitionFormat,
        scheduleConfig: parseJsonObject(raw.scheduleConfig, 'scheduleConfig'),
        promotionSlots: raw.promotionSlots,
        relegationSlots: raw.relegationSlots,
        promotionPlayoffSlots: raw.promotionPlayoffSlots,
        relegationPlayoffSlots: raw.relegationPlayoffSlots,
        promotionDestinationId: raw.promotionDestinationId,
        relegationDestinationId: raw.relegationDestinationId,
        status: raw.status as CompetitionStatus,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toStagePersistence(
    stage: CompetitionStage,
  ): Prisma.CompetitionStageCreateManyInput {
    return {
      id: stage.id,
      federationId: stage.federationId,
      competitionId: stage.competitionId,
      order: stage.order,
      name: stage.name,
      type: stage.type,
      status: stage.status,
      config: stage.config as Prisma.InputJsonValue,
      createdAt: stage.createdAt,
      updatedAt: stage.updatedAt,
    };
  }

  static toStageDomain(raw: PrismaCompetitionStage): CompetitionStage {
    if (!VALID_STAGE_TYPES.has(raw.type)) {
      throw new DomainError(`Tipo de stage corrompido: "${raw.type}".`, {
        code: 'INVALID_COMPETITION_STAGE',
      });
    }
    if (!VALID_STATUSES.has(raw.status)) {
      throw new DomainError(`Status de stage corrompido: "${raw.status}".`, {
        code: 'INVALID_COMPETITION_STAGE',
      });
    }

    return new CompetitionStage(
      {
        federationId: raw.federationId,
        competitionId: raw.competitionId,
        order: raw.order,
        name: raw.name,
        type: raw.type as CompetitionStageType,
        status: raw.status as CompetitionStatus,
        config: parseJsonObject(raw.config, 'config'),
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      raw.id,
    );
  }

  static toQualificationRulePersistence(
    rule: CompetitionQualificationRule,
  ): Prisma.CompetitionQualificationRuleCreateManyInput {
    return {
      id: rule.id,
      federationId: rule.federationId,
      targetCompetitionId: rule.targetCompetitionId,
      sourceCompetitionId: rule.sourceCompetitionId,
      sourceSeriesId: rule.sourceSeriesId,
      sourceType: rule.sourceType,
      positionFrom: rule.positionFrom,
      slotsCount: rule.slotsCount,
      entryStage: rule.entryStage,
      targetStageOrder: rule.targetStageOrder,
      createdAt: rule.createdAt,
    };
  }

  static toQualificationRuleDomain(
    raw: PrismaQualificationRule,
  ): CompetitionQualificationRule {
    if (!VALID_QUAL_SOURCES.has(raw.sourceType)) {
      throw new DomainError(
        `sourceType de qualificação corrompido: "${raw.sourceType}".`,
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }
    if (!VALID_QUAL_ENTRIES.has(raw.entryStage)) {
      throw new DomainError(
        `entryStage de qualificação corrompido: "${raw.entryStage}".`,
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }

    return new CompetitionQualificationRule(
      {
        federationId: raw.federationId,
        targetCompetitionId: raw.targetCompetitionId,
        sourceCompetitionId: raw.sourceCompetitionId,
        sourceSeriesId: raw.sourceSeriesId,
        sourceType: raw.sourceType as QualificationSourceType,
        positionFrom: raw.positionFrom,
        slotsCount: raw.slotsCount,
        entryStage: raw.entryStage as QualificationEntryStage,
        targetStageOrder: raw.targetStageOrder,
        createdAt: raw.createdAt,
      },
      raw.id,
    );
  }
}
