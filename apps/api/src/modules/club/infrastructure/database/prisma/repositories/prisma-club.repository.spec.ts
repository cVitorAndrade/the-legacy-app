import { ClubPlayer } from 'src/modules/club/domain/entities/club-player.entity';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaClubPlayerRepository } from './prisma-club-player.repository';
import { PrismaClubRepository } from './prisma-club.repository';

describe('PrismaClubRepository & PrismaClubPlayerRepository', () => {
  const clubCreateMany = jest.fn();
  const clubFindMany = jest.fn();
  const clubGroupBy = jest.fn();
  const cpCreateMany = jest.fn();
  const cpFindMany = jest.fn();

  const prismaService = {
    club: {
      createMany: clubCreateMany,
      findMany: clubFindMany,
      groupBy: clubGroupBy,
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

  it('filtra por federationId e seasonId em ClubRepository e agrupa contagens', async () => {
    const club = new Club({
      federationId: 'fed-1',
      seasonId: 'season-1',
      name: 'Arsenal',
      abbreviation: 'ASN',
    });

    await clubRepo.createMany([]);
    expect(clubCreateMany).not.toHaveBeenCalled();

    await clubRepo.createMany([club]);
    expect(clubCreateMany).toHaveBeenCalledTimes(1);

    clubFindMany.mockResolvedValueOnce([]);
    await clubRepo.findManyBySeason('fed-1', 'season-1');
    expect(clubFindMany).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', seasonId: 'season-1' },
      orderBy: [{ name: 'asc' }],
    });

    clubGroupBy.mockResolvedValueOnce([
      { seasonId: 'season-1', _count: { _all: 16 } },
    ]);
    const counts = await clubRepo.countBySeasonIds(['fed-1'], ['season-1']);
    expect(counts.get('season-1')).toBe(16);
    expect(clubGroupBy).toHaveBeenCalledWith({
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

  it('calcula estatísticas e top 3 destaques por clube em ClubPlayerRepository', async () => {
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

    const stats = await cpRepo.getRosterStatsByClubIds(['fed-1'], ['club-1']);
    expect(cpFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          federationId: { in: ['fed-1'] },
          clubId: { in: ['club-1'] },
        },
      }),
    );
    const c1 = stats.get('club-1');
    expect(c1?.squadCount).toBe(4);
    expect(c1?.averageOvr).toBe(89);
    expect(c1?.highlightPlayers).toHaveLength(3);
    expect(c1?.highlightPlayers[0].name).toBe('Zidane');
  });
});
