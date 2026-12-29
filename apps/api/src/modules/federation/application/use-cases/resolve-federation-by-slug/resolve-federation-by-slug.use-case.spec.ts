import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import type { FederationVisibility } from 'src/modules/federation/domain/enums/federation.enum';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { ResolveFederationBySlugUseCase } from './resolve-federation-by-slug.use-case';

function makeFederation(overrides?: {
  id?: string;
  slug?: string;
  visibility?: FederationVisibility;
}) {
  const visibility = overrides?.visibility ?? 'public';
  return new Federation(
    {
      ownerId: 'owner-1',
      name: 'Master Liga Brasil',
      slug: overrides?.slug ?? 'master-liga-brasil',
      visibility,
      isPublic: visibility !== 'private',
      status:
        visibility === 'private'
          ? 'closed'
          : visibility === 'request'
            ? 'request'
            : 'open',
      clubAssignmentMode: 'self_pick',
      clubAssignmentPolicy: {
        mode: 'self_pick',
        allowPreferenceList: false,
        hidePreDrawnRoster: false,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
    },
    overrides?.id ?? '11111111-1111-4111-8111-111111111111',
  );
}

function makeMember(overrides?: {
  federationId?: string;
  userId?: string;
  status?: 'bound' | 'staff' | 'waitlist' | 'unassigned' | 'spectator';
  role?: FederationMemberRole;
}) {
  return new FederationMember(
    {
      federationId:
        overrides?.federationId ?? '11111111-1111-4111-8111-111111111111',
      userId: overrides?.userId ?? 'user-1',
      role: overrides?.role ?? FederationMemberRole.MEMBER,
      status: overrides?.status ?? 'bound',
      clubId:
        (overrides?.status ?? 'bound') === 'bound'
          ? '22222222-2222-4222-8222-222222222222'
          : null,
      waitlistPosition: overrides?.status === 'waitlist' ? 1 : null,
      bindingOrigin: overrides?.status === 'bound' ? 'self_pick' : null,
    },
    '33333333-3333-4333-8333-333333333333',
  );
}

describe('ResolveFederationBySlugUseCase (FED-CAD-01, PLT-TEN-01, PLT-TEN-02, A11-15)', () => {
  const findBySlug = jest.fn();
  const findByUserAndFederation = jest.fn();

  const useCase = new ResolveFederationBySlugUseCase(
    { findBySlug } as unknown as FederationRepository,
    { findByUserAndFederation } as unknown as FederationMemberRepository,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['', '  ', 'ab', 'INVALID SLUG!!', 'a'.repeat(49), '-invalido'])(
    'FED-CAD-01: rejeita slug malformado "%s" com 404 FEDERATION_NOT_FOUND sem consultar o banco',
    async (badSlug) => {
      await expect(
        useCase.execute({ slug: badSlug, userId: 'user-1' }),
      ).rejects.toBeInstanceOf(FederationNotFoundError);
      expect(findBySlug).not.toHaveBeenCalled();
    },
  );

  it('FED-CAD-01: lança 404 FEDERATION_NOT_FOUND quando o slug não existe', async () => {
    findBySlug.mockResolvedValueOnce(null);

    await expect(
      useCase.execute({ slug: 'liga-inexistente', userId: 'user-1' }),
    ).rejects.toBeInstanceOf(FederationNotFoundError);
    expect(findBySlug).toHaveBeenCalledWith('liga-inexistente');
  });

  it('PLT-TEN-01 / PLT-TEN-02: retorna 404 FEDERATION_NOT_FOUND para federação privada quando usuário não é membro (anti-enumeração)', async () => {
    const privateFed = makeFederation({ visibility: 'private' });
    findBySlug.mockResolvedValueOnce(privateFed);
    findByUserAndFederation.mockResolvedValueOnce(null);

    await expect(
      useCase.execute({ slug: '  MASTER-LIGA-BRASIL ', userId: 'outsider-1' }),
    ).rejects.toBeInstanceOf(FederationNotFoundError);
    expect(findBySlug).toHaveBeenCalledWith('master-liga-brasil');
    expect(findByUserAndFederation).toHaveBeenCalledWith(
      'outsider-1',
      privateFed.id,
    );
  });

  it.each(['bound', 'staff', 'spectator'] as const)(
    'FED-CAD-01: redireciona membro com status "%s" (inclusive em federação privada) para /app',
    async (status) => {
      const privateFed = makeFederation({ visibility: 'private' });
      const member = makeMember({
        federationId: privateFed.id,
        userId: 'member-1',
        status,
        role:
          status === 'staff'
            ? FederationMemberRole.OWNER
            : FederationMemberRole.MEMBER,
      });
      findBySlug.mockResolvedValueOnce(privateFed);
      findByUserAndFederation.mockResolvedValueOnce(member);

      const res = await useCase.execute({
        slug: 'master-liga-brasil',
        userId: 'member-1',
      });

      expect(res).toEqual({
        federationId: privateFed.id,
        slug: 'master-liga-brasil',
        name: 'Master Liga Brasil',
        visibility: 'private',
        status: 'closed',
        isMember: true,
        targetPath: '/app',
      });
    },
  );

  it.each(['unassigned', 'waitlist'] as const)(
    'FED-CAD-01: redireciona membro com status "%s" para o Lobby de Vínculo da federação',
    async (status) => {
      const fed = makeFederation({ visibility: 'request' });
      const member = makeMember({
        federationId: fed.id,
        userId: 'member-2',
        status,
      });
      findBySlug.mockResolvedValueOnce(fed);
      findByUserAndFederation.mockResolvedValueOnce(member);

      const res = await useCase.execute({
        slug: 'master-liga-brasil',
        userId: 'member-2',
      });

      expect(res.isMember).toBe(true);
      expect(res.targetPath).toBe(`/app/federations/${fed.id}/onboarding`);
    },
  );

  it.each(['public', 'request'] as const)(
    'FED-CAD-01: redireciona usuário não-membro de federação "%s" para /app/federations/:id/onboarding',
    async (visibility) => {
      const fed = makeFederation({ visibility });
      findBySlug.mockResolvedValueOnce(fed);
      findByUserAndFederation.mockResolvedValueOnce(null);

      const res = await useCase.execute({
        slug: 'master-liga-brasil',
        userId: 'guest-user',
      });

      expect(res).toEqual({
        federationId: fed.id,
        slug: 'master-liga-brasil',
        name: 'Master Liga Brasil',
        visibility,
        status: visibility === 'public' ? 'open' : 'request',
        isMember: false,
        targetPath: `/app/federations/${fed.id}/onboarding`,
      });
    },
  );
});
