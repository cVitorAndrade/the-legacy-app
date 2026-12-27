import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { deriveFederationStatus } from '../enums/federation.enum';
import { FederationInvite } from './federation-invite.entity';
import { FederationMember } from './federation-member.entity';
import { Federation } from './federation.entity';

const DEFAULT_POLICY = {
  mode: 'self_pick' as const,
  allowPreferenceList: true,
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
    expect(deriveFederationStatus('public', 'open_registrations')).toBe('open');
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

  it('FED-OPT-01, FIN-MOE-01 & PLT-TIM-01: persiste metadados imutáveis do .opt base, moeda e timezone IANA na Federation com defaults e validação estrita', () => {
    const fed = new Federation(
      {
        ownerId: 'user-1',
        name: 'Liga Multi-Temporada',
        slug: 'liga-multi-temporada',
        visibility: 'public',
        status: 'open',
        patchUsed: '  PES 6 Patch 2026  ',
        optSnapshotId: 'snap-1',
        baseOptPlatform: 'ps2_psu',
        baseOptStorageKey: `${'a'.repeat(64)}.opt.bin`,
        baseOptSha256: 'A'.repeat(64),
        baseOptContainerMeta: { gameId: 'BESLES-54203PES6OPT' },
        currencySymbol: 'R$',
        currencyPreset: 'BRL',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: DEFAULT_POLICY,
      },
      'fed-opt-1',
    );

    expect(fed.patchUsed).toBe('PES 6 Patch 2026');
    expect(fed.optSnapshotId).toBe('snap-1');
    expect(fed.baseOptPlatform).toBe('ps2_psu');
    expect(fed.baseOptSha256).toBe('a'.repeat(64));
    expect(fed.currencySymbol).toBe('R$');
    expect(fed.currencyPreset).toBe('BRL');
    expect(fed.timezone).toBe('America/Sao_Paulo');

    const customTzFed = new Federation({
      ownerId: 'user-1',
      name: 'Liga Portugal',
      slug: 'liga-portugal',
      visibility: 'public',
      status: 'open',
      timezone: 'Europe/Lisbon',
      clubAssignmentMode: 'self_pick',
      clubAssignmentPolicy: DEFAULT_POLICY,
    });
    expect(customTzFed.timezone).toBe('Europe/Lisbon');

    expect(
      () =>
        new Federation({
          ownerId: 'user-1',
          name: 'Liga Timezone Inválido',
          slug: 'liga-tz-invalido',
          visibility: 'public',
          status: 'open',
          timezone: 'America/Sao Paulo!',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: DEFAULT_POLICY,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Federation({
          ownerId: 'user-1',
          name: 'Liga Timezone Inexistente',
          slug: 'liga-tz-inexistente',
          visibility: 'public',
          status: 'open',
          timezone: 'Foo/Bar',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: DEFAULT_POLICY,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Federation({
          ownerId: 'user-1',
          name: 'Liga Moeda Preset Inválido',
          slug: 'liga-preset-invalido',
          visibility: 'public',
          status: 'open',
          currencyPreset: 'BTC',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: DEFAULT_POLICY,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Federation({
          ownerId: 'user-1',
          name: 'Liga Símbolo Longo',
          slug: 'liga-simbolo-longo',
          visibility: 'public',
          status: 'open',
          currencySymbol: '12345678901',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: DEFAULT_POLICY,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Federation({
          ownerId: 'user-1',
          name: 'Liga Moeda Vazia',
          slug: 'liga-moeda-vazia',
          visibility: 'public',
          status: 'open',
          currencySymbol: '   ',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: DEFAULT_POLICY,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new Federation({
          ownerId: 'user-1',
          name: 'Liga Patch Vazio',
          slug: 'liga-patch-vazio',
          visibility: 'public',
          status: 'open',
          patchUsed: '   ',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: DEFAULT_POLICY,
        }),
    ).toThrow(DomainError);
  });

  it('FED-MEM-09 & FED-INV-06: desacopla role administrativo de clubId em FederationMember e valida label/club_locked em FederationInvite', () => {
    const staffOwner = new FederationMember({
      federationId: 'fed-1',
      userId: 'user-1',
      role: FederationMemberRole.OWNER,
      status: 'staff',
    });
    expect(staffOwner.clubId).toBeNull();

    // FED-MEM-09: owner/admin/commissioner podem comandar clube mantendo seu role
    const boundOwner = new FederationMember({
      federationId: 'fed-1',
      userId: 'user-1',
      role: FederationMemberRole.OWNER,
      status: 'bound',
      clubId: 'club-1',
      bindingOrigin: 'self_pick',
    });
    expect(boundOwner.role).toBe(FederationMemberRole.OWNER);
    expect(boundOwner.clubId).toBe('club-1');
    expect(boundOwner.status).toBe('bound');

    // Rejeita clubId preenchido com status diferente de bound
    expect(
      () =>
        new FederationMember({
          federationId: 'fed-1',
          userId: 'user-1',
          role: FederationMemberRole.ADMIN,
          status: 'staff',
          clubId: 'club-1',
        }),
    ).toThrow(DomainError);

    // Rejeita MEMBER com status staff
    expect(
      () =>
        new FederationMember({
          federationId: 'fed-1',
          userId: 'user-2',
          role: FederationMemberRole.MEMBER,
          status: 'staff',
        }),
    ).toThrow(DomainError);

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

    const revokedAt = new Date('2026-12-13T18:00:00.000Z');
    const invite = new FederationInvite({
      federationId: 'fed-1',
      createdByUserId: 'user-1',
      kind: 'general',
      code: 'lgcy-abcd-1234',
      label: '  Convite Geral T1  ',
      targetRole: FederationMemberRole.MEMBER,
      revokedAt,
      revokedByUserId: 'user-admin-1',
    });
    expect(invite.code).toBe('LGCY-ABCD-1234');
    expect(invite.label).toBe('Convite Geral T1');
    expect(invite.revokedAt).toEqual(revokedAt);
    expect(invite.revokedByUserId).toBe('user-admin-1');
    expect(invite.maxUses).toBeNull();

    // FED-INV-06: rejeita revokedByUserId sem revokedAt
    expect(
      () =>
        new FederationInvite({
          federationId: 'fed-1',
          createdByUserId: 'user-1',
          kind: 'general',
          code: 'LGCY-REV-ERR1',
          label: 'Convite Inválido',
          targetRole: FederationMemberRole.MEMBER,
          revokedByUserId: 'user-admin-1',
        }),
    ).toThrow(DomainError);

    // FED-INV-05: rejeita usedCount > maxUses
    expect(
      () =>
        new FederationInvite({
          federationId: 'fed-1',
          createdByUserId: 'user-1',
          kind: 'general',
          code: 'LGCY-MAX-ERR1',
          label: 'Convite Esgotado',
          targetRole: FederationMemberRole.MEMBER,
          maxUses: 2,
          usedCount: 3,
        }),
    ).toThrow(DomainError);

    // FED-INV-06: label fora da faixa 3..60 chars
    expect(
      () =>
        new FederationInvite({
          federationId: 'fed-1',
          createdByUserId: 'user-1',
          kind: 'general',
          code: 'LGCY-SHORT-1',
          label: 'AB',
          targetRole: FederationMemberRole.MEMBER,
        }),
    ).toThrow(DomainError);

    expect(
      () =>
        new FederationInvite({
          federationId: 'fed-1',
          createdByUserId: 'user-1',
          kind: 'general',
          code: 'LGCY-LONG-1',
          label: 'A'.repeat(61),
          targetRole: FederationMemberRole.MEMBER,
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
