import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { ListFederationClubAccountsUseCase } from './list-federation-club-accounts.use-case';

describe('ListFederationClubAccountsUseCase (FIN-LED-05, PLT-TEN-01, A02-01)', () => {
  const findManyByFederation = jest.fn();
  const findManyByFederationClubPairs = jest.fn();

  const useCase = new ListFederationClubAccountsUseCase({
    findManyByFederation,
    findManyByFederationClubPairs,
  } as unknown as ClubFinancialAccountRepository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FIN-LED-05: retorna projeções read-only indexadas por clubId em execute', async () => {
    const account = new ClubFinancialAccount(
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        accountingBalance: 50_000_000n,
        availableBalance: 45_000_000n,
        escrowReserved: 5_000_000n,
        lastSequence: 3,
        currentRoundNumber: 2,
        version: 3,
      },
      'acc-1',
    );
    findManyByFederation.mockResolvedValueOnce([account]);

    const result = await useCase.execute('fed-1');
    expect(findManyByFederation).toHaveBeenCalledWith('fed-1');
    expect(result.get('club-1')).toEqual({
      clubId: 'club-1',
      accountingBalance: 50_000_000n,
      availableBalance: 45_000_000n,
      escrowReserved: 5_000_000n,
      lastSequence: 3,
      currentRoundNumber: 2,
      version: 3,
    });
  });

  it('PLT-TEN-01 / A02-01: executeForClubPairs consulta em lote por (federationId, clubId) e indexa por par', async () => {
    expect((await useCase.executeForClubPairs([])).size).toBe(0);
    expect(findManyByFederationClubPairs).not.toHaveBeenCalled();

    const account = new ClubFinancialAccount(
      {
        federationId: 'fed-2',
        clubId: 'club-9',
        accountingBalance: -1_000_000n,
        availableBalance: -1_000_000n,
        escrowReserved: 0n,
        lastSequence: 7,
        currentRoundNumber: 4,
        version: 7,
      },
      'acc-2',
    );
    findManyByFederationClubPairs.mockResolvedValueOnce([account]);

    const pairs = [{ federationId: 'fed-2', clubId: 'club-9' }];
    const result = await useCase.executeForClubPairs(pairs);
    expect(findManyByFederationClubPairs).toHaveBeenCalledWith(pairs);
    expect(result.get('fed-2:club-9')?.accountingBalance).toBe(-1_000_000n);
  });
});
