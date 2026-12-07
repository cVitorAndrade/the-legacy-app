import { Injectable } from '@nestjs/common';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import {
  CompetitionRepository,
  CompetitionWithStages,
} from 'src/modules/competition/domain/repositories/competition.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaCompetitionMapper } from '../mappers/prisma-competition.mapper';

@Injectable()
export class PrismaCompetitionRepository implements CompetitionRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async createManyCompetitions(competitions: Competition[]): Promise<void> {
    if (competitions.length === 0) return;

    await this.prismaService.competition.createMany({
      data: competitions.map((comp) =>
        PrismaCompetitionMapper.toCompetitionPersistence(comp),
      ),
    });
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
          orderBy: { positionFrom: 'asc' },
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
  ): Promise<Map<string, Competition[]>> {
    const map = new Map<string, Competition[]>();
    if (federationIds.length === 0 || seasonIds.length === 0) return map;

    const rows = await this.prismaService.competition.findMany({
      where: {
        federationId: { in: federationIds },
        seasonId: { in: seasonIds },
      },
      orderBy: [{ kind: 'desc' }, { divisionLevel: 'asc' }, { name: 'asc' }],
    });

    for (const row of rows) {
      const comp = PrismaCompetitionMapper.toCompetitionDomain(row);
      const list = map.get(comp.seasonId) ?? [];
      list.push(comp);
      map.set(comp.seasonId, list);
    }

    return map;
  }
}
