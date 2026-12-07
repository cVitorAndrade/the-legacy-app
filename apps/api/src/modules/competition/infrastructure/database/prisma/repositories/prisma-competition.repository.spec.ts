import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaCompetitionRepository } from './prisma-competition.repository';

describe('PrismaCompetitionRepository', () => {
  const createManyComp = jest.fn();
  const findManyComp = jest.fn();
  const createManyStages = jest.fn();
  const createManyRules = jest.fn();

  const prismaService = {
    competition: {
      createMany: createManyComp,
      findMany: findManyComp,
    },
    competitionStage: {
      createMany: createManyStages,
    },
    competitionQualificationRule: {
      createMany: createManyRules,
    },
  } as unknown as PrismaService;

  const repository = new PrismaCompetitionRepository(prismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persiste competições, stages e regras e filtra por federationId e seasonId na leitura', async () => {
    const comp = new Competition({
      federationId: 'fed-1',
      seasonId: 'season-1',
      kind: 'league',
      name: 'Série A',
      acronym: 'SAE',
      color: '#9cff93',
      divisionLevel: 1,
      clubsCount: 16,
      format: 'points',
      scheduleConfig: {},
    });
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

    await repository.createManyCompetitions([]);
    await repository.createManyStages([]);
    await repository.createManyQualificationRules([]);
    expect(createManyComp).not.toHaveBeenCalled();

    await repository.createManyCompetitions([comp]);
    await repository.createManyStages([stage]);
    await repository.createManyQualificationRules([rule]);
    expect(createManyComp).toHaveBeenCalledTimes(1);
    expect(createManyStages).toHaveBeenCalledTimes(1);
    expect(createManyRules).toHaveBeenCalledTimes(1);

    findManyComp.mockResolvedValueOnce([]);
    await repository.findManyBySeason('fed-1', 'season-1');
    expect(findManyComp).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1', seasonId: 'season-1' },
      }),
    );

    expect((await repository.findManyBySeasonIds([], [])).size).toBe(0);

    findManyComp.mockResolvedValueOnce([]);
    await repository.findManyBySeasonIds(['fed-1'], ['season-1']);
    expect(findManyComp).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          federationId: { in: ['fed-1'] },
          seasonId: { in: ['season-1'] },
        },
      }),
    );
  });
});
