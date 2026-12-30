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

  it('SQD-OVR-01 (A16-06): getRosterStatsByClubIds não mistura jogadores de temporadas diferentes quando seasonIds é omitido', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        clubId: 'club-1',
        seasonId: 'season-1',
        season: { id: 'season-1', number: 1, status: 'active' },
        player: { overall: 84 },
      },
      {
        clubId: 'club-1',
        seasonId: 'season-1',
        season: { id: 'season-1', number: 1, status: 'active' },
        player: { overall: 86 },
      },
      {
        clubId: 'club-1',
        seasonId: 'season-2',
        season: { id: 'season-2', number: 2, status: 'draft' },
        player: { overall: 70 },
      },
    ]);

    const repo = new PrismaClubPlayerRepository({
      clubPlayer: { findMany },
    } as unknown as PrismaService);

    const stats = await repo.getRosterStatsByClubIds(
      ['fed-1'],
      ['club-1'],
      ['season-1', 'season-2'],
    );
    expect(stats.get('club-1')).toMatchObject({
      clubId: 'club-1',
      squadCount: 2,
      averageOvr: 85,
    });
  });
});
