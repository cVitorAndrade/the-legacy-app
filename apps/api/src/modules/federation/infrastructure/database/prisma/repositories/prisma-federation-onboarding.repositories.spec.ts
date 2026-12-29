import {
  ClubChangeRequestConflictError,
  ClubDrawError,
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

  it('FED-MEM-12: PrismaFederationJoinRequestRepository traduz P2002 e filtra por federationId', async () => {
    const create = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const findFirst = jest.fn().mockResolvedValueOnce(null);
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
  });

  it('FED-MEM-04: PrismaClubPreferenceRequestRepository traduz P2002 e cancela pendentes por membro', async () => {
    const create = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const updateMany = jest.fn().mockResolvedValueOnce({ count: 1 });
    const prisma = {
      clubPreferenceRequest: { create, updateMany },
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
  });

  it('FED-MEM-10: PrismaClubChangeRequestRepository traduz P2002 e filtra por federationId', async () => {
    const create = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const findFirst = jest.fn().mockResolvedValueOnce(null);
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
  });

  it('FED-MEM-05: PrismaClubDrawSessionRepository traduz P2002 em sessão, exige status=lobby no updateSession, suporta lockSessionForUpdate e torna addCheckin idempotente', async () => {
    const sessionCreate = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const sessionUpdateMany = jest.fn().mockResolvedValueOnce({ count: 0 });
    const sessionFindFirst = jest.fn().mockResolvedValueOnce(null);
    const queryRaw = jest.fn().mockResolvedValueOnce([]);
    const checkinCreate = jest.fn().mockRejectedValueOnce({ code: 'P2002' });
    const checkinDeleteMany = jest.fn().mockResolvedValueOnce({ count: 1 });
    const prisma = {
      $queryRaw: queryRaw,
      clubDrawSession: {
        create: sessionCreate,
        updateMany: sessionUpdateMany,
        findFirst: sessionFindFirst,
      },
      clubDrawCheckin: {
        create: checkinCreate,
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

    await expect(repo.createSession(sampleSession)).rejects.toBeInstanceOf(
      ClubDrawError,
    );

    expect(await repo.updateSession(sampleSession)).toBe(false);
    expect(sessionUpdateMany).toHaveBeenCalledWith({
      where: {
        id: sampleSession.id,
        federationId: 'fed-1',
        status: 'lobby',
      },
      data: {
        drawMode: 'division_pots',
        seed: 'SEED-1',
        serverNonce: null,
        fingerprint: null,
        respectDivisions: true,
        status: 'lobby',
        pairsJson: [],
        unassignedClubIdsJson: [],
        unassignedMemberIdsJson: [],
        executedByUserId: null,
        executedAt: null,
        updatedAt: now,
      },
    });

    expect(await repo.findLatestBySeason('fed-1', 's-1')).toBeNull();
    expect(sessionFindFirst).toHaveBeenCalledWith({
      where: { federationId: 'fed-1', seasonId: 's-1' },
      orderBy: [{ roundNumber: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    });

    sessionFindFirst.mockResolvedValueOnce(null);
    expect(
      await repo.lockSessionForUpdate('fed-1', sampleSession.id),
    ).toBeNull();
    expect(queryRaw).toHaveBeenCalledTimes(1);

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

    expect(await repo.removeCheckin('fed-1', 'ds-1', 'm-1')).toBe(true);
  });
});
