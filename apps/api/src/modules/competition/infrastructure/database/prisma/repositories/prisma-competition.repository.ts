import { Injectable } from '@nestjs/common';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionSeries } from 'src/modules/competition/domain/entities/competition-series.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionStatus } from 'src/modules/competition/domain/enums/competition.enum';
import {
  CompetitionRepository,
  CompetitionWithStageList,
  CompetitionWithStages,
} from 'src/modules/competition/domain/repositories/competition.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaCompetitionMapper } from '../mappers/prisma-competition.mapper';

@Injectable()
export class PrismaCompetitionRepository implements CompetitionRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async createManySeries(series: CompetitionSeries[]): Promise<void> {
    if (series.length === 0) return;

    await this.prismaService.competitionSeries.createMany({
      data: series.map((item) =>
        PrismaCompetitionMapper.toSeriesPersistence(item),
      ),
    });
  }

  async findSeriesByFederation(
    federationId: string,
  ): Promise<CompetitionSeries[]> {
    const rows = await this.prismaService.competitionSeries.findMany({
      where: { federationId },
      orderBy: [{ kind: 'desc' }, { divisionLevel: 'asc' }, { name: 'asc' }],
    });

    return rows.map((row) => PrismaCompetitionMapper.toSeriesDomain(row));
  }

  async createManyCompetitions(competitions: Competition[]): Promise<void> {
    if (competitions.length === 0) return;

    // Insere sem self-FKs de acesso/rebaixamento primeiro para suportar ciclos (Série A <-> Série B)
    await this.prismaService.competition.createMany({
      data: competitions.map((comp) => ({
        ...PrismaCompetitionMapper.toCompetitionPersistence(comp),
        promotionDestinationId: null,
        relegationDestinationId: null,
      })),
    });

    const withDestinations = competitions.filter(
      (comp) =>
        comp.promotionDestinationId !== null ||
        comp.relegationDestinationId !== null,
    );

    for (const comp of withDestinations) {
      // Regra: PLT-TEN-01 — atualização escopada explicitamente por federationId
      await this.prismaService.competition.updateMany({
        where: { id: comp.id, federationId: comp.federationId },
        data: {
          promotionDestinationId: comp.promotionDestinationId,
          relegationDestinationId: comp.relegationDestinationId,
        },
      });
    }
  }

  async createManyStages(stages: CompetitionStage[]): Promise<void> {
    if (stages.length === 0) return;

    await this.prismaService.competitionStage.createMany({
      data: stages.map((stage) =>
        PrismaCompetitionMapper.toStagePersistence(stage),
      ),
    });
  }

  async createManyQualificationRules(
    rules: CompetitionQualificationRule[],
  ): Promise<void> {
    if (rules.length === 0) return;

    await this.prismaService.competitionQualificationRule.createMany({
      data: rules.map((rule) =>
        PrismaCompetitionMapper.toQualificationRulePersistence(rule),
      ),
    });
  }

  async findManyBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<CompetitionWithStages[]> {
    const rows = await this.prismaService.competition.findMany({
      where: {
        federationId,
        seasonId,
      },
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
        targetQualifications: {
          orderBy: [{ priority: 'asc' }, { positionFrom: 'asc' }],
        },
      },
      orderBy: [{ kind: 'desc' }, { divisionLevel: 'asc' }, { name: 'asc' }],
    });

    return rows.map((row) => ({
      competition: PrismaCompetitionMapper.toCompetitionDomain(row),
      stages: row.stages.map((s) => PrismaCompetitionMapper.toStageDomain(s)),
      qualificationRules: row.targetQualifications.map((r) =>
        PrismaCompetitionMapper.toQualificationRuleDomain(r),
      ),
    }));
  }

  async findManyBySeasonIds(
    federationIds: string[],
    seasonIds: string[],
  ): Promise<Map<string, CompetitionWithStageList[]>> {
    const map = new Map<string, CompetitionWithStageList[]>();
    if (federationIds.length === 0 || seasonIds.length === 0) return map;

    const rows = await this.prismaService.competition.findMany({
      where: {
        federationId: { in: federationIds },
        seasonId: { in: seasonIds },
      },
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
      },
      orderBy: [{ kind: 'desc' }, { divisionLevel: 'asc' }, { name: 'asc' }],
    });

    for (const row of rows) {
      const comp = PrismaCompetitionMapper.toCompetitionDomain(row);
      const stages = (row.stages ?? []).map((stage) =>
        PrismaCompetitionMapper.toStageDomain(stage),
      );
      const list = map.get(comp.seasonId) ?? [];
      list.push({ competition: comp, stages });
      map.set(comp.seasonId, list);
    }

    return map;
  }

  async findById(
    federationId: string,
    competitionId: string,
  ): Promise<CompetitionWithStages | null> {
    // Regra: PLT-TEN-01 — leitura escopada explicitamente por federationId
    const row = await this.prismaService.competition.findFirst({
      where: {
        id: competitionId,
        federationId,
      },
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
        targetQualifications: {
          orderBy: [{ priority: 'asc' }, { positionFrom: 'asc' }],
        },
      },
    });
    if (!row) return null;

    return {
      competition: PrismaCompetitionMapper.toCompetitionDomain(row),
      stages: row.stages.map((s) => PrismaCompetitionMapper.toStageDomain(s)),
      qualificationRules: row.targetQualifications.map((r) =>
        PrismaCompetitionMapper.toQualificationRuleDomain(r),
      ),
    };
  }

  async updateCompetitionStatus(
    federationId: string,
    competitionId: string,
    status: CompetitionStatus,
    updatedAt: Date,
    expectedCurrentStatus?: CompetitionStatus,
  ): Promise<boolean> {
    const result = await this.prismaService.competition.updateMany({
      where: {
        id: competitionId,
        federationId,
        ...(expectedCurrentStatus ? { status: expectedCurrentStatus } : {}),
      },
      data: { status, updatedAt },
    });
    return result.count > 0;
  }

  async updateStageStatus(
    federationId: string,
    stageId: string,
    status: CompetitionStatus,
    updatedAt: Date,
    expectedCurrentStatus?: CompetitionStatus,
  ): Promise<boolean> {
    const result = await this.prismaService.competitionStage.updateMany({
      where: {
        id: stageId,
        federationId,
        ...(expectedCurrentStatus ? { status: expectedCurrentStatus } : {}),
      },
      data: { status, updatedAt },
    });
    return result.count > 0;
  }
}
