import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaCompetitionFederationReadAdapter } from './prisma-competition-federation-read.adapter';

describe('PrismaCompetitionFederationReadAdapter', () => {
  it('resolve meta da federação, temporadas, clubes com averageOvr (1 casa) e goleiro titular Slot 0 do Plano A', async () => {
    const prisma = {
      federation: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Liga Legacy',
          slug: 'liga-legacy',
          timezone: 'America/Sao_Paulo',
          currencySymbol: '€',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: { hidePreDrawnRoster: true },
        }),
      },
      season: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'T1',
            status: 'active',
            operationsConfig: { resultDetailLevel: 'full_with_cards' },
            financesConfig: {},
            draftConfig: {
              draftMode: 'balanced_auto',
              executionTiming: 'pre_deploy',
            },
          },
        ]),
      },
      seasonClub: {
        findMany: jest.fn().mockResolvedValue([
          {
            clubId: 'c1',
            divisionCompetitionId: 'div-1',
            season: { number: 1 },
            club: {
              id: 'c1',
              name: 'Milan',
              abbreviation: 'MIL',
              logoUrl: null,
              primaryColor: '#ff0000',
            },
          },
        ]),
      },
      federationMember: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'mem-1',
            clubId: 'c1',
            user: { name: 'Carlo', username: 'carlo' },
          },
        ]),
      },
      clubPlayer: {
        findMany: jest.fn().mockResolvedValue([
          {
            clubId: 'c1',
            optSlotIndex: 0,
            closingOverall: 82,
            season: { status: 'finished' },
            player: {
              id: 'p1',
              name: 'Dida',
              registeredPosition: 'GK',
              overall: 85,
            },
          },
          {
            clubId: 'c1',
            optSlotIndex: 1,
            closingOverall: 84,
            season: { status: 'finished' },
            player: {
              id: 'p2',
              name: 'Maldini',
              registeredPosition: 'CB',
              overall: 86,
            },
          },
        ]),
      },
      player: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'p-free',
            name: 'Shevchenko',
            registeredPosition: 'CF',
            overall: 91,
          },
        ]),
      },
      squadGamePlan: {
        findMany: jest.fn().mockResolvedValue([
          {
            clubId: 'c1',
            starterPlayerIdsJson: ['gk-plan-a', 'p2', 'p3'],
          },
        ]),
      },
    };

    const adapter = new PrismaCompetitionFederationReadAdapter(
      prisma as unknown as PrismaService,
    );

    const meta = await adapter.findFederationMeta('fed-1');
    expect(meta?.hidePreDrawnRoster).toBe(true);
    expect(meta?.assignmentMode).toBe('self_pick');

    const seasons = await adapter.listSeasonsByFederation('fed-1');
    expect(seasons).toHaveLength(1);
    expect(seasons[0].status).toBe('active');

    const clubs = await adapter.listSeasonClubs('fed-1', 'season-1');
    expect(clubs).toHaveLength(1);
    expect(clubs[0].averageOvr).toBe(85.5);
    expect(clubs[0].isOccupied).toBe(true);

    const gkMap = await adapter.findPrimaryGoalkeeperIdsByClub(
      'fed-1',
      'season-1',
      ['c1'],
    );
    expect(gkMap.get('c1')).toBe('gk-plan-a');

    // CMP-TEM-01 / SQD-ELE-03: temporada encerrada preserva closingOverall em listSeasonClubPlayers
    const clubPlayers = await adapter.listSeasonClubPlayers(
      'fed-1',
      'season-1',
      ['c1'],
    );
    expect(clubPlayers[0].overall).toBe(82);

    // FIN-PRZ-01: findPlayersByIds resgata atletas dispensados/transferidos escopado por federationId
    const extras = await adapter.findPlayersByIds('fed-1', ['p-free']);
    expect(extras.get('p-free')?.playerName).toBe('Shevchenko');
    expect(prisma.player.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1', id: { in: ['p-free'] } },
      }),
    );
  });
});
