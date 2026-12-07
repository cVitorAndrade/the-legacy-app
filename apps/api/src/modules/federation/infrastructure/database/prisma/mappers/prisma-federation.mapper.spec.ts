import {
  Federation as PrismaFederation,
  FederationInvite as PrismaFederationInvite,
  FederationMember as PrismaFederationMember,
} from '@repo/database';
import { FederationInvite } from 'src/modules/federation/domain/entities/federation-invite.entity';
import { FederationMember } from 'src/modules/federation/domain/entities/federation-member.entity';
import { Federation } from 'src/modules/federation/domain/entities/federation.entity';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { PrismaFederationMapper } from './prisma-federation.mapper';

describe('PrismaFederationMapper', () => {
  const now = new Date('2026-12-07T00:00:00.000Z');
  const policy = {
    mode: 'self_pick' as const,
    allowPreferenceList: true,
    restrictNewcomersToLowestDivision: false,
    hidePreDrawnRoster: true,
    respectDivisionsOnDraw: true,
    allowWaitlistWhenFull: true,
    allowSpectatorOrAdminWithoutClub: true,
  };

  it('executa round-trip para Federation, FederationMember e FederationInvite', () => {
    const fed = new Federation(
      {
        ownerId: 'user-1',
        name: 'Master Liga Brasil',
        slug: 'master-liga-brasil',
        visibility: 'public',
        status: 'open',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: policy,
        createdAt: now,
        updatedAt: now,
      },
      'fed-1',
    );
    const fedDomain = PrismaFederationMapper.toFederationDomain(
      PrismaFederationMapper.toFederationPersistence(
        fed,
      ) as unknown as PrismaFederation,
    );
    expect(fedDomain.id).toBe('fed-1');
    expect(fedDomain.clubAssignmentPolicy).toEqual(policy);

    const member = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'user-1',
        role: FederationMemberRole.OWNER,
        status: 'staff',
        joinedAt: now,
        updatedAt: now,
      },
      'mem-1',
    );
    const memberDomain = PrismaFederationMapper.toMemberDomain(
      PrismaFederationMapper.toMemberPersistence(
        member,
      ) as unknown as PrismaFederationMember,
    );
    expect(memberDomain.role).toBe(FederationMemberRole.OWNER);

    const invite = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'user-1',
        kind: 'general',
        code: 'LGCY-1234-5678',
        targetRole: FederationMemberRole.MEMBER,
        createdAt: now,
        updatedAt: now,
      },
      'inv-1',
    );
    const inviteDomain = PrismaFederationMapper.toInviteDomain(
      PrismaFederationMapper.toInvitePersistence(
        invite,
      ) as unknown as PrismaFederationInvite,
    );
    expect(inviteDomain.code).toBe('LGCY-1234-5678');
  });

  it('rejeita registros corrompidos vindos do banco', () => {
    expect(() =>
      PrismaFederationMapper.toFederationDomain({
        id: 'fed-1',
        ownerId: 'user-1',
        name: 'Valid',
        slug: 'valid',
        description: null,
        logoUrl: null,
        coverImageUrl: null,
        planTier: 'free',
        visibility: 'invalid',
        isPublic: true,
        status: 'open',
        verified: false,
        formatLabel: null,
        connectionType: null,
        economyModel: null,
        scheduleCadence: null,
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: policy,
        manifestFingerprint: null,
        createdAt: now,
        updatedAt: now,
      }),
    ).toThrow(DomainError);

    expect(() =>
      PrismaFederationMapper.toMemberDomain({
        id: 'm1',
        federationId: 'f1',
        userId: 'u1',
        clubId: null,
        role: 'superhacker',
        status: 'staff',
        bindingOrigin: null,
        waitlistPosition: null,
        joinedAt: now,
        updatedAt: now,
      }),
    ).toThrow(DomainError);
  });
});
