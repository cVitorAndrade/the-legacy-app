import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaClubPlayerRepository } from './prisma-club-player.repository';

describe('PrismaClubPlayerRepository (FIN-SAL-01 / A15-04)', () => {
  it('inclui atletas cedidos (loanFromClubId) na folha do clube de origem quando includeLoanedOutByOriginClub=true', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        clubId: 'club-receptor',
        shirtNumber: 9,
        salary: 200_000n,
        acquiredPrice: 0n,
        isOnLoan: true,
        loanFromClubId: 'club-origem',
        isPreAllocated: false,
        player: {
          id: 'p-loaned',
          name: 'Emprestado Craque',
          registeredPosition: 'CF',
          overall: 88,
          age: 24,
        },
      },
      {
        clubId: 'club-origem',
        shirtNumber: 1,
        salary: 150_000n,
        acquiredPrice: 1_000_000n,
        isOnLoan: false,
        loanFromClubId: null,
        isPreAllocated: false,
        player: {
          id: 'p-own',
          name: 'Goleiro Titular',
          registeredPosition: 'GK',
          overall: 85,
          age: 28,
        },
      },
    ]);

    const repo = new PrismaClubPlayerRepository({
      clubPlayer: { findMany },
    } as unknown as PrismaService);

    // Consultando apenas club-origem com includeLoanedOutByOriginClub=true traz o próprio + o cedido (com isLoanedOutByClub=true)
    const originRows = await repo.listSeasonPayrollPlayers(
      'fed-1',
      'season-1',
      ['club-origem'],
      { includeLoanedOutByOriginClub: true },
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          federationId: 'fed-1',
          seasonId: 'season-1',
          OR: [
            { clubId: { in: ['club-origem'] } },
            { isOnLoan: true, loanFromClubId: { in: ['club-origem'] } },
          ],
        },
      }),
    );

    expect(originRows).toHaveLength(2);
    expect(originRows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          clubId: 'club-origem',
          playerId: 'p-own',
          isLoanedOutByClub: false,
        }),
        expect.objectContaining({
          clubId: 'club-origem',
          playerId: 'p-loaned',
          isOnLoan: true,
          loanFromClubId: 'club-origem',
          isLoanedOutByClub: true,
        }),
      ]),
    );

    // Sem clubIds (visão geral da federação) projeta tanto o registro no receptor quanto o cedido na origem
    const allRows = await repo.listSeasonPayrollPlayers(
      'fed-1',
      'season-1',
      undefined,
      { includeLoanedOutByOriginClub: true },
    );
    expect(allRows).toHaveLength(3);
    expect(
      allRows.find(
        (r) => r.clubId === 'club-receptor' && r.playerId === 'p-loaned',
      )?.isLoanedOutByClub,
    ).toBe(false);
    expect(
      allRows.find(
        (r) => r.clubId === 'club-origem' && r.playerId === 'p-loaned',
      )?.isLoanedOutByClub,
    ).toBe(true);

    // Com includeLoanedOutByOriginClub omitido (receiving_club), mantém filtro simples sem duplicar cedidos
    findMany.mockResolvedValueOnce([]);
    await repo.listSeasonPayrollPlayers('fed-1', 'season-1', ['club-origem']);
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          federationId: 'fed-1',
          seasonId: 'season-1',
          clubId: { in: ['club-origem'] },
        },
      }),
    );
  });

  it('SQD-OVR-01 (A16-06, A02-10): getRosterStatsByClubIds usa agregação SQL + ROW_NUMBER sem misturar temporadas diferentes', async () => {
    const queryRaw = jest.fn().mockResolvedValue([
      {
        clubId: 'club-1',
        seasonId: 'season-1',
        seasonNumber: 1,
        seasonStatus: 'active',
        squadCount: 2,
        averageOvr: 85,
        playerId: 'p-1',
        name: 'Ronaldo',
        registeredPosition: 'CF',
        overall: 86,
        isPreAllocated: false,
      },
      {
        clubId: 'club-1',
        seasonId: 'season-1',
        seasonNumber: 1,
        seasonStatus: 'active',
        squadCount: 2,
        averageOvr: 85,
        playerId: 'p-2',
        name: 'Kaka',
        registeredPosition: 'AM',
        overall: 84,
        isPreAllocated: true,
      },
      {
        clubId: 'club-1',
        seasonId: 'season-2',
        seasonNumber: 2,
        seasonStatus: 'draft',
        squadCount: 1,
        averageOvr: 70,
        playerId: 'p-3',
        name: 'Reserva',
        registeredPosition: 'GK',
        overall: 70,
        isPreAllocated: false,
      },
    ]);

    const repo = new PrismaClubPlayerRepository({
      $queryRaw: queryRaw,
    } as unknown as PrismaService);

    const stats = await repo.getRosterStatsByClubIds(
      ['fed-1'],
      ['club-1'],
      ['season-1', 'season-2'],
    );
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(stats.get('club-1')).toEqual({
      clubId: 'club-1',
      squadCount: 2,
      averageOvr: 85,
      highlightPlayers: [
        {
          playerId: 'p-1',
          name: 'Ronaldo',
          position: 'CF',
          overall: 86,
          isPreAllocated: false,
        },
        {
          playerId: 'p-2',
          name: 'Kaka',
          position: 'AM',
          overall: 84,
          isPreAllocated: true,
        },
      ],
    });
  });
});
