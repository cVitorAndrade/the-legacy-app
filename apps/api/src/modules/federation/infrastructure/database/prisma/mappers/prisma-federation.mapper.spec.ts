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
    hidePreDrawnRoster: true,
    respectDivisionsOnDraw: true,
    allowWaitlistWhenFull: true,
    allowSpectatorOrAdminWithoutClub: true,
  };

  it('FED-OPT-01 / FED-INV-06: executa round-trip para Federation (com OPT base e moeda), FederationMember e FederationInvite (com label/revokedByUserId)', () => {
    const fed = new Federation(
      {
        ownerId: 'user-1',
        name: 'Master Liga Brasil',
        slug: 'master-liga-brasil',
        visibility: 'public',
        status: 'open',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: policy,
        patchUsed: 'PES 6 Vanilla',
        optSnapshotId: 'snap-1',
        baseOptPlatform: 'pc_raw',
        baseOptStorageKey: `${'a'.repeat(64)}.opt.bin`,
        baseOptSha256: 'a'.repeat(64),
        baseOptContainerMeta: null,
        currencySymbol: 'R$',
        currencyPreset: 'BRL',
        timezone: 'America/Manaus',
        createdAt: now,
        updatedAt: now,
      },
      'fed-1',
    );
    const fedPersisted = PrismaFederationMapper.toFederationPersistence(fed);
    const fedDomain = PrismaFederationMapper.toFederationDomain({
      ...fedPersisted,
      baseOptContainerMeta: null,
    } as unknown as PrismaFederation);
    expect(fedDomain.id).toBe('fed-1');
    expect(fedDomain.clubAssignmentPolicy).toEqual(policy);
    expect(fedDomain.patchUsed).toBe('PES 6 Vanilla');
    expect(fedDomain.currencySymbol).toBe('R$');
    expect(fedDomain.timezone).toBe('America/Manaus');
    expect(fedDomain.baseOptPlatform).toBe('pc_raw');

    // FED-MEM-05 / A11-10: preserva drawMode no round-trip de clubAssignmentPolicy
    const clubDrawPolicy = {
      mode: 'club_draw' as const,
      allowPreferenceList: false,
      hidePreDrawnRoster: false,
      respectDivisionsOnDraw: true,
      allowWaitlistWhenFull: true,
      allowSpectatorOrAdminWithoutClub: true,
      drawMode: 'division_pots' as const,
    };
    const drawFed = new Federation(
      {
        ownerId: 'user-1',
        name: 'Liga Sorteio',
        slug: 'liga-sorteio',
        visibility: 'public',
        status: 'open',
        clubAssignmentMode: 'club_draw',
        clubAssignmentPolicy: clubDrawPolicy,
        createdAt: now,
        updatedAt: now,
      },
      'fed-draw-1',
    );
    const drawFedDomain = PrismaFederationMapper.toFederationDomain({
      ...PrismaFederationMapper.toFederationPersistence(drawFed),
      baseOptContainerMeta: null,
    } as unknown as PrismaFederation);
    expect(drawFedDomain.clubAssignmentPolicy).toEqual(clubDrawPolicy);

    const member = new FederationMember(
      {
        federationId: 'fed-1',
        userId: 'user-1',
        role: FederationMemberRole.OWNER,
        status: 'staff',
        version: 3,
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
    expect(memberDomain.version).toBe(3);

    const invite = new FederationInvite(
      {
        federationId: 'fed-1',
        createdByUserId: 'user-1',
        revokedAt: now,
        revokedByUserId: 'user-2',
        kind: 'general',
        code: 'LGCY-1234-5678',
        label: 'Convite Turma A',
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
    expect(inviteDomain.label).toBe('Convite Turma A');
    expect(inviteDomain.revokedByUserId).toBe('user-2');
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
        patchUsed: 'PES 6 Vanilla',
        optSnapshotId: null,
        baseOptPlatform: null,
        baseOptStorageKey: null,
        baseOptSha256: null,
        baseOptContainerMeta: null,
        currencySymbol: '€',
        currencyPreset: 'EUR',
        timezone: 'America/Sao_Paulo',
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
        version: 1,
        joinedAt: now,
        updatedAt: now,
      }),
    ).toThrow(DomainError);
  });
});
