import { ClubNotFoundError } from 'src/modules/club/application/errors/club-not-found.error';
import { ClubVersionConflictError } from 'src/modules/club/application/errors/club-version-conflict.error';
import { Club } from 'src/modules/club/domain/entities/club.entity';
import { ClubRepository } from 'src/modules/club/domain/repositories/club.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { UpdateClubEconomyUseCase } from './update-club-economy.use-case';

describe('UpdateClubEconomyUseCase', () => {
  const now = new Date('2026-12-14T00:00:00.000Z');
  const findById = jest.fn();
  const updateEconomyState = jest.fn();

  const clubRepository = {
    createMany: jest.fn(),
    createManySeasonClubs: jest.fn(),
    findById,
    updateEconomyState,
    findManyBySeason: jest.fn(),
    findByIds: jest.fn(),
    findSeasonClubsByClubIds: jest.fn(),
    countBySeasonIds: jest.fn(),
  } as ClubRepository;

  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const useCase = new UpdateClubEconomyUseCase(clubRepository, clock);

  const baseClub = new Club(
    {
      federationId: 'fed-1',
      name: 'Arsenal',
      abbreviation: 'ASN',
      isEconomyFrozen: true,
      version: 2,
    },
    'club-1',
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FED-MEM-07: descongela economia do clube e incrementa version atomicamente', async () => {
    const updatedClub = new Club(
      {
        federationId: 'fed-1',
        name: 'Arsenal',
        abbreviation: 'ASN',
        isEconomyFrozen: false,
        version: 3,
      },
      'club-1',
    );
    findById.mockResolvedValueOnce(baseClub);
    updateEconomyState.mockResolvedValueOnce(updatedClub);

    const result = await useCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      isEconomyFrozen: false,
      expectedVersion: 2,
    });

    expect(updateEconomyState).toHaveBeenCalledWith({
      federationId: 'fed-1',
      clubId: 'club-1',
      isEconomyFrozen: false,
      expectedVersion: 2,
      updatedAt: now,
    });
    expect(result.isEconomyFrozen).toBe(false);
    expect(result.version).toBe(3);
  });

  it('lança CLUB_NOT_FOUND quando o clube não existe na federação', async () => {
    findById.mockResolvedValueOnce(null);

    await expect(
      useCase.execute({
        federationId: 'fed-other',
        clubId: 'club-1',
        isEconomyFrozen: false,
      }),
    ).rejects.toMatchObject({
      code: 'CLUB_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
    expect(findById).toHaveBeenCalledWith('fed-other', 'club-1');
    expect(updateEconomyState).not.toHaveBeenCalled();
  });

  it('FED-MEM-03: rejeita com VERSION_CONFLICT quando expectedVersion diverge do estado atual', async () => {
    findById.mockResolvedValueOnce(baseClub);

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        isEconomyFrozen: false,
        expectedVersion: 1,
      }),
    ).rejects.toBeInstanceOf(ClubVersionConflictError);
    expect(updateEconomyState).not.toHaveBeenCalled();
  });

  it('FED-MEM-03: rejeita com VERSION_CONFLICT quando corrida concorrente retorna null no update condicional', async () => {
    findById.mockResolvedValueOnce(baseClub);
    updateEconomyState.mockResolvedValueOnce(null);

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        clubId: 'club-1',
        isEconomyFrozen: false,
        expectedVersion: 2,
      }),
    ).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
      kind: 'CONFLICT',
    });
  });

  it('lança ClubNotFoundError tipado', () => {
    const err = new ClubNotFoundError();
    expect(err.code).toBe('CLUB_NOT_FOUND');
    expect(err.kind).toBe('NOT_FOUND');
  });
});
