import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { deriveFederationStatus } from '../enums/federation.enum';
import { FederationInvite } from './federation-invite.entity';
import { FederationMember } from './federation-member.entity';
import { Federation } from './federation.entity';

const DEFAULT_POLICY = {
  mode: 'self_pick' as const,
  allowPreferenceList: true,
  restrictNewcomersToLowestDivision: false,
  hidePreDrawnRoster: true,
  respectDivisionsOnDraw: true,
  allowWaitlistWhenFull: true,
  allowSpectatorOrAdminWithoutClub: true,
};

describe('Federation, FederationMember & FederationInvite Entities', () => {
  it('cria Federation válida derivando isPublic e rejeita slug/nome inválidos', () => {
    const pub = new Federation(
      {
        ownerId: 'user-1',
        name: '  Liga Legacy PES 6  ',
        slug: 'LIGA-LEGACY-PES-6',
        visibility: 'public',
        status: deriveFederationStatus('public', 'open_registrations'),
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: DEFAULT_POLICY,
      },
      'fed-1',
    );
    expect(pub.id).toBe('fed-1');
    expect(pub.name).toBe('Liga Legacy PES 6');
    expect(pub.slug).toBe('liga-legacy-pes-6');
    expect(pub.isPublic).toBe(true);
    expect(pub.status).toBe('open');

    const priv = new Federation({
      ownerId: 'user-1',
      name: 'Liga Privada',
      slug: 'liga-privada',
      visibility: 'private',
      status: deriveFederationStatus('private', 'open_registrations'),
      clubAssignmentMode: 'club_draw',
      clubAssignmentPolicy: { ...DEFAULT_POLICY, mode: 'club_draw' },
    });
    expect(priv.isPublic).toBe(false);
    expect(priv.status).toBe('closed');
    expect(deriveFederationStatus('public', 'draft_only')).toBe('pending');
    expect(deriveFederationStatus('request', 'active_season')).toBe('request');

    expect(
      () =>
        new Federation({
          ownerId: 'user-1',
          name: 'AB',
          slug: 'valid-slug',
          visibility: 'public',
          status: 'open',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: DEFAULT_POLICY,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Federation({
          ownerId: 'user-1',
          name: 'Liga Válida',
          slug: 'slug_invalido!',
          visibility: 'public',
          status: 'open',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: DEFAULT_POLICY,
        }),
    ).toThrow(DomainError);
  });

  it('valida invariantes de FederationMember e FederationInvite (incluindo club_locked uso único)', () => {
    const member = new FederationMember({
      federationId: 'fed-1',
      userId: 'user-1',
      role: FederationMemberRole.OWNER,
      status: 'staff',
    });
    expect(member.clubId).toBeNull();

    expect(
      () =>
        new FederationMember({
          federationId: 'fed-1',
          userId: 'user-1',
          role: FederationMemberRole.MEMBER,
          status: 'bound',
          clubId: null,
        }),
    ).toThrow(DomainError);

    const invite = new FederationInvite({
      federationId: 'fed-1',
      createdByUserId: 'user-1',
      kind: 'general',
      code: 'lgcy-abcd-1234',
      targetRole: FederationMemberRole.MEMBER,
    });
    expect(invite.code).toBe('LGCY-ABCD-1234');
    expect(invite.maxUses).toBeNull();

    expect(
      () =>
        new FederationInvite({
          federationId: 'fed-1',
          createdByUserId: 'user-1',
          kind: 'club_locked',
          code: 'LGCY-CLUB-0001',
          targetRole: FederationMemberRole.MEMBER,
          targetClubId: null,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new FederationInvite({
          federationId: 'fed-1',
          createdByUserId: 'user-1',
          kind: 'club_locked',
          code: 'LGCY-CLUB-0001',
          targetRole: FederationMemberRole.MEMBER,
          targetClubId: 'club-1',
          maxUses: 2,
        }),
    ).toThrow(DomainError);
  });
});
