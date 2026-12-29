import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import { InviteAlreadyRedeemedError } from 'src/modules/federation/application/errors/federation-invite.errors';
import { FederationInviteRedemption } from 'src/modules/federation/domain/entities/federation-invite-redemption.entity';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationInviteRepository } from './prisma-federation-invite.repository';

describe('PrismaFederationInviteRepository', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  const create = jest.fn();
  const findFirst = jest.fn();
  const findUnique = jest.fn();
  const findMany = jest.fn();
  const updateMany = jest.fn();
  const redemptionCreate = jest.fn();
  const redemptionFindUnique = jest.fn();

  const prisma = {
    federationInvite: {
      create,
      findFirst,
      findUnique,
      findMany,
      updateMany,
    },
    federationInviteRedemption: {
      create: redemptionCreate,
      findUnique: redemptionFindUnique,
    },
  } as unknown as PrismaService;

  const repo = new PrismaFederationInviteRepository(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FED-INV-01 / A12-10: diferencia P2002 de code vs targetClubId em FederationInviteConflictError', async () => {
    const invite = new FederationInvite({
      federationId: 'fed-1',
      createdByUserId: 'u-1',
      kind: 'general',
      code: 'LGCY-ABCD-EFGH',
      label: 'Convite Geral',
      targetRole: FederationMemberRole.MEMBER,
      createdAt: now,
    });

    create.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['code'] },
    });
    await expect(repo.create(invite)).rejects.toMatchObject({
      code: 'FEDERATION_INVITE_CONFLICT',
      conflictField: 'code',
    });

    create.mockRejectedValueOnce({
      code: 'P2002',
      message: 'Unique index federation_invites_active_club_locked_key',
    });
    await expect(repo.create(invite)).rejects.toMatchObject({
      code: 'FEDERATION_INVITE_CONFLICT',
      conflictField: 'target_club',
    });

    create.mockRejectedValueOnce({ code: 'P2002' });
    await expect(repo.create(invite)).rejects.toBeInstanceOf(
      FederationInviteConflictError,
    );
  });

  it('FED-INV-01 (A12-04): listActiveClubLockedByFederation e revokeActiveClubLockedByClubId respeitam isolamento multi-tenant', async () => {
    findMany.mockResolvedValueOnce([]);
    expect(await repo.listActiveClubLockedByFederation('fed-1', now)).toEqual(
      [],
    );
    expect(findMany).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-1',
        kind: 'club_locked',
        targetClubId: { not: null },
        revokedAt: null,
        usedCount: { lt: 1 },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    updateMany.mockResolvedValueOnce({ count: 1 });
    expect(
      await repo.revokeActiveClubLockedByClubId({
        federationId: 'fed-1',
        clubId: 'club-1',
        revokedByUserId: 'owner-1',
        revokedAt: now,
      }),
    ).toBe(1);
    expect(updateMany).toHaveBeenLastCalledWith({
      where: {
        federationId: 'fed-1',
        kind: 'club_locked',
        targetClubId: 'club-1',
        revokedAt: null,
        usedCount: { lt: 1 },
      },
      data: {
        revokedAt: now,
        revokedByUserId: 'owner-1',
        version: { increment: 1 },
        updatedAt: now,
      },
    });
  });

  it('FED-INV-04 & FED-INV-05: revokeWithVersion e incrementUsedCountAtomically aplicam filtros atômicos e retornam booleano', async () => {
    updateMany.mockResolvedValueOnce({ count: 1 });
    expect(
      await repo.revokeWithVersion({
        federationId: 'fed-1',
        inviteId: 'inv-1',
        expectedVersion: 1,
        revokedByUserId: 'admin-1',
        revokedAt: now,
      }),
    ).toBe(true);
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'inv-1',
        federationId: 'fed-1',
        version: 1,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
        revokedByUserId: 'admin-1',
        version: { increment: 1 },
        updatedAt: now,
      },
    });

    updateMany.mockResolvedValueOnce({ count: 0 });
    expect(
      await repo.incrementUsedCountAtomically({
        federationId: 'fed-1',
        inviteId: 'inv-1',
        maxUses: 1,
        now,
      }),
    ).toBe(false);
    expect(updateMany).toHaveBeenLastCalledWith({
      where: {
        id: 'inv-1',
        federationId: 'fed-1',
        revokedAt: null,
        usedCount: { lt: 1 },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      data: {
        usedCount: { increment: 1 },
        version: { increment: 1 },
        updatedAt: now,
      },
    });

    updateMany.mockResolvedValueOnce({ count: 1 });
    expect(
      await repo.revokeExpiredClubLockedByClubId('fed-1', 'club-1', now),
    ).toBe(1);
    expect(updateMany).toHaveBeenLastCalledWith({
      where: {
        federationId: 'fed-1',
        kind: 'club_locked',
        targetClubId: 'club-1',
        revokedAt: null,
        usedCount: { lt: 1 },
        expiresAt: { lte: now },
      },
      data: {
        revokedAt: now,
        version: { increment: 1 },
        updatedAt: now,
      },
    });
  });

  it('FED-INV-06: createRedemption traduz P2002 para InviteAlreadyRedeemedError e hasUserRedeemedInvite consulta chave composta', async () => {
    const redemption = new FederationInviteRedemption({
      federationId: 'fed-1',
      inviteId: 'inv-1',
      userId: 'u-1',
      memberId: 'm-1',
      assignedRole: FederationMemberRole.MEMBER,
      redeemedAt: now,
    });
    redemptionCreate.mockRejectedValueOnce({ code: 'P2002' });
    await expect(repo.createRedemption(redemption)).rejects.toBeInstanceOf(
      InviteAlreadyRedeemedError,
    );

    redemptionFindUnique.mockResolvedValueOnce({ id: 'red-1' });
    expect(await repo.hasUserRedeemedInvite('inv-1', 'u-1')).toBe(true);
  });

  it('PLT-TEN-01: findById e listByFederationWithDetails escopam por federationId', async () => {
    findFirst.mockResolvedValueOnce(null);
    expect(await repo.findById('fed-1', 'inv-other')).toBeNull();
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'inv-other', federationId: 'fed-1' },
    });

    findMany.mockResolvedValueOnce([]);
    expect(await repo.listByFederationWithDetails('fed-1')).toEqual([]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { federationId: 'fed-1' },
      }),
    );
  });
});
