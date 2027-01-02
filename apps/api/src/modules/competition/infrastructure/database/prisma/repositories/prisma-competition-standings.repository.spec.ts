import { Prisma } from '@repo/database';
import { CompetitionConflictError } from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { KnockoutTie } from 'src/modules/competition/domain/entities/knockout.entities';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaCompetitionStandingsRepository } from './prisma-competition-standings.repository';

describe('PrismaCompetitionStandingsRepository', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');

  function makePrismaMock() {
    return {
      competitionParticipant: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      stageGroup: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      stageStanding: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({}),
      },
      knockoutRound: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      knockoutTie: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      competitionRound: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      match: {
        count: jest.fn().mockResolvedValue(0),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      matchEvent: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      matchPlayerAppearance: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      playerSuspension: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      trophy: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
  }

  it('PLT-TEN-01: escopa consultas de participantes, standings, partidas, eventos e troféus por federationId', async () => {
    const prisma = makePrismaMock();
    const repo = new PrismaCompetitionStandingsRepository(
      prisma as unknown as PrismaService,
    );

    await repo.findParticipantsByCompetition('fed-1', 'comp-1');
    expect(prisma.competitionParticipant.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1', competitionId: 'comp-1' },
      }),
    );

    await repo.findStandingsBySeason('fed-1', 'season-1');
    expect(prisma.stageStanding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1', seasonId: 'season-1' },
      }),
    );

    await repo.findMatchesByCompetition('fed-1', 'comp-1');
    expect(prisma.match.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1', competitionId: 'comp-1' },
      }),
    );

    await repo.findMatchEventsByCompetition('fed-1', 'comp-1');
    expect(prisma.matchEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          federationId: 'fed-1',
          match: {
            federationId: 'fed-1',
            competitionId: 'comp-1',
            status: 'confirmed',
          },
        },
      }),
    );

    await repo.findTrophiesByCompetition('fed-1', 'comp-1');
    expect(prisma.trophy.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1', competitionId: 'comp-1' },
      }),
    );
  });

  it('createManyKnockoutTies insere ties sem self-FKs primeiro e depois atualiza ponteiros nextTieId/loserNextTieId escopados por federationId', async () => {
    const prisma = makePrismaMock();
    const repo = new PrismaCompetitionStandingsRepository(
      prisma as unknown as PrismaService,
    );

    const sf = new KnockoutTie(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'st-1',
        roundId: 'kr-1',
        tieCode: 'SF-1',
        slotOrder: 1,
        homeSeedLabel: 'A',
        awaySeedLabel: 'B',
        nextTieId: 'tie-fin',
        nextTieSlot: 'home',
        loserNextTieId: 'tie-3p',
        loserNextTieSlot: 'home',
        createdAt: now,
        updatedAt: now,
      },
      'tie-sf-1',
    );
    const fin = new KnockoutTie(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'st-1',
        roundId: 'kr-2',
        tieCode: 'FIN-1',
        slotOrder: 1,
        homeSeedLabel: 'Venc SF-1',
        awaySeedLabel: 'Venc SF-2',
        createdAt: now,
        updatedAt: now,
      },
      'tie-fin',
    );

    await repo.createManyKnockoutTies([sf, fin]);

    expect(prisma.knockoutTie.createMany).toHaveBeenCalledTimes(1);
    const createArg = (
      prisma.knockoutTie.createMany.mock.calls[0] as [
        { data: Array<Record<string, unknown>> },
      ]
    )[0];
    const sfInsert = createArg.data.find((item) => item['id'] === 'tie-sf-1');
    expect(sfInsert).toMatchObject({
      id: 'tie-sf-1',
      nextTieId: null,
      loserNextTieId: null,
    });
    expect(prisma.knockoutTie.updateMany).toHaveBeenCalledWith({
      where: { id: 'tie-sf-1', federationId: 'fed-1' },
      data: {
        nextTieId: 'tie-fin',
        nextTieSlot: 'home',
        loserNextTieId: 'tie-3p',
        loserNextTieSlot: 'home',
      },
    });
  });

  it('replaceParticipantsByOriginTypes substitui apenas os originTypes solicitados dentro do tenant', async () => {
    const prisma = makePrismaMock();
    const repo = new PrismaCompetitionStandingsRepository(
      prisma as unknown as PrismaService,
    );
    const participant = new CompetitionParticipant(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        clubId: 'c1',
        originType: 'contingency_manual',
        manualOrder: 1,
        createdAt: now,
      },
      'p1',
    );

    await repo.replaceParticipantsByOriginTypes(
      'fed-1',
      'cup-1',
      ['manual_invite', 'contingency_manual'],
      [participant],
    );

    expect(prisma.competitionParticipant.deleteMany).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-1',
        competitionId: 'cup-1',
        originType: { in: ['manual_invite', 'contingency_manual'] },
      },
    });
    expect(prisma.competitionParticipant.createMany).toHaveBeenCalledTimes(1);
  });

  it('PLT-TEN-01 / fonte-unica-de-regras: upsertManyStandings escopa update por federationId, traduz P2002 em CompetitionConflictError e suporta countUnconfirmedMatchesByStage/updateParticipantSeedRanks', async () => {
    const prisma = makePrismaMock();
    const repo = new PrismaCompetitionStandingsRepository(
      prisma as unknown as PrismaService,
    );

    const standing = new StageStanding({
      federationId: 'fed-1',
      seasonId: 'season-1',
      competitionId: 'comp-1',
      stageId: 'st-1',
      clubId: 'c1',
      position: 1,
    });
    await repo.upsertManyStandings([standing]);
    expect(prisma.stageStanding.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1', stageId: 'st-1', clubId: 'c1' },
      }),
    );
    expect(prisma.stageStanding.create).toHaveBeenCalledTimes(1);

    await repo.countUnconfirmedMatchesByStage('fed-1', 'st-1');
    expect(prisma.match.count).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-1',
        stageId: 'st-1',
        status: { not: 'confirmed' },
      },
    });

    await repo.updateParticipantSeedRanks(
      'fed-1',
      'comp-1',
      [{ clubId: 'c1', seedRank: 1 }],
      now,
    );
    expect(prisma.competitionParticipant.updateMany).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', competitionId: 'comp-1' },
      data: { seedRank: null, updatedAt: now },
    });
    expect(prisma.competitionParticipant.updateMany).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', competitionId: 'comp-1', clubId: 'c1' },
      data: { seedRank: 1, updatedAt: now },
    });

    // Tradução P2002 -> 409 CompetitionConflictError
    prisma.competitionParticipant.createMany.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '7.0.0',
      }),
    );
    await expect(
      repo.createManyParticipants([
        new CompetitionParticipant({
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          clubId: 'c1',
          originType: 'manual_invite',
          manualOrder: 1,
        }),
      ]),
    ).rejects.toBeInstanceOf(CompetitionConflictError);
  });
});
