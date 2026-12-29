import {
  ClubAlreadyClaimedError,
  FederationJoinNotAllowedError,
  MemberNotFoundError,
  WaitlistError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationMemberRepository } from './prisma-federation-member.repository';

describe('PrismaFederationMemberRepository', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');
  const create = jest.fn();
  const updateMany = jest.fn();
  const findFirst = jest.fn();
  const findUnique = jest.fn();
  const findMany = jest.fn();
  const aggregate = jest.fn();
  const queryRaw = jest.fn();

  const prisma = {
    $queryRaw: queryRaw,
    federationMember: {
      create,
      updateMany,
      findFirst,
      findUnique,
      findMany,
      aggregate,
    },
  } as unknown as PrismaService;

  const repo = new PrismaFederationMemberRepository(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FED-MEM-03: traduz P2002 em clubId para ClubAlreadyClaimedError e em userId para ALREADY_FEDERATION_MEMBER', async () => {
    const member = new FederationMember({
      federationId: 'fed-1',
      userId: 'u-1',
      clubId: 'club-1',
      role: FederationMemberRole.MEMBER,
      status: 'bound',
      bindingOrigin: 'self_pick',
      joinedAt: now,
    });

    create.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['federationId', 'clubId'] },
    });
    await expect(repo.create(member)).rejects.toBeInstanceOf(
      ClubAlreadyClaimedError,
    );

    create.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['federationId', 'userId'] },
    });
    await expect(repo.create(member)).rejects.toBeInstanceOf(
      FederationJoinNotAllowedError,
    );

    create.mockRejectedValueOnce({
      code: 'P2002',
      message:
        'Unique constraint failed on index federation_members_waitlist_position_key',
    });
    await expect(repo.create(member)).rejects.toMatchObject({
      code: 'WAITLIST_POSITION_CONFLICT',
      kind: 'CONFLICT',
    });

    updateMany.mockResolvedValueOnce({ count: 1 });
    await repo.update(member);
    expect(updateMany).toHaveBeenLastCalledWith({
      where: { id: member.id, federationId: 'fed-1' },
      data: {
        clubId: member.clubId,
        role: member.role,
        status: member.status,
        bindingOrigin: member.bindingOrigin,
        waitlistPosition: member.waitlistPosition,
        version: member.version,
        updatedAt: member.updatedAt,
      },
    });

    updateMany.mockRejectedValueOnce({
      code: 'P2002',
      meta: {
        driverAdapterError: {
          cause: {
            constraint: { fields: ['federationId', 'club_id'] },
          },
        },
      },
    });
    await expect(repo.update(member)).rejects.toBeInstanceOf(
      ClubAlreadyClaimedError,
    );

    updateMany.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['federationId', 'waitlistPosition'] },
    });
    await expect(repo.update(member)).rejects.toBeInstanceOf(WaitlistError);

    updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(repo.update(member)).rejects.toBeInstanceOf(
      MemberNotFoundError,
    );

    queryRaw.mockResolvedValueOnce([{ id: 'fed-1' }]);
    await expect(
      repo.lockFederationForWaitlist('fed-1'),
    ).resolves.toBeUndefined();
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('FED-MEM-06: compactWaitlistPositions reindexa fila FIFO determinísticamente', async () => {
    aggregate.mockResolvedValueOnce({ _max: { waitlistPosition: 4 } });
    expect(await repo.findMaxWaitlistPosition('fed-1')).toBe(4);

    findMany.mockResolvedValueOnce([
      { id: 'm-1', waitlistPosition: 1 },
      { id: 'm-2', waitlistPosition: 3 },
      { id: 'm-3', waitlistPosition: 4 },
    ]);
    await repo.compactWaitlistPositions('fed-1', now);

    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'm-2', federationId: 'fed-1' },
      data: {
        waitlistPosition: 2,
        version: { increment: 1 },
        updatedAt: now,
      },
    });
    expect(updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: 'm-3', federationId: 'fed-1' },
      data: {
        waitlistPosition: 3,
        version: { increment: 1 },
        updatedAt: now,
      },
    });
  });
});
