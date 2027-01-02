import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionSeries } from 'src/modules/competition/domain/entities/competition-series.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaCompetitionRepository } from './prisma-competition.repository';

describe('PrismaCompetitionRepository', () => {
  const createManySeries = jest.fn();
  const findManySeries = jest.fn();
  const createManyComp = jest.fn();
  const updateManyComp = jest.fn();
  const findFirstComp = jest.fn();
  const findManyComp = jest.fn();
  const createManyStages = jest.fn();
  const updateManyStages = jest.fn();
  const createManyRules = jest.fn();

  const prismaService = {
    competitionSeries: {
      createMany: createManySeries,
      findMany: findManySeries,
    },
    competition: {
      createMany: createManyComp,
      updateMany: updateManyComp,
      findFirst: findFirstComp,
      findMany: findManyComp,
    },
    competitionStage: {
      createMany: createManyStages,
      updateMany: updateManyStages,
    },
    competitionQualificationRule: {
      createMany: createManyRules,
    },
  } as unknown as PrismaService;

  const repository = new PrismaCompetitionRepository(prismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('CMP-SER-01: persiste séries, competições (com atualização segura de destinos cíclicos), stages e regras filtrando por federationId e seasonId', async () => {
    const seriesA = new CompetitionSeries(
      {
        federationId: 'fed-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SAE',
        color: '#9cff93',
        divisionLevel: 1,
      },
      'series-a',
    );
    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-a',
        kind: 'league',
        name: 'Série A',
        acronym: 'SAE',
        color: '#9cff93',
        divisionLevel: 1,
        clubsCount: 16,
        format: 'points',
        relegationDestinationId: 'comp-b',
        scheduleConfig: {},
      },
      'comp-a',
    );
    const stage = new CompetitionStage({
      federationId: 'fed-1',
      competitionId: comp.id,
      order: 1,
      name: 'Pontos Corridos',
      type: 'LEAGUE',
      config: {},
    });
    const rule = new CompetitionQualificationRule({
      federationId: 'fed-1',
      targetCompetitionId: comp.id,
      sourceType: 'all_federation',
      slotsCount: 16,
      entryStage: 'initial',
    });

    await repository.createManySeries([]);
    await repository.createManyCompetitions([]);
    await repository.createManyStages([]);
    await repository.createManyQualificationRules([]);
    expect(createManySeries).not.toHaveBeenCalled();
    expect(createManyComp).not.toHaveBeenCalled();

    await repository.createManySeries([seriesA]);
    await repository.createManyCompetitions([comp]);
    await repository.createManyStages([stage]);
    await repository.createManyQualificationRules([rule]);
    expect(createManySeries).toHaveBeenCalledTimes(1);
    expect(createManyComp).toHaveBeenCalledTimes(1);
    expect(updateManyComp).toHaveBeenCalledWith({
      where: { id: 'comp-a', federationId: 'fed-1' },
      data: {
        promotionDestinationId: null,
        relegationDestinationId: 'comp-b',
      },
    });
    expect(createManyStages).toHaveBeenCalledTimes(1);
    expect(createManyRules).toHaveBeenCalledTimes(1);

    findManySeries.mockResolvedValueOnce([]);
    await repository.findSeriesByFederation('fed-1');
    expect(findManySeries).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1' },
      }),
    );

    findManyComp.mockResolvedValueOnce([]);
    await repository.findManyBySeason('fed-1', 'season-1');
    const findManySeasonArgs = (
      findManyComp.mock.calls[0] as [
        {
          where: { federationId: string; seasonId: string };
          include: {
            targetQualifications: {
              orderBy: Array<Record<string, 'asc' | 'desc'>>;
            };
          };
        },
      ]
    )[0];
    expect(findManySeasonArgs.where).toEqual({
      federationId: 'fed-1',
      seasonId: 'season-1',
    });
    expect(findManySeasonArgs.include.targetQualifications.orderBy).toEqual([
      { priority: 'asc' },
      { positionFrom: 'asc' },
    ]);

    expect((await repository.findManyBySeasonIds([], [])).size).toBe(0);

    findManyComp.mockResolvedValueOnce([]);
    await repository.findManyBySeasonIds(['fed-1'], ['season-1']);
    expect(findManyComp).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          federationId: { in: ['fed-1'] },
          seasonId: { in: ['season-1'] },
        },
        include: {
          stages: {
            orderBy: { order: 'asc' },
          },
        },
      }),
    );

    findFirstComp.mockResolvedValueOnce(null);
    expect(await repository.findById('fed-1', 'comp-missing')).toBeNull();
    expect(findFirstComp).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'comp-missing', federationId: 'fed-1' },
      }),
    );

    const now = new Date('2026-06-01T12:00:00.000Z');
    updateManyComp.mockResolvedValueOnce({ count: 1 });
    expect(
      await repository.updateCompetitionStatus(
        'fed-1',
        'comp-a',
        'active',
        now,
        'pending',
      ),
    ).toBe(true);
    expect(updateManyComp).toHaveBeenCalledWith({
      where: { id: 'comp-a', federationId: 'fed-1', status: 'pending' },
      data: { status: 'active', updatedAt: now },
    });

    updateManyStages.mockResolvedValueOnce({ count: 0 });
    expect(
      await repository.updateStageStatus(
        'fed-1',
        'stage-1',
        'active',
        now,
        'pending',
      ),
    ).toBe(false);
    expect(updateManyStages).toHaveBeenCalledWith({
      where: { id: 'stage-1', federationId: 'fed-1', status: 'pending' },
      data: { status: 'active', updatedAt: now },
    });
  });
});
