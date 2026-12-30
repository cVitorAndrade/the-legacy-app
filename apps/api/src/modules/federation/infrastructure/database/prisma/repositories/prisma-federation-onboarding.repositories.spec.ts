import {
  ClubChangeRequestConflictError,
  JoinRequestConflictError,
  PreferenceRequestConflictError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ClubChangeRequest } from 'src/modules/federation/domain/entities/club-change-request.entity';
import { ClubDrawCheckin } from 'src/modules/federation/domain/entities/club-draw-checkin.entity';
import { ClubDrawSession } from 'src/modules/federation/domain/entities/club-draw-session.entity';
import { ClubPreferenceRequest } from 'src/modules/federation/domain/entities/club-preference-request.entity';
import { FederationJoinRequest } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaClubChangeRequestRepository } from './prisma-club-change-request.repository';
import { PrismaClubDrawSessionRepository } from './prisma-club-draw-session.repository';
import { PrismaClubPreferenceRequestRepository } from './prisma-club-preference-request.repository';
import { PrismaFederationJoinRequestRepository } from './prisma-federation-join-request.repository';

describe('Prisma Onboarding Repositories', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');

  it('FED-MEM-12 / A12-14: PrismaFederationJoinRequestRepository traduz P2002, filtra por federationId e carrega usuário em findByIdWithUser', async () => {
    const create = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'req-1',
        federationId: 'fed-1',
        userId: 'u-1',
        message: 'Olá',
        status: 'pending',
        reviewedByUserId: null,
        reviewedAt: null,
        createdAt: now,
        updatedAt: now,
        user: { name: 'Ana', username: 'ana' },
        reviewedBy: null,
      });
    const prisma = {
      federationJoinRequest: { create, findFirst },
    } as unknown as PrismaService;
    const repo = new PrismaFederationJoinRequestRepository(prisma);

    await expect(
      repo.create(
        new FederationJoinRequest({
          federationId: 'fed-1',
          userId: 'u-1',
          createdAt: now,
        }),
      ),
    ).rejects.toBeInstanceOf(JoinRequestConflictError);

    expect(await repo.findById('fed-1', 'req-1')).toBeNull();
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'req-1', federationId: 'fed-1' },
    });

    const withUser = await repo.findByIdWithUser('fed-1', 'req-1');
    expect(withUser?.userName).toBe('Ana');
    expect(withUser?.username).toBe('ana');
  });

  it('FED-MEM-04 / A12-14: PrismaClubPreferenceRequestRepository traduz P2002, cancela pendentes e suporta findByIdWithUser', async () => {
    const create = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const updateMany = jest.fn().mockResolvedValueOnce({ count: 1 });
    const findFirst = jest.fn().mockResolvedValueOnce({
      id: 'pref-1',
      federationId: 'fed-1',
      seasonId: 's-1',
      memberId: 'm-1',
      preferredClubIds: ['c-1'],
      anyAvailableClub: false,
      note: null,
      status: 'pending',
      assignedClubId: null,
      resolvedByUserId: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
      member: { user: { name: 'Beto', username: 'beto' } },
      resolvedBy: null,
    });
    const prisma = {
      clubPreferenceRequest: { create, updateMany, findFirst },
    } as unknown as PrismaService;
    const repo = new PrismaClubPreferenceRequestRepository(prisma);

    await expect(
      repo.create(
        new ClubPreferenceRequest({
          federationId: 'fed-1',
          seasonId: 's-1',
          memberId: 'm-1',
          preferredClubIds: ['c-1'],
          anyAvailableClub: false,
          createdAt: now,
        }),
      ),
    ).rejects.toBeInstanceOf(PreferenceRequestConflictError);

    expect(await repo.cancelPendingByMember('fed-1', 's-1', 'm-1', now)).toBe(
      1,
    );
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          federationId: 'fed-1',
          seasonId: 's-1',
          memberId: 'm-1',
          status: 'pending',
        },
      }),
    );

    const withUser = await repo.findByIdWithUser('fed-1', 'pref-1');
    expect(withUser?.memberName).toBe('Beto');
    expect(withUser?.memberUsername).toBe('beto');
  });

  it('FED-MEM-10 / A12-14: PrismaClubChangeRequestRepository traduz P2002, filtra por federationId e suporta findByIdWithUser', async () => {
    const create = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'cr-1',
        federationId: 'fed-1',
        seasonId: 's-1',
        memberId: 'm-1',
        currentClubId: 'c-1',
        requestedClubId: null,
        reason: null,
        status: 'pending',
        reviewedByUserId: null,
        reviewedAt: null,
        createdAt: now,
        updatedAt: now,
        member: { user: { name: 'Carlos', username: 'carlos' } },
        reviewedBy: null,
      });
    const prisma = {
      clubChangeRequest: { create, findFirst },
    } as unknown as PrismaService;
    const repo = new PrismaClubChangeRequestRepository(prisma);

    await expect(
      repo.create(
        new ClubChangeRequest({
          federationId: 'fed-1',
          seasonId: 's-1',
          memberId: 'm-1',
          currentClubId: 'c-1',
          requestedClubId: null,
          createdAt: now,
        }),
      ),
    ).rejects.toBeInstanceOf(ClubChangeRequestConflictError);

    expect(await repo.findById('fed-1', 'cr-1')).toBeNull();
    const withUser = await repo.findByIdWithUser('fed-1', 'cr-1');
    expect(withUser?.memberName).toBe('Carlos');
  });

  it('A02-07 / PLT-TEN-01: repositórios agregam pedidos pendentes por usuário e contagens administrativas escopadas por federação/temporada', async () => {
    const joinFindMany = jest.fn().mockResolvedValueOnce([]);
    const joinGroupBy = jest
      .fn()
      .mockResolvedValueOnce([{ federationId: 'fed-1', _count: { _all: 3 } }]);
    const joinRepo = new PrismaFederationJoinRequestRepository({
      federationJoinRequest: { findMany: joinFindMany, groupBy: joinGroupBy },
    } as unknown as PrismaService);

    expect(await joinRepo.findPendingByUserAcrossFederations('u-1')).toEqual(
      [],
    );
    expect(joinFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u-1', status: 'pending' },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect((await joinRepo.countPendingByFederationIds([])).size).toBe(0);
    const joinCounts = await joinRepo.countPendingByFederationIds(['fed-1']);
    expect(joinCounts.get('fed-1')).toBe(3);

    const prefFindMany = jest.fn().mockResolvedValueOnce([
      {
        memberId: 'm-1',
        preferredClubIds: ['c-1', 'c-2'],
        anyAvailableClub: false,
      },
    ]);
    const prefGroupBy = jest
      .fn()
      .mockResolvedValueOnce([{ federationId: 'fed-1', _count: { _all: 2 } }]);
    const prefRepo = new PrismaClubPreferenceRequestRepository({
      clubPreferenceRequest: { findMany: prefFindMany, groupBy: prefGroupBy },
    } as unknown as PrismaService);

    const pendingPrefs = await prefRepo.findPendingByMemberSeasonPairs([
      { federationId: 'fed-1', seasonId: 's-1', memberId: 'm-1' },
    ]);
    expect(pendingPrefs.get('m-1')).toEqual({
      preferredClubIds: ['c-1', 'c-2'],
      anyAvailableClub: false,
    });
    const prefCounts = await prefRepo.countPendingByFederationSeasons([
      { federationId: 'fed-1', seasonId: 's-1' },
    ]);
    expect(prefCounts.get('fed-1')).toBe(2);

    const changeGroupBy = jest
      .fn()
      .mockResolvedValueOnce([{ federationId: 'fed-1', _count: { _all: 1 } }]);
    const changeRepo = new PrismaClubChangeRequestRepository({
      clubChangeRequest: { groupBy: changeGroupBy },
    } as unknown as PrismaService);
    const changeCounts = await changeRepo.countPendingByFederationSeasons([
      { federationId: 'fed-1', seasonId: 's-1' },
    ]);
    expect(changeCounts.get('fed-1')).toBe(1);
  });

  it('FED-MEM-05 (A13-05): PrismaClubDrawSessionRepository traduz P2002 para CLUB_DRAW_SESSION_CONFLICT, suporta lockSeasonForDrawSession, listBySeason, upsertCheckin, updateCheckinPotDivision e removeCheckinInOpenLobby', async () => {
    const sessionCreate = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const sessionUpdateMany = jest.fn().mockResolvedValueOnce({ count: 0 });
    const sessionFindFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'ds-lobby',
        federationId: 'fed-1',
        seasonId: 's-1',
        roundNumber: 1,
        drawMode: 'division_pots',
        seed: 'CLUBS-2026-01',
        serverNonce: null,
        fingerprint: null,
        respectDivisions: true,
        status: 'lobby',
        pairsJson: [],
        unassignedClubIdsJson: [],
        unassignedMemberIdsJson: [],
        executedByUserId: null,
        executedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    const sessionFindMany = jest.fn().mockResolvedValueOnce([]);
    const queryRaw = jest.fn().mockResolvedValue([]);
    const checkinFindFirst = jest.fn().mockResolvedValueOnce({ id: 'ck-1' });
    const checkinCreate = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const checkinUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const checkinDeleteMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      $queryRaw: queryRaw,
      clubDrawSession: {
        create: sessionCreate,
        updateMany: sessionUpdateMany,
        findFirst: sessionFindFirst,
        findMany: sessionFindMany,
      },
      clubDrawCheckin: {
        findFirst: checkinFindFirst,
        create: checkinCreate,
        updateMany: checkinUpdateMany,
        deleteMany: checkinDeleteMany,
      },
    } as unknown as PrismaService;
    const repo = new PrismaClubDrawSessionRepository(prisma);

    const sampleSession = new ClubDrawSession({
      federationId: 'fed-1',
      seasonId: 's-1',
      roundNumber: 2,
      drawMode: 'division_pots',
      seed: 'SEED-1',
      createdAt: now,
    });

    await repo.lockSeasonForDrawSession('fed-1', 's-1');
    expect(queryRaw).toHaveBeenCalledTimes(1);

    // Regra: A13-05 — colisão P2002 nunca emite CLUB_DRAW_ALREADY_LOCKED
    await expect(repo.createSession(sampleSession)).rejects.toMatchObject({
      code: 'CLUB_DRAW_SESSION_CONFLICT',
      kind: 'CONFLICT',
    });

    expect(await repo.updateSession(sampleSession)).toBe(false);
    expect(await repo.findLatestBySeason('fed-1', 's-1')).toBeNull();
    expect(await repo.listBySeason('fed-1', 's-1')).toEqual([]);
    expect(
      await repo.lockSessionForUpdate('fed-1', sampleSession.id),
    ).toBeNull();

    await expect(
      repo.addCheckin(
        new ClubDrawCheckin({
          federationId: 'fed-1',
          sessionId: 'ds-1',
          memberId: 'm-1',
          checkedInAt: now,
        }),
      ),
    ).resolves.toBeUndefined();

    await repo.upsertCheckin(
      new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: 'ds-1',
        memberId: 'm-1',
        potDivisionId: 'div-1',
        checkedInAt: now,
      }),
    );
    expect(checkinUpdateMany).toHaveBeenCalledWith({
      where: { id: 'ck-1', federationId: 'fed-1', sessionId: 'ds-1' },
      data: { potDivisionId: 'div-1' },
    });

    expect(
      await repo.updateCheckinPotDivision('fed-1', 'ds-1', 'm-1', 'div-2'),
    ).toBe(true);
    expect(await repo.removeCheckinInOpenLobby('fed-1', 's-1', 'm-1')).toBe(
      true,
    );
  });
});
