import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { ProvisionSeasonCompetitionsUseCase } from './provision-season-competitions.use-case';

describe('ProvisionSeasonCompetitionsUseCase', () => {
  let seq = 0;
  const createSeries = jest.fn();
  const createComps = jest.fn();
  const createStages = jest.fn();
  const createRules = jest.fn();
  const random: Random = {
    uuid: () => `id-${++seq}`,
    next: () => 0,
    nextInt: (min: number) => min,
    createSeeded: jest.fn(),
  };

  const useCase = new ProvisionSeasonCompetitionsUseCase(
    {
      createManySeries: createSeries,
      findSeriesByFederation: jest.fn(),
      createManyCompetitions: createComps,
      createManyStages: createStages,
      createManyQualificationRules: createRules,
      findManyBySeason: jest.fn(),
      findManyBySeasonIds: jest.fn(),
    } as CompetitionRepository,
    random,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    seq = 0;
  });

  it('CMP-ZON-01/CMP-QLF-01: rejeita promotionDestinationId ou sourceCompetitionId inexistente com DomainError', async () => {
    const now = new Date('2026-12-07T00:00:00.000Z');

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          {
            id: 'league-1',
            name: 'Série A',
            acronym: 'SRA',
            divisionLevel: 1,
            clubsCount: 8,
            color: '#9cff93',
            leagueFormat: 'points',
            format: 'round_trip',
            promotionDestinationId: 'non-existent-league',
          },
        ],
        cups: [],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          {
            id: 'league-1',
            name: 'Série A',
            acronym: 'SRA',
            divisionLevel: 1,
            clubsCount: 8,
            color: '#9cff93',
            leagueFormat: 'points',
            format: 'round_trip',
          },
        ],
        cups: [
          {
            id: 'cup-1',
            name: 'Copa',
            acronym: 'CPA',
            category: 'main',
            color: '#00e3fd',
            totalSlots: 8,
            cupFormat: 'knockout',
            qualificationRules: [
              {
                sourceType: 'league_positions',
                sourceCompetitionId: 'unknown-comp',
                positionFrom: 1,
                slotsCount: 4,
                entryStage: 'initial',
              },
            ],
          },
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    expect(createComps).not.toHaveBeenCalled();
  });

  it('CMP-QLF-01/CMP-QLF-02: rejeita auto-referência e sourceCompetitionId ausente em regra de origem obrigatória', async () => {
    const now = new Date('2026-12-07T00:00:00.000Z');

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          {
            id: 'league-1',
            name: 'Série A',
            acronym: 'SRA',
            divisionLevel: 1,
            clubsCount: 8,
            color: '#9cff93',
            leagueFormat: 'points',
            format: 'round_trip',
          },
        ],
        cups: [
          {
            id: 'cup-self',
            name: 'Copa Auto',
            acronym: 'CPA',
            category: 'main',
            color: '#00e3fd',
            totalSlots: 8,
            cupFormat: 'knockout',
            qualificationRules: [
              {
                sourceType: 'cup_champion',
                sourceCompetitionId: 'cup-self',
                positionFrom: 1,
                slotsCount: 1,
                entryStage: 'initial',
              },
            ],
          },
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        leagues: [
          {
            id: 'league-1',
            name: 'Série A',
            acronym: 'SRA',
            divisionLevel: 1,
            clubsCount: 8,
            color: '#9cff93',
            leagueFormat: 'points',
            format: 'round_trip',
          },
        ],
        cups: [
          {
            id: 'cup-missing-source',
            name: 'Copa Sem Origem',
            acronym: 'CSO',
            category: 'main',
            color: '#00e3fd',
            totalSlots: 8,
            cupFormat: 'knockout',
            qualificationRules: [
              {
                sourceType: 'league_positions',
                sourceCompetitionId: null,
                positionFrom: 1,
                slotsCount: 4,
                entryStage: 'initial',
              },
            ],
          },
        ],
        createdAt: now,
      }),
    ).rejects.toBeInstanceOf(DomainError);

    expect(createRules).not.toHaveBeenCalled();
  });

  it('CMP-QLF-01/CMP-QLF-03: resolve sourceCompetitionId como null para all_federation/manual_invite e persiste priority em ordem', async () => {
    const now = new Date('2026-12-07T00:00:00.000Z');

    await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      leagues: [
        {
          id: 'league-1',
          name: 'Série A',
          acronym: 'SRA',
          divisionLevel: 1,
          clubsCount: 8,
          color: '#9cff93',
          leagueFormat: 'points',
          format: 'round_trip',
        },
      ],
      cups: [
        {
          id: 'cup-open',
          name: 'Copa Geral',
          acronym: 'CPG',
          category: 'main',
          color: '#00e3fd',
          totalSlots: 8,
          cupFormat: 'knockout',
          qualificationRules: [
            {
              sourceType: 'all_federation',
              sourceCompetitionId: 'all',
              positionFrom: 1,
              slotsCount: 6,
              entryStage: 'initial',
            },
            {
              sourceType: 'manual_invite',
              sourceCompetitionId: 'manual',
              positionFrom: 1,
              slotsCount: 2,
              entryStage: 'initial',
            },
          ],
        },
      ],
      createdAt: now,
    });

    expect(createSeries).toHaveBeenCalledTimes(1);
    const persistedRules = (
      createRules.mock.calls[0] as [
        Array<{
          sourceType: string;
          sourceCompetitionId: string | null;
          sourceSeriesId: string | null;
          priority: number;
        }>,
      ]
    )[0];
    expect(persistedRules).toHaveLength(2);
    expect(persistedRules[0].sourceType).toBe('all_federation');
    expect(persistedRules[0].sourceCompetitionId).toBeNull();
    expect(persistedRules[0].sourceSeriesId).toBeNull();
    expect(persistedRules[0].priority).toBe(0);
    expect(persistedRules[1].sourceType).toBe('manual_invite');
    expect(persistedRules[1].sourceCompetitionId).toBeNull();
    expect(persistedRules[1].sourceSeriesId).toBeNull();
    expect(persistedRules[1].priority).toBe(1);
  });
});
