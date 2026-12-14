import { ClubPlayer } from 'src/modules/club/domain/entities/club-player.entity';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { SeasonClub } from 'src/modules/club/domain/entities/season-club.entity';
import { ClubPlayerRepository } from 'src/modules/club/domain/repositories/club-player.repository';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { ProvisionSeasonClubsUseCase } from './provision-season-clubs.use-case';

describe('ProvisionSeasonClubsUseCase', () => {
  const createManyClubs = jest.fn();
  const createManySeasonClubs = jest.fn();
  const createManyClubPlayers = jest.fn();
  let seq = 0;

  const randomStub: Random = {
    uuid: () => `club-uuid-${++seq}`,
    next: () => 0,
    nextInt: (min) => min,
    createSeeded: jest.fn(),
  };

  const useCase = new ProvisionSeasonClubsUseCase(
    {
      createMany: createManyClubs,
      createManySeasonClubs,
      findById: jest.fn(),
      updateEconomyState: jest.fn(),
      findManyBySeason: jest.fn(),
      findByIds: jest.fn(),
      findSeasonClubsByClubIds: jest.fn(),
      countBySeasonIds: jest.fn(),
    } as ClubRepository,
    {
      createMany: createManyClubPlayers,
      getRosterStatsByClubIds: jest.fn(),
      listSeasonPayrollPlayers: jest.fn(),
    } as ClubPlayerRepository,
    randomStub,
  );

  const createdAt = new Date('2026-12-13T18:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
    seq = 0;
  });

  it('FED-CLB-01 & SQD-ELE-02: provisiona Club permanente, SeasonClub com divisão/orçamento e vínculos ClubPlayer na ordem correta', async () => {
    const callOrder: string[] = [];
    createManyClubs.mockImplementation(() => {
      callOrder.push('clubs');
      return Promise.resolve();
    });
    createManySeasonClubs.mockImplementation(() => {
      callOrder.push('seasonClubs');
      return Promise.resolve();
    });
    createManyClubPlayers.mockImplementation(() => {
      callOrder.push('clubPlayers');
      return Promise.resolve();
    });

    const result = await useCase.execute({
      federationId: 'fed-1',
      seasonId: 'season-1',
      createdAt,
      clubs: [
        {
          optClubIndex: 12,
          name: 'FC Barcelona',
          abbreviation: 'BAR',
          primaryColor: '#004d98',
          secondaryColor: '#a50044',
          divisionCompetitionId: 'comp-serie-a',
          initialBudget: 120_000_000n,
          isEconomyFrozen: true,
        },
        {
          optClubIndex: 20,
          name: 'Real Madrid',
          abbreviation: 'RMA',
          divisionCompetitionId: 'comp-serie-a',
          initialBudget: 100_000_000n,
          isEconomyFrozen: false,
        },
      ],
      clubPlayers: [
        {
          optClubIndex: 12,
          playerId: 'player-1',
          optSlotIndex: 0,
          shirtNumber: 10,
          isPreAllocated: true,
        },
        {
          // Clube não incluído na lista selecionada deve ser ignorado com segurança
          optClubIndex: 99,
          playerId: 'player-orphan',
          optSlotIndex: 1,
          shirtNumber: 9,
          isPreAllocated: false,
        },
      ],
    });

    expect(callOrder).toEqual(['clubs', 'seasonClubs', 'clubPlayers']);
    expect(result.clubsCount).toBe(2);
    expect(result.clubIdByOptIndex.get(12)).toBe('club-uuid-1');
    expect(result.clubIdByOptIndex.get(20)).toBe('club-uuid-3');

    const persistedClubs = (createManyClubs.mock.calls[0] as [Club[]])[0];
    const persistedSeasonClubs = (
      createManySeasonClubs.mock.calls[0] as [SeasonClub[]]
    )[0];
    const persistedClubPlayers = (
      createManyClubPlayers.mock.calls[0] as [ClubPlayer[]]
    )[0];

    expect(persistedClubs).toHaveLength(2);
    expect(persistedClubs[0].optClubIndex).toBe(12);
    expect(persistedSeasonClubs).toHaveLength(2);
    expect(persistedSeasonClubs[0].clubId).toBe(persistedClubs[0].id);
    expect(persistedSeasonClubs[0].seasonId).toBe('season-1');
    expect(persistedSeasonClubs[0].divisionCompetitionId).toBe('comp-serie-a');
    expect(persistedSeasonClubs[0].initialBudget).toBe(120_000_000n);

    expect(persistedClubPlayers).toHaveLength(1);
    expect(persistedClubPlayers[0].clubId).toBe(persistedClubs[0].id);
    expect(persistedClubPlayers[0].shirtNumber).toBe(10);
    expect(persistedClubPlayers[0].isPreAllocated).toBe(true);
  });

  it('rejeita orçamento negativo ou camisa fora de 1..99 antes de persistir qualquer registro', async () => {
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        createdAt,
        clubs: [
          {
            optClubIndex: 0,
            name: 'Arsenal',
            abbreviation: 'ASN',
            divisionCompetitionId: null,
            initialBudget: -1n,
            isEconomyFrozen: true,
          },
        ],
        clubPlayers: [],
      }),
    ).rejects.toBeInstanceOf(DomainError);

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        seasonId: 'season-1',
        createdAt,
        clubs: [
          {
            optClubIndex: 0,
            name: 'Arsenal',
            abbreviation: 'ASN',
            divisionCompetitionId: null,
            initialBudget: 50_000_000n,
            isEconomyFrozen: true,
          },
        ],
        clubPlayers: [
          {
            optClubIndex: 0,
            playerId: 'p-1',
            optSlotIndex: 0,
            shirtNumber: 100, // fora de 1..99
            isPreAllocated: false,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(DomainError);

    expect(createManyClubs).not.toHaveBeenCalled();
    expect(createManySeasonClubs).not.toHaveBeenCalled();
    expect(createManyClubPlayers).not.toHaveBeenCalled();
  });
});
