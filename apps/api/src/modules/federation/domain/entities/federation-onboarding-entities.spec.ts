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

    it('gerencia fila de espera FIFO (enterWaitlist / leaveWaitlist)', () => {
      const member = new FederationMember({
        federationId: 'fed-1',
        userId: 'u-2',
        role: FederationMemberRole.MEMBER,
        status: 'unassigned',
        joinedAt: now,
      });

      const waiting = member.enterWaitlist({ position: 3, now });
      expect(waiting.status).toBe('waitlist');
      expect(waiting.waitlistPosition).toBe(3);

      const left = waiting.leaveWaitlist({ now });
      expect(left.status).toBe('unassigned');
      expect(left.waitlistPosition).toBeNull();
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

  describe('ClubDrawSession & ClubDrawCheckin (FED-MEM-05)', () => {
    it('valida seed, atualização e travamento irreversível', () => {
      const session = new ClubDrawSession({
        federationId: 'fed-1',
        seasonId: 's-1',
        seed: 'CLUBS-2026-01',
        createdAt: now,
      });
      const updated = session.updateSeed({ seed: 'CLUBS-2026-02', now });
      expect(updated.seed).toBe('CLUBS-2026-02');

      const locked = updated.lock({
        fingerprint: 'AAAA-BBBB-CCCC',
        pairs: [],
        executedByUserId: 'admin-1',
        now,
      });
      expect(locked.status).toBe('locked');
      expect(() => locked.updateSeed({ seed: 'CLUBS-2026-03', now })).toThrow();

      const checkin = new ClubDrawCheckin({
        federationId: 'fed-1',
        sessionId: session.id,
        memberId: 'm-1',
        checkedInAt: now,
      });
      expect(checkin.memberId).toBe('m-1');
    });
  });
});
