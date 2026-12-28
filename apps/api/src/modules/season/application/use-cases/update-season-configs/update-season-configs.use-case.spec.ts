import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { UpdateSeasonConfigsUseCase } from './update-season-configs.use-case';

describe('UpdateSeasonConfigsUseCase (A11-05)', () => {
  it('A11-05 / PLT-TEN-01: delega atualização atômica dos JSONBs canônicos com filtro federationId', async () => {
    const updateConfigs = jest.fn().mockResolvedValueOnce(undefined);
    const useCase = new UpdateSeasonConfigsUseCase({
      create: jest.fn(),
      updateConfigs,
      findLatestByFederation: jest.fn(),
      findManyByFederation: jest.fn(),
      findLatestByFederationIds: jest.fn(),
    } as SeasonRepository);

    const updatedAt = new Date('2026-12-27T12:00:00.000Z');
    const payload = {
      id: 'season-1',
      federationId: 'fed-1',
      setupConfig: { selectedClubIds: ['club-uuid-1'] },
      financesConfig: { divisionBudgets: { 'comp-uuid-1': 50_000_000 } },
      operationsConfig: { transferWindows: [] },
      draftConfig: { manualClubOrder: ['club-uuid-1'] },
      manifestSnapshot: { manifestVersion: 2 },
      manifestFingerprint: 'a'.repeat(64),
      updatedAt,
    };

    await useCase.execute(payload);
    expect(updateConfigs).toHaveBeenCalledWith(payload);
  });
});
