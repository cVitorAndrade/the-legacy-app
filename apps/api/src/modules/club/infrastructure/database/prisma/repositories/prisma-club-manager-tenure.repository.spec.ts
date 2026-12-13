import { ClubManagerTenure as PrismaClubManagerTenure } from '@repo/database';
import { ClubManagerTenureConflictError } from 'src/modules/club/application/errors/club-manager-tenure-conflict.error';
import { ClubManagerTenure } from 'src/modules/club/domain/entities/club-manager-tenure.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaClubManagerTenureMapper } from '../mappers/prisma-club-manager-tenure.mapper';
import { PrismaClubManagerTenureRepository } from './prisma-club-manager-tenure.repository';

describe('PrismaClubManagerTenureRepository & Mapper', () => {
  const createMock = jest.fn();
  const updateManyMock = jest.fn();
  const findFirstMock = jest.fn();
  const findManyMock = jest.fn();

  const prismaService = {
    clubManagerTenure: {
      create: createMock,
      updateMany: updateManyMock,
      findFirst: findFirstMock,
      findMany: findManyMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaClubManagerTenureRepository(prismaService);
  const startedAt = new Date('2026-12-01T10:00:00.000Z');
  const endedAt = new Date('2026-12-13T18:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FED-MEM-11: faz round-trip no mapper e aplica filtros multi-tenant (federationId) e endedAt=null em todas as operações', async () => {
    const tenure = new ClubManagerTenure(
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        memberId: 'mem-1',
        startedSeasonId: 'season-1',
        bindingOrigin: 'self_pick',
        startedAt,
      },
      'tenure-1',
    );

    const persisted = PrismaClubManagerTenureMapper.toPersistence(tenure);
    expect(persisted).toEqual({
      id: 'tenure-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      memberId: 'mem-1',
      startedSeasonId: 'season-1',
      endedSeasonId: null,
      bindingOrigin: 'self_pick',
      startedAt,
      endedAt: null,
      endReason: null,
    });

    await repository.create(tenure);
    expect(createMock).toHaveBeenCalledWith({ data: persisted });

    updateManyMock.mockResolvedValueOnce({ count: 1 });
    const closedByClub = await repository.closeActiveByClub({
      federationId: 'fed-1',
      clubId: 'club-1',
      endedAt,
      endedSeasonId: 'season-1',
      endReason: 'club_change_approved',
    });
    expect(closedByClub).toBe(1);
    expect(updateManyMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', clubId: 'club-1', endedAt: null },
      data: {
        endedAt,
        endedSeasonId: 'season-1',
        endReason: 'club_change_approved',
      },
    });

    updateManyMock.mockResolvedValueOnce({ count: 1 });
    const closedByMember = await repository.closeActiveByMember({
      federationId: 'fed-1',
      memberId: 'mem-1',
      endedAt,
      endedSeasonId: null,
      endReason: 'club_release_approved',
    });
    expect(closedByMember).toBe(1);
    expect(updateManyMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', memberId: 'mem-1', endedAt: null },
      data: {
        endedAt,
        endedSeasonId: null,
        endReason: 'club_release_approved',
      },
    });

    const rawRow: PrismaClubManagerTenure = {
      id: 'tenure-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      memberId: 'mem-1',
      startedSeasonId: 'season-1',
      endedSeasonId: null,
      bindingOrigin: 'self_pick',
      startedAt,
      endedAt: null,
      endReason: null,
    };

    findFirstMock.mockResolvedValueOnce(rawRow);
    const activeByClub = await repository.findActiveByClub('fed-1', 'club-1');
    expect(activeByClub?.id).toBe('tenure-1');
    expect(findFirstMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', clubId: 'club-1', endedAt: null },
    });

    findFirstMock.mockResolvedValueOnce(null);
    expect(await repository.findActiveByMember('fed-1', 'mem-2')).toBeNull();
    expect(findFirstMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', memberId: 'mem-2', endedAt: null },
    });

    findManyMock.mockResolvedValueOnce([rawRow]);
    const clubHistory = await repository.findHistoryByClub('fed-1', 'club-1');
    expect(clubHistory).toHaveLength(1);
    expect(findManyMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', clubId: 'club-1' },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
    });

    findManyMock.mockResolvedValueOnce([rawRow]);
    const memberHistory = await repository.findHistoryByMember(
      'fed-1',
      'mem-1',
    );
    expect(memberHistory).toHaveLength(1);
    expect(findManyMock).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', memberId: 'mem-1' },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
    });

    // Traduz P2002 (índice único parcial de mandato ativo) para ClubManagerTenureConflictError
    createMock.mockRejectedValueOnce({ code: 'P2002' });
    await expect(repository.create(tenure)).rejects.toBeInstanceOf(
      ClubManagerTenureConflictError,
    );

    const otherError = new Error('DB offline');
    createMock.mockRejectedValueOnce(otherError);
    await expect(repository.create(tenure)).rejects.toBe(otherError);
  });
});
