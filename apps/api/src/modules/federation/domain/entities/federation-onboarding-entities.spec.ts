import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { ClubChangeRequest } from './club-change-request.entity';
import { ClubDrawCheckin } from './club-draw-checkin.entity';
import { ClubDrawSession } from './club-draw-session.entity';
import { ClubPreferenceRequest } from './club-preference-request.entity';
import { FederationInviteRedemption } from './federation-invite-redemption.entity';
import { FederationInvite } from './federation-invite.entity';
import { FederationJoinRequest } from './federation-join-request.entity';
import { FederationMember } from './federation-member.entity';

describe('Federation Onboarding & Invite Domain Entities', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');

  describe('FederationInvite (FED-INV-01..06)', () => {
    it('calcula status efetivo para active, revoked, expired, exhausted e club_occupied', () => {
      const active = new FederationInvite({
        federationId: 'fed-1',
        createdByUserId: 'user-1',
        kind: 'club_locked',
        code: 'LGCY-ABCD-EFGH',
        label: 'Convite Arsenal',
        targetRole: FederationMemberRole.MEMBER,
        targetClubId: 'club-1',
        maxUses: 1,
        expiresAt: new Date('2026-12-15T12:00:00.000Z'),
        createdAt: now,
      });

      expect(
        active.getEffectiveStatus({ now, targetClubOccupied: false }),
      ).toBe('active');
      expect(active.getEffectiveStatus({ now, targetClubOccupied: true })).toBe(
        'club_occupied',
      );
      expect(
        active.getEffectiveStatus({
          now: new Date('2026-12-15T12:00:00.000Z'),
          targetClubOccupied: false,
        }),
      ).toBe('expired');

      const revoked = active.revoke({ revokedByUserId: 'user-2', now });
      expect(
        revoked.getEffectiveStatus({ now, targetClubOccupied: false }),
      ).toBe('revoked');
      expect(revoked.version).toBe(2);
      expect(() =>
        revoked.revoke({ revokedByUserId: 'user-2', now }),
      ).toThrow();

      const exhausted = new FederationInvite({
        federationId: 'fed-1',
        createdByUserId: 'user-1',
        kind: 'general',
        code: 'LGCY-EXHA-UST1',
        label: 'Convite Esgotado',
        targetRole: FederationMemberRole.MEMBER,
        maxUses: 2,
        usedCount: 2,
        createdAt: now,
      });
      expect(
        exhausted.getEffectiveStatus({ now, targetClubOccupied: false }),
      ).toBe('exhausted');

      // FED-INV-06 (A12-12): general e club_locked não podem conceder cargo administrativo
      expect(
        () =>
          new FederationInvite({
            federationId: 'fed-1',
            createdByUserId: 'user-1',
            kind: 'general',
            code: 'LGCY-BADR-OLE1',
            label: 'Convite Geral Admin',
            targetRole: FederationMemberRole.ADMIN,
            createdAt: now,
          }),
      ).toThrow(/member/i);

      expect(
        () =>
          new FederationInvite({
            federationId: 'fed-1',
            createdByUserId: 'user-1',
            kind: 'club_locked',
            code: 'LGCY-BADR-OLE2',
            label: 'Convite Clube Admin',
            targetRole: FederationMemberRole.COMMISSIONER,
            targetClubId: 'club-1',
            maxUses: 1,
            createdAt: now,
          }),
      ).toThrow(/member/i);
    });
  });

  describe('FederationInviteRedemption (FED-INV-06)', () => {
    it('valida campos obrigatórios e papel atribuído', () => {
      const redemption = new FederationInviteRedemption(
        {
          federationId: 'fed-1',
          inviteId: 'inv-1',
          userId: 'user-1',
          memberId: 'mem-1',
          assignedClubId: 'club-1',
          assignedRole: FederationMemberRole.MEMBER,
          redeemedAt: now,
        },
        'red-1',
      );
      expect(redemption.id).toBe('red-1');
      expect(redemption.assignedClubId).toBe('club-1');

      expect(
        () =>
          new FederationInviteRedemption({
            federationId: ' ',
            inviteId: 'inv-1',
            userId: 'user-1',
            memberId: 'mem-1',
            assignedRole: FederationMemberRole.MEMBER,
          }),
      ).toThrow();
    });
  });

  describe('FederationMember transitions (FED-MEM-06, FED-MEM-09, FED-MEM-10)', () => {
    it('preserva role administrativo ao vincular e desvincular clube', () => {
      const admin = new FederationMember(
        {
          federationId: 'fed-1',
          userId: 'user-admin',
          role: FederationMemberRole.ADMIN,
          status: 'staff',
          joinedAt: now,
        },
        'mem-admin',
      );

      const bound = admin.bindClub({
        clubId: 'club-1',
        bindingOrigin: 'self_pick',
        now,
      });
      expect(bound.status).toBe('bound');
      expect(bound.role).toBe(FederationMemberRole.ADMIN);
      expect(bound.clubId).toBe('club-1');

      expect(() =>
        bound.bindClub({
          clubId: 'club-2',
          bindingOrigin: 'self_pick',
          now,
        }),
      ).toThrow();

      const unbound = bound.unbindClub({ now });
      expect(unbound.status).toBe('staff');
      expect(unbound.role).toBe(FederationMemberRole.ADMIN);
      expect(unbound.clubId).toBeNull();
    });

    it('promove papel via convite staff sem rebaixar OWNER/ADMIN e sem perder clube', () => {
      const memberWithClub = new FederationMember(
        {
          federationId: 'fed-1',
          userId: 'u-1',
          clubId: 'club-1',
          role: FederationMemberRole.MEMBER,
          status: 'bound',
          bindingOrigin: 'self_pick',
          joinedAt: now,
        },
        'mem-1',
      );
      const promoted = memberWithClub.promoteStaffRole({
        targetRole: FederationMemberRole.COMMISSIONER,
        now,
      });
      expect(promoted.role).toBe(FederationMemberRole.COMMISSIONER);
      expect(promoted.status).toBe('bound');
      expect(promoted.clubId).toBe('club-1');

      const owner = new FederationMember({
        federationId: 'fed-1',
        userId: 'u-owner',
        role: FederationMemberRole.OWNER,
        status: 'staff',
        joinedAt: now,
      });
      expect(
        owner.promoteStaffRole({
          targetRole: FederationMemberRole.COMMISSIONER,
          now,
        }).role,
      ).toBe(FederationMemberRole.OWNER);
    });

    it('FED-MEM-06 / FED-MEM-09 (A12-04, A12-07, A12-12): gerencia fila de espera FIFO, modo spectator, versão otimista e invariantes estritos', () => {
      const member = new FederationMember({
        federationId: 'fed-1',
        userId: 'u-2',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        joinedAt: now,
      });
      expect(member.version).toBe(1);

      const waiting = member.enterWaitlist({ position: 3, now });
      expect(waiting.status).toBe('waitlist');
      expect(waiting.waitlistPosition).toBe(3);
      expect(waiting.version).toBe(2);

      const left = waiting.leaveWaitlist({ now });
      expect(left.status).toBe('unassigned');
      expect(left.waitlistPosition).toBeNull();
      expect(left.version).toBe(3);

      const spectator = left.enterSpectatorMode({ now });
      expect(spectator.status).toBe('spectator');
      expect(spectator.waitlistPosition).toBeNull();
      expect(spectator.version).toBe(4);

      // Membro em waitlist indo direto para spectator limpa waitlistPosition
      const spectatorFromWaitlist = waiting.enterSpectatorMode({ now });
      expect(spectatorFromWaitlist.status).toBe('spectator');
      expect(spectatorFromWaitlist.waitlistPosition).toBeNull();
      expect(spectatorFromWaitlist.version).toBe(3);

      // Membro já vinculado a clube não pode entrar em modo spectator
      const boundForSpectator = left.bindClub({
        clubId: 'club-bound-spec',
        bindingOrigin: 'self_pick',
        now,
      });
      expect(() => boundForSpectator.enterSpectatorMode({ now })).toThrow(
        /espectador/i,
      );

      // FED-MEM-10 (A12-04): rebindClub troca de clube atomicamente incrementando version 1x
      const rebound = boundForSpectator.rebindClub({
        clubId: 'club-new-spec',
        bindingOrigin: 'admin_assign',
        now,
      });
      expect(rebound.clubId).toBe('club-new-spec');
      expect(rebound.status).toBe('bound');
      expect(rebound.version).toBe(boundForSpectator.version + 1);
      expect(() =>
        left.rebindClub({
          clubId: 'club-new-spec',
          bindingOrigin: 'admin_assign',
          now,
        }),
      ).toThrow();

      // Staff usando enterSpectatorMode mantém status 'staff'
      const admin = new FederationMember({
        federationId: 'fed-1',
        userId: 'u-admin-spec',
        role: FederationMemberRole.ADMIN,
        status: 'staff',
        joinedAt: now,
      });
      expect(admin.enterSpectatorMode({ now }).status).toBe('staff');

      // Invariantes estritos A12-12: waitlist exige posição >= 1, fora de waitlist proíbe posição, spectator exclusivo de member, version >= 1
      expect(
        () =>
          new FederationMember({
            federationId: 'fed-1',
            userId: 'u-bad-wl',
            role: FederationMemberRole.MEMBER,
            status: 'waitlist',
            waitlistPosition: null,
          }),
      ).toThrow(/waitlistPosition/i);

      expect(
        () =>
          new FederationMember({
            federationId: 'fed-1',
            userId: 'u-bad-pos',
            role: FederationMemberRole.MEMBER,
            status: 'unassigned',
            waitlistPosition: 1,
          }),
      ).toThrow(/waitlistPosition/i);

      expect(
        () =>
          new FederationMember({
            federationId: 'fed-1',
            userId: 'u-bad-spec',
            role: FederationMemberRole.ADMIN,
            status: 'spectator',
          }),
      ).toThrow(/spectator/i);

      expect(
        () =>
          new FederationMember({
            federationId: 'fed-1',
            userId: 'u-bad-origin',
            role: FederationMemberRole.MEMBER,
            status: 'unassigned',
            bindingOrigin: 'self_pick',
          }),
      ).toThrow(/bindingOrigin/i);

      expect(
        () =>
          new FederationMember({
            federationId: 'fed-1',
            userId: 'u-bad-ver',
            role: FederationMemberRole.MEMBER,
            status: 'unassigned',
            version: 0,
          }),
      ).toThrow(/Versão/i);
    });
  });

  describe('FederationJoinRequest (FED-MEM-12)', () => {
    it('valida limites de mensagem e transições approve / reject / cancel', () => {
      const req = new FederationJoinRequest({
        federationId: 'fed-1',
        userId: 'u-1',
        message: 'Quero jogar a liga',
        createdAt: now,
      });

      const approved = req.approve({ reviewedByUserId: 'admin-1', now });
      expect(approved.status).toBe('approved');
      expect(approved.reviewedAt).toEqual(now);
      expect(() =>
        approved.reject({ reviewedByUserId: 'admin-1', now }),
      ).toThrow();

      expect(req.cancel(now).status).toBe('cancelled');
      expect(
        () =>
          new FederationJoinRequest({
            federationId: 'fed-1',
            userId: 'u-1',
            message: 'a'.repeat(241),
          }),
      ).toThrow();
    });
  });

  describe('ClubPreferenceRequest (FED-MEM-04, FED-MEM-12)', () => {
    it('valida máximo de 3 clubes, sem duplicados, presença e transições', () => {
      expect(
        () =>
          new ClubPreferenceRequest({
            federationId: 'fed-1',
            seasonId: 's-1',
            memberId: 'm-1',
            preferredClubIds: [],
            anyAvailableClub: false,
          }),
      ).toThrow();

      expect(
        () =>
          new ClubPreferenceRequest({
            federationId: 'fed-1',
            seasonId: 's-1',
            memberId: 'm-1',
            preferredClubIds: ['c-1', 'c-2', 'c-3', 'c-4'],
            anyAvailableClub: false,
          }),
      ).toThrow();

      expect(
        () =>
          new ClubPreferenceRequest({
            federationId: 'fed-1',
            seasonId: 's-1',
            memberId: 'm-1',
            preferredClubIds: ['c-1', 'c-1'],
            anyAvailableClub: false,
          }),
      ).toThrow();

      const req = new ClubPreferenceRequest({
        federationId: 'fed-1',
        seasonId: 's-1',
        memberId: 'm-1',
        preferredClubIds: ['c-1', 'c-2'],
        anyAvailableClub: false,
        note: 'Prefiro clubes ofensivos',
        createdAt: now,
      });
      const approved = req.approve({
        assignedClubId: 'c-1',
        resolvedByUserId: 'admin-1',
        now,
      });
      expect(approved.status).toBe('approved');
      expect(approved.assignedClubId).toBe('c-1');
      expect(req.reject({ resolvedByUserId: 'admin-1', now }).status).toBe(
        'rejected',
      );
      expect(req.cancel(now).status).toBe('cancelled');
    });
  });

  describe('ClubChangeRequest (FED-MEM-10)', () => {
    it('rejeita troca para o mesmo clube e suporta liberação ou troca', () => {
      expect(
        () =>
          new ClubChangeRequest({
            federationId: 'fed-1',
            seasonId: 's-1',
            memberId: 'm-1',
            currentClubId: 'c-1',
            requestedClubId: 'c-1',
          }),
      ).toThrow();

      const release = new ClubChangeRequest({
        federationId: 'fed-1',
        seasonId: 's-1',
        memberId: 'm-1',
        currentClubId: 'c-1',
        requestedClubId: null,
        createdAt: now,
      });
      expect(release.isReleaseOnly).toBe(true);
      expect(release.approve({ reviewedByUserId: 'admin-1', now }).status).toBe(
        'approved',
      );
      expect(release.reject({ reviewedByUserId: 'admin-1', now }).status).toBe(
        'rejected',
      );
      expect(release.cancel(now).status).toBe('cancelled');
    });
  });

  describe('ClubDrawSession & ClubDrawCheckin (FED-MEM-05, A13-02/03/04/11)', () => {
    const samplePair = {
      order: 1,
      memberId: 'm-1',
      memberName: 'Ana',
      memberUsername: 'ana',
      clubId: 'c-1',
      clubName: 'Arsenal',
      clubAbbreviation: 'ASN',
      divisionId: 'div-1',
      divisionName: 'Série A',
      divisionLevel: 1,
      potLabel: 'Pote 1 • Série A',
    };

    it('FED-MEM-05: valida seed, multi-rodada, drawMode, cancelamento e travamento irreversível com invariantes estritos', () => {
      const session = new ClubDrawSession({
        federationId: 'fed-1',
        seasonId: 's-1',
        roundNumber: 2,
        drawMode: 'division_pots',
        seed: 'CLUBS-2026-01',
        createdAt: now,
      });
      expect(session.roundNumber).toBe(2);
      expect(session.drawMode).toBe('division_pots');
      expect(session.respectDivisions).toBe(true);

      const switchedMode = session.updateDrawMode({
        drawMode: 'random_all',
        now,
      });
      expect(switchedMode.drawMode).toBe('random_all');
      expect(switchedMode.respectDivisions).toBe(false);

      const updated = switchedMode.updateSeed({ seed: 'CLUBS-2026-02', now });
      expect(updated.seed).toBe('CLUBS-2026-02');

      // A13-11: lock rejeita pairs vazio e executedByUserId ausente
      expect(() =>
        updated.lock({
          fingerprint: 'AAAA-BBBB-CCCC',
          pairs: [],
          executedByUserId: 'admin-1',
          now,
        }),
      ).toThrow(/ao menos 1 par/i);

      expect(() =>
        updated.lock({
          fingerprint: 'AAAA-BBBB-CCCC',
          pairs: [samplePair],
          executedByUserId: '   ',
          now,
        }),
      ).toThrow(/executedByUserId/i);

      // Cancelamento permitido em lobby, proibido após lock ou cancelamento
      const cancelled = updated.cancel({ now });
      expect(cancelled.status).toBe('cancelled');
      expect(() => cancelled.cancel({ now })).toThrow();

      // Lock válido com seed SHA-256 (64 chars), serverNonce e excedentes
      const locked = updated.lock({
        seed: 'a'.repeat(64),
        serverNonce: '0123456789abcdef0123456789abcdef',
        fingerprint: 'AAAA-BBBB-CCCC',
        pairs: [samplePair],
        unassignedClubIds: ['c-2'],
        unassignedMemberIds: ['m-2'],
        executedByUserId: 'admin-1',
        now,
      });
      expect(locked.status).toBe('locked');
      expect(locked.seed).toHaveLength(64);
      expect(locked.serverNonce).toBe('0123456789abcdef0123456789abcdef');
      expect(locked.unassignedClubIds).toEqual(['c-2']);
      expect(locked.unassignedMemberIds).toEqual(['m-2']);
      expect(() => locked.updateSeed({ seed: 'CLUBS-2026-03', now })).toThrow();
      expect(() => locked.cancel({ now })).toThrow();

      // A13-11: lobby não pode carregar fingerprint, serverNonce ou pares
      expect(
        () =>
          new ClubDrawSession({
            federationId: 'fed-1',
            seasonId: 's-1',
            seed: 'CLUBS-2026-01',
            status: 'lobby',
            fingerprint: 'AAAA-BBBB-CCCC',
          }),
      ).toThrow();

      expect(
        () =>
          new ClubDrawSession({
            federationId: 'fed-1',
            seasonId: 's-1',
            seed: 'CLUBS-2026-01',
            status: 'lobby',
            serverNonce: '0123456789abcdef',
          }),
      ).toThrow();

      expect(
        () =>
          new ClubDrawSession({
            federationId: 'fed-1',
            seasonId: 's-1',
            roundNumber: 0,
            seed: 'CLUBS-2026-01',
          }),
      ).toThrow(/roundNumber/i);

      // Contradição drawMode <-> respectDivisions e serverNonce só com espaços devem ser rejeitados
      expect(
        () =>
          new ClubDrawSession({
            federationId: 'fed-1',
            seasonId: 's-1',
            drawMode: 'top_down_divisions',
            respectDivisions: false,
            seed: 'CLUBS-2026-01',
          }),
      ).toThrow(/contradiz/i);

      expect(
        () =>
          new ClubDrawSession({
            federationId: 'fed-1',
            seasonId: 's-1',
            drawMode: 'random_all',
            respectDivisions: true,
            seed: 'CLUBS-2026-01',
          }),
      ).toThrow(/contradiz/i);

      expect(
        () =>
          new ClubDrawSession({
            federationId: 'fed-1',
            seasonId: 's-1',
            seed: 'CLUBS-2026-01',
            serverNonce: '   ',
          }),
      ).toThrow(/serverNonce/i);

      // ClubDrawCheckin suporta potDivisionId nullable e imutável via withPotDivision
      const checkin = new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: session.id,
        memberId: 'm-1',
        potDivisionId: 'div-1',
        checkedInAt: now,
      });
      expect(checkin.memberId).toBe('m-1');
      expect(checkin.potDivisionId).toBe('div-1');
      expect(checkin.withPotDivision(null).potDivisionId).toBeNull();
    });
  });
});
