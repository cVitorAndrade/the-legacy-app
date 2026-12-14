import { ClubPlayer } from 'src/modules/club/domain/entities/club-player.entity';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { SeasonClub } from 'src/modules/club/domain/entities/season-club.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaClubPlayerRepository } from './prisma-club-player.repository';
import { PrismaClubRepository } from './prisma-club.repository';

describe('PrismaClubRepository & PrismaClubPlayerRepository', () => {
  const clubCreateMany = jest.fn();
  const clubFindFirst = jest.fn();
  const clubFindMany = jest.fn();
  const clubUpdateMany = jest.fn();
  const seasonClubCreateMany = jest.fn();
  const seasonClubFindMany = jest.fn();
  const seasonClubGroupBy = jest.fn();
  const cpCreateMany = jest.fn();
  const cpFindMany = jest.fn();

  const prismaService = {
    club: {
      createMany: clubCreateMany,
      findFirst: clubFindFirst,
      findMany: clubFindMany,
      updateMany: clubUpdateMany,
    },
    seasonClub: {
      createMany: seasonClubCreateMany,
      findMany: seasonClubFindMany,
      groupBy: seasonClubGroupBy,
    },
    clubPlayer: {
      createMany: cpCreateMany,
      findMany: cpFindMany,
    },
  } as unknown as PrismaService;

  const clubRepo = new PrismaClubRepository(prismaService);
  const cpRepo = new PrismaClubPlayerRepository(prismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FED-CLB-01: persiste Club permanente + SeasonClub e filtra por federationId e seasonId nas consultas', async () => {
    const club = new Club(
      {
        federationId: 'fed-1',
        name: 'Arsenal',
        abbreviation: 'ASN',
      },
      'club-1',
    );
    const seasonClub = new SeasonClub({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      initialBudget: 50_000_000n,
    });

    await clubRepo.createMany([]);
    await clubRepo.createManySeasonClubs([]);
    expect(clubCreateMany).not.toHaveBeenCalled();
    expect(seasonClubCreateMany).not.toHaveBeenCalled();

    await clubRepo.createMany([club]);
    await clubRepo.createManySeasonClubs([seasonClub]);
    expect(clubCreateMany).toHaveBeenCalledTimes(1);
    expect(seasonClubCreateMany).toHaveBeenCalledTimes(1);

    seasonClubFindMany.mockResolvedValueOnce([]);
    await clubRepo.findManyBySeason('fed-1', 'season-1');
    expect(seasonClubFindMany).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', seasonId: 'season-1' },
      include: { club: true },
      orderBy: [{ club: { name: 'asc' } }],
    });

    seasonClubGroupBy.mockResolvedValueOnce([
      { seasonId: 'season-1', _count: { _all: 16 } },
    ]);
    const counts = await clubRepo.countBySeasonIds(['fed-1'], ['season-1']);
    expect(counts.get('season-1')).toBe(16);
    expect(seasonClubGroupBy).toHaveBeenCalledWith({
      by: ['seasonId'],
      where: {
        federationId: { in: ['fed-1'] },
        seasonId: { in: ['season-1'] },
      },
      _count: { _all: true },
    });

    clubFindMany.mockResolvedValueOnce([]);
    await clubRepo.findByIds(['fed-1'], ['club-1']);
    expect(clubFindMany).toHaveBeenCalledWith({
      where: {
        federationId: { in: ['fed-1'] },
        id: { in: ['club-1'] },
      },
    });
  });

  it('FED-MEM-03 & FED-MEM-07: findById e updateEconomyState filtram por federationId e aplicam versão otimista', async () => {
    const now = new Date('2026-12-14T00:00:00.000Z');
    clubFindFirst.mockResolvedValueOnce(null);
    expect(await clubRepo.findById('fed-1', 'missing')).toBeNull();

    clubUpdateMany.mockResolvedValueOnce({ count: 0 });
    expect(
      await clubRepo.updateEconomyState({
        federationId: 'fed-1',
        clubId: 'club-1',
        isEconomyFrozen: false,
        expectedVersion: 1,
        updatedAt: now,
      }),
    ).toBeNull();

    clubUpdateMany.mockResolvedValueOnce({ count: 1 });
    clubFindFirst.mockResolvedValueOnce({
      id: 'club-1',
      federationId: 'fed-1',
      optClubIndex: 10,
      name: 'Arsenal',
      abbreviation: 'ASN',
      logoUrl: null,
      primaryColor: null,
      secondaryColor: null,
      isEconomyFrozen: false,
      version: 2,
      createdAt: now,
      updatedAt: now,
    });

    const updated = await clubRepo.updateEconomyState({
      federationId: 'fed-1',
      clubId: 'club-1',
      isEconomyFrozen: false,
      expectedVersion: 1,
      updatedAt: now,
    });
    expect(updated?.isEconomyFrozen).toBe(false);
    expect(updated?.version).toBe(2);
    expect(clubUpdateMany).toHaveBeenLastCalledWith({
      where: { id: 'club-1', federationId: 'fed-1', version: 1 },
      data: {
        isEconomyFrozen: false,
        version: { increment: 1 },
        updatedAt: now,
      },
    });
  });

  it('calcula estatísticas e top 3 destaques por clube em ClubPlayerRepository filtrando por seasonIds', async () => {
    const cp = new ClubPlayer({
      federationId: 'fed-1',
      seasonId: 'season-1',
      clubId: 'club-1',
      playerId: 'p-1',
      shirtNumber: 10,
    });
    await cpRepo.createMany([cp]);
    expect(cpCreateMany).toHaveBeenCalledTimes(1);

    cpFindMany.mockResolvedValueOnce([
      {
        clubId: 'club-1',
        isPreAllocated: true,
        player: {
          id: 'p-1',
          name: 'Zidane',
          registeredPosition: 'AM',
          overall: 95,
        },
      },
      {
        clubId: 'club-1',
        isPreAllocated: false,
        player: {
          id: 'p-2',
          name: 'Casillas',
          registeredPosition: 'GK',
          overall: 91,
        },
      },
      {
        clubId: 'club-1',
        isPreAllocated: false,
        player: {
          id: 'p-3',
          name: 'Ramos',
          registeredPosition: 'SB',
          overall: 86,
        },
      },
      {
        clubId: 'club-1',
        isPreAllocated: false,
        player: {
          id: 'p-4',
          name: 'Guti',
          registeredPosition: 'CM',
          overall: 84,
        },
      },
    ]);

    const stats = await cpRepo.getRosterStatsByClubIds(
      ['fed-1'],
      ['club-1'],
      ['season-1'],
    );
    expect(cpFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          federationId: { in: ['fed-1'] },
          clubId: { in: ['club-1'] },
          seasonId: { in: ['season-1'] },
        },
      }),
    );
    const c1 = stats.get('club-1');
    expect(c1?.squadCount).toBe(4);
    expect(c1?.averageOvr).toBe(89);
    expect(c1?.highlightPlayers).toHaveLength(3);
    expect(c1?.highlightPlayers[0].name).toBe('Zidane');

    // SQD-ELE-03: sem seasonIds retorna mapa vazio sem consultar banco (nunca agrega múltiplas temporadas)
    cpFindMany.mockClear();
    const emptyStats = await cpRepo.getRosterStatsByClubIds(
      ['fed-1'],
      ['club-1'],
      [],
    );
    expect(emptyStats.size).toBe(0);
    expect(cpFindMany).not.toHaveBeenCalled();
  });
});
