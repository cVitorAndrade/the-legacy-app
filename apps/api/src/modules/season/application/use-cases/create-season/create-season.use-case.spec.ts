import { SeasonConflictError } from 'src/modules/season/application/errors/season-conflict.error';
import { Season } from 'src/modules/season/domain/entities/season.entity';
import { SeasonRepository } from 'src/modules/season/domain/repositories/season.repository';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { CreateSeasonUseCase } from './create-season.use-case';

describe('CreateSeasonUseCase', () => {
  const createMock = jest.fn();

  const useCase = new CreateSeasonUseCase({
    create: createMock,
    findManyByFederation: jest.fn(),
    findLatestByFederation: jest.fn(),
    findLatestByFederationIds: jest.fn(),
  } as SeasonRepository);

  const createdAt = new Date('2026-12-13T18:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('CMP-TEM-01 & FED-OPT-01 & FIN-MOE-01: cria Season derivando status a partir do launchMode sem duplicar OPT/moeda da Federation', async () => {
    const dto = await useCase.execute({
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      launchMode: 'active_season',
      rulesVersion: 1,
      setupConfig: { selectedClubIds: ['0', '1'] },
      financesConfig: { budgetMode: 'single_value' },
      operationsConfig: { windowRegime: 'always_open' },
      draftConfig: { seed: 'SEED-1' },
      manifestSnapshot: { schemaVersion: '1.0.0' },
      manifestFingerprint: 'HASH-1',
      createdAt,
    });

    expect(createMock).toHaveBeenCalledTimes(1);
    const persisted = (createMock.mock.calls[0] as [Season])[0];
    expect(persisted).toBeInstanceOf(Season);
    expect(persisted.id).toBe('season-1');
    expect(persisted.status).toBe('active');
    expect(dto).toMatchObject({
      id: 'season-1',
      federationId: 'fed-1',
      number: 1,
      name: 'Temporada 01',
      status: 'active',
      launchMode: 'active_season',
      rulesVersion: 1,
    });
    expect('patchUsed' in dto).toBe(false);
    expect('currencySymbol' in dto).toBe(false);
  });

  it('rejeita número de temporada inválido com DomainError e propaga SeasonConflictError do repositório', async () => {
    await expect(
      useCase.execute({
        id: 'season-bad',
        federationId: 'fed-1',
        number: 0,
        name: 'Temporada 00',
        launchMode: 'open_registrations',
        rulesVersion: 1,
        setupConfig: {},
        financesConfig: {},
        operationsConfig: {},
        draftConfig: {},
        manifestSnapshot: null,
        manifestFingerprint: null,
        createdAt,
      }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(createMock).not.toHaveBeenCalled();

    createMock.mockRejectedValueOnce(new SeasonConflictError());
    await expect(
      useCase.execute({
        id: 'season-dup',
        federationId: 'fed-1',
        number: 1,
        name: 'Temporada 01',
        launchMode: 'active_season',
        rulesVersion: 1,
        setupConfig: {},
        financesConfig: {},
        operationsConfig: {},
        draftConfig: {},
        manifestSnapshot: null,
        manifestFingerprint: null,
        createdAt,
      }),
    ).rejects.toBeInstanceOf(SeasonConflictError);
  });
});
