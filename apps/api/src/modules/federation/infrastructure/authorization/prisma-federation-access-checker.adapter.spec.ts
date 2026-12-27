import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationAccessChecker } from './prisma-federation-access-checker.adapter';

describe('PrismaFederationAccessChecker', () => {
  const findUniqueMock = jest.fn();
  const prismaService = {
    federationMember: {
      findUnique: findUniqueMock,
    },
  } as unknown as PrismaService;

  const checker = new PrismaFederationAccessChecker(prismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('PLT-TEN-01 / IDN-DEL-01: retorna contexto de acesso com memberStatus quando o usuário está ACTIVE e pertence à federação', async () => {
    findUniqueMock.mockResolvedValueOnce({
      id: 'mem-1',
      federationId: 'fed-1',
      userId: 'user-1',
      role: FederationMemberRole.OWNER,
      status: 'bound',
      clubId: 'club-1',
      user: { status: UserStatus.ACTIVE },
    });

    const ctx = await checker.findMembership('user-1', 'fed-1');
    expect(ctx).toEqual({
      federationId: 'fed-1',
      memberId: 'mem-1',
      userId: 'user-1',
      role: FederationMemberRole.OWNER,
      memberStatus: 'bound',
      clubId: 'club-1',
    });
    expect(findUniqueMock).toHaveBeenCalledWith({
      where: {
        federationId_userId: {
          federationId: 'fed-1',
          userId: 'user-1',
        },
      },
      select: {
        id: true,
        federationId: true,
        userId: true,
        role: true,
        status: true,
        clubId: true,
        user: {
          select: {
            status: true,
          },
        },
      },
    });
  });

  it('FED-MEM-09: aceita status spectator no contexto de acesso autenticado', async () => {
    findUniqueMock.mockResolvedValueOnce({
      id: 'mem-spec',
      federationId: 'fed-1',
      userId: 'user-spec',
      role: FederationMemberRole.MEMBER,
      status: 'spectator',
      clubId: null,
      user: { status: UserStatus.ACTIVE },
    });

    const ctx = await checker.findMembership('user-spec', 'fed-1');
    expect(ctx).toMatchObject({
      memberId: 'mem-spec',
      memberStatus: 'spectator',
      clubId: null,
    });
  });

  it.each([UserStatus.SUSPENDED, UserStatus.DELETED])(
    'IDN-DEL-01: retorna null (fail-closed) quando o usuário está %s mesmo sendo membro da federação',
    async (status) => {
      findUniqueMock.mockResolvedValueOnce({
        id: 'mem-1',
        federationId: 'fed-1',
        userId: 'user-1',
        role: FederationMemberRole.OWNER,
        status: 'bound',
        clubId: 'club-1',
        user: { status },
      });

      expect(await checker.findMembership('user-1', 'fed-1')).toBeNull();
    },
  );

  it('retorna null (fail-closed) quando o usuário não é membro, papel ou memberStatus está corrompido', async () => {
    findUniqueMock.mockResolvedValueOnce(null);
    expect(await checker.findMembership('user-2', 'fed-1')).toBeNull();

    findUniqueMock.mockResolvedValueOnce({
      id: 'mem-2',
      federationId: 'fed-1',
      userId: 'user-2',
      role: 'unknown_role',
      status: 'bound',
      clubId: null,
      user: { status: UserStatus.ACTIVE },
    });
    expect(await checker.findMembership('user-2', 'fed-1')).toBeNull();

    findUniqueMock.mockResolvedValueOnce({
      id: 'mem-3',
      federationId: 'fed-1',
      userId: 'user-3',
      role: FederationMemberRole.MEMBER,
      status: 'pending_request',
      clubId: null,
      user: { status: UserStatus.ACTIVE },
    });
    expect(await checker.findMembership('user-3', 'fed-1')).toBeNull();
  });
});
