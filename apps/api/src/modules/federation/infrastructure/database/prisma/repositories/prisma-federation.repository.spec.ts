import { FederationInviteConflictError } from 'src/modules/federation/application/errors/federation-invite-conflict.error';
import { FederationSlugAlreadyExistsError } from 'src/modules/federation/application/errors/federation-slug-already-exists.error';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationInviteRepository } from './prisma-federation-invite.repository';
import { PrismaFederationMemberRepository } from './prisma-federation-member.repository';
import { PrismaFederationRepository } from './prisma-federation.repository';

describe('Prisma Federation Repositories', () => {
  const fedCreate = jest.fn();
  const fedFindUnique = jest.fn();
  const fedFindMany = jest.fn();
  const memCreate = jest.fn();
  const memFindUnique = jest.fn();
  const memFindMany = jest.fn();
  const memGroupBy = jest.fn();
  const invCreate = jest.fn();
  const invFindUnique = jest.fn();

  const prismaService = {
    federation: {
      create: fedCreate,
      findUnique: fedFindUnique,
      findMany: fedFindMany,
    },
    federationMember: {
      create: memCreate,
      findUnique: memFindUnique,
      findMany: memFindMany,
      groupBy: memGroupBy,
    },
    federationInvite: {
      create: invCreate,
      findUnique: invFindUnique,
    },
  } as unknown as PrismaService;

  const fedRepo = new PrismaFederationRepository(prismaService);
  const memRepo = new PrismaFederationMemberRepository(prismaService);
  const invRepo = new PrismaFederationInviteRepository(prismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('normaliza slug em findBySlug e filtra isPublic em findPublicFederations', async () => {
    const fed = new Federation({
      ownerId: 'user-1',
      name: 'Liga Teste',
      slug: 'liga-teste',
      visibility: 'public',
      status: 'open',
      clubAssignmentMode: 'self_pick',
      clubAssignmentPolicy: {
        mode: 'self_pick',
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
    });
    await fedRepo.create(fed);
    expect(fedCreate).toHaveBeenCalledTimes(1);

    fedFindUnique.mockResolvedValueOnce(null);
    expect(await fedRepo.findBySlug('LIGA-TESTE')).toBeNull();
    expect(fedFindUnique).toHaveBeenCalledWith({
      where: { slug: 'liga-teste' },
    });

    fedFindMany.mockResolvedValueOnce([]);
    await fedRepo.findPublicFederations();
    expect(fedFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isPublic: true } }),
    );
  });

  it('filtra membros por (federationId, userId), por userId e conta clubes ocupados', async () => {
    const mem = new FederationMember({
      federationId: 'fed-1',
      userId: 'user-1',
      role: FederationMemberRole.OWNER,
      status: 'staff',
    });
    await memRepo.create(mem);
    expect(memCreate).toHaveBeenCalledTimes(1);

    memFindUnique.mockResolvedValueOnce(null);
    expect(await memRepo.findByUserAndFederation('user-1', 'fed-1')).toBeNull();
    expect(memFindUnique).toHaveBeenCalledWith({
      where: {
        federationId_userId: { federationId: 'fed-1', userId: 'user-1' },
      },
    });

    memFindMany.mockResolvedValueOnce([]);
    await memRepo.findManyByFederation('fed-1');
    expect(memFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { federationId: 'fed-1' } }),
    );

    memGroupBy.mockResolvedValueOnce([
      { federationId: 'fed-1', _count: { _all: 5 } },
    ]);
    const occupied = await memRepo.countOccupiedClubsByFederationIds(['fed-1']);
    expect(occupied.get('fed-1')).toBe(5);
  });

  it('persiste e consulta convite normalizando código para uppercase', async () => {
    const inv = new FederationInvite({
      federationId: 'fed-1',
      createdByUserId: 'user-1',
      kind: 'general',
      code: 'LGCY-AAAA-BBBB',
      targetRole: FederationMemberRole.MEMBER,
    });
    await invRepo.create(inv);
    expect(invCreate).toHaveBeenCalledTimes(1);

    invFindUnique.mockResolvedValueOnce(null);
    expect(await invRepo.findByCode('lgcy-aaaa-bbbb')).toBeNull();
    expect(invFindUnique).toHaveBeenCalledWith({
      where: { code: 'LGCY-AAAA-BBBB' },
    });

    // FED-INV-01: traduz P2002 (código ou club_locked ativo duplicado) para FederationInviteConflictError
    invCreate.mockRejectedValueOnce({ code: 'P2002' });
    await expect(invRepo.create(inv)).rejects.toBeInstanceOf(
      FederationInviteConflictError,
    );
  });

  it('traduz violação única P2002 em slug para FederationSlugAlreadyExistsError (meta.target e driverAdapterError) e propaga outros P2002', async () => {
    const fed = new Federation({
      ownerId: 'user-1',
      name: 'Liga Concorrente',
      slug: 'liga-concorrente',
      visibility: 'public',
      status: 'open',
      clubAssignmentMode: 'self_pick',
      clubAssignmentPolicy: {
        mode: 'self_pick',
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
    });

    fedCreate.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['slug'] },
    });
    await expect(fedRepo.create(fed)).rejects.toBeInstanceOf(
      FederationSlugAlreadyExistsError,
    );

    fedCreate.mockRejectedValueOnce({
      code: 'P2002',
      meta: {
        driverAdapterError: {
          cause: { constraint: { fields: ['slug'] } },
        },
      },
    });
    await expect(fedRepo.create(fed)).rejects.toBeInstanceOf(
      FederationSlugAlreadyExistsError,
    );

    const otherUniqueError = {
      code: 'P2002',
      meta: { target: ['id'] },
    };
    fedCreate.mockRejectedValueOnce(otherUniqueError);
    await expect(fedRepo.create(fed)).rejects.toBe(otherUniqueError);
  });
});
