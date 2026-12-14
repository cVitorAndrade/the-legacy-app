import { ClubChangeRequest } from 'src/modules/federation/domain/entities/club-change-request.entity';
import { ClubDrawCheckin } from 'src/modules/federation/domain/entities/club-draw-checkin.entity';
import { ClubDrawSession } from 'src/modules/federation/domain/entities/club-draw-session.entity';
import { ClubPreferenceRequest } from 'src/modules/federation/domain/entities/club-preference-request.entity';
import { FederationInviteRedemption } from 'src/modules/federation/domain/entities/federation-invite-redemption.entity';
import { FederationJoinRequest } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { PrismaFederationOnboardingMapper } from './prisma-federation-onboarding.mapper';
import { PrismaFederationMapper } from './prisma-federation.mapper';

describe('PrismaFederationOnboardingMapper & InviteRedemptionMapper', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');

  it('round-trip de FederationInviteRedemption e rejeição de papel corrompido', () => {
    const redemption = new FederationInviteRedemption(
      {
        federationId: 'fed-1',
        inviteId: 'inv-1',
        userId: 'u-1',
        memberId: 'm-1',
        assignedClubId: 'c-1',
        assignedRole: FederationMemberRole.MEMBER,
        redeemedAt: now,
      },
      'red-1',
    );
    const raw =
      PrismaFederationMapper.toInviteRedemptionPersistence(redemption);
    const restored = PrismaFederationMapper.toInviteRedemptionDomain({
      ...raw,
      assignedClubId: raw.assignedClubId ?? null,
      redeemedAt: raw.redeemedAt as Date,
    });
    expect(restored.id).toBe('red-1');
    expect(restored.assignedClubId).toBe('c-1');

    expect(() =>
      PrismaFederationMapper.toInviteRedemptionDomain({
        id: 'red-bad',
        federationId: 'fed-1',
        inviteId: 'inv-1',
        userId: 'u-1',
        memberId: 'm-1',
        assignedClubId: null,
        assignedRole: 'corrupted_role',
        redeemedAt: now,
      }),
    ).toThrow();
  });

  it('round-trip de FederationJoinRequest, ClubPreferenceRequest, ClubChangeRequest, ClubDrawSession e ClubDrawCheckin', () => {
    const joinReq = new FederationJoinRequest(
      {
        federationId: 'fed-1',
        userId: 'u-1',
        message: 'Olá',
        createdAt: now,
      },
      'jr-1',
    );
    const joinRaw =
      PrismaFederationOnboardingMapper.toJoinRequestPersistence(joinReq);
    expect(
      PrismaFederationOnboardingMapper.toJoinRequestDomain({
        ...joinRaw,
        message: joinRaw.message ?? null,
        reviewedByUserId: joinRaw.reviewedByUserId ?? null,
        reviewedAt: (joinRaw.reviewedAt as Date | null) ?? null,
        createdAt: joinRaw.createdAt as Date,
        updatedAt: joinRaw.updatedAt as Date,
      }).id,
    ).toBe('jr-1');

    const prefReq = new ClubPreferenceRequest(
      {
        federationId: 'fed-1',
        seasonId: 's-1',
        memberId: 'm-1',
        preferredClubIds: ['c-1', 'c-2'],
        anyAvailableClub: false,
        note: 'Top 2',
        createdAt: now,
      },
      'pr-1',
    );
    const prefRaw =
      PrismaFederationOnboardingMapper.toPreferenceRequestPersistence(prefReq);
    expect(
      PrismaFederationOnboardingMapper.toPreferenceRequestDomain({
        ...prefRaw,
        preferredClubIds: prefRaw.preferredClubIds as string[],
        anyAvailableClub: Boolean(prefRaw.anyAvailableClub),
        note: prefRaw.note ?? null,
        assignedClubId: prefRaw.assignedClubId ?? null,
        resolvedByUserId: prefRaw.resolvedByUserId ?? null,
        resolvedAt: (prefRaw.resolvedAt as Date | null) ?? null,
        createdAt: prefRaw.createdAt as Date,
        updatedAt: prefRaw.updatedAt as Date,
      }).preferredClubIds,
    ).toEqual(['c-1', 'c-2']);

    const changeReq = new ClubChangeRequest(
      {
        federationId: 'fed-1',
        seasonId: 's-1',
        memberId: 'm-1',
        currentClubId: 'c-1',
        requestedClubId: 'c-2',
        reason: 'Mudança',
        createdAt: now,
      },
      'cr-1',
    );
    const changeRaw =
      PrismaFederationOnboardingMapper.toChangeRequestPersistence(changeReq);
    expect(
      PrismaFederationOnboardingMapper.toChangeRequestDomain({
        ...changeRaw,
        requestedClubId: changeRaw.requestedClubId ?? null,
        reason: changeRaw.reason ?? null,
        reviewedByUserId: changeRaw.reviewedByUserId ?? null,
        reviewedAt: (changeRaw.reviewedAt as Date | null) ?? null,
        createdAt: changeRaw.createdAt as Date,
        updatedAt: changeRaw.updatedAt as Date,
      }).requestedClubId,
    ).toBe('c-2');

    const drawSession = new ClubDrawSession(
      {
        federationId: 'fed-1',
        seasonId: 's-1',
        seed: 'CLUBS-2026-01',
        status: 'locked',
        fingerprint: 'AAAA-BBBB-CCCC',
        pairs: [
          {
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
          },
        ],
        executedByUserId: 'admin-1',
        executedAt: now,
        createdAt: now,
      },
      'ds-1',
    );
    const drawRaw =
      PrismaFederationOnboardingMapper.toDrawSessionPersistence(drawSession);
    expect(
      PrismaFederationOnboardingMapper.toDrawSessionDomain({
        ...drawRaw,
        fingerprint: drawRaw.fingerprint ?? null,
        respectDivisions: Boolean(drawRaw.respectDivisions),
        pairsJson: drawRaw.pairsJson as never,
        executedByUserId: drawRaw.executedByUserId ?? null,
        executedAt: (drawRaw.executedAt as Date | null) ?? null,
        createdAt: drawRaw.createdAt as Date,
        updatedAt: drawRaw.updatedAt as Date,
      }).pairs,
    ).toHaveLength(1);

    const checkin = new ClubDrawCheckin(
      {
        federationId: 'fed-1',
        sessionId: 'ds-1',
        memberId: 'm-1',
        checkedInAt: now,
      },
      'chk-1',
    );
    const checkinRaw =
      PrismaFederationOnboardingMapper.toDrawCheckinPersistence(checkin);
    expect(
      PrismaFederationOnboardingMapper.toDrawCheckinDomain({
        ...checkinRaw,
        checkedInAt: checkinRaw.checkedInAt as Date,
      }).id,
    ).toBe('chk-1');
  });

  it('rejeita registros corrompidos no banco (status inválido ou pairsJson malformado)', () => {
    expect(() =>
      PrismaFederationOnboardingMapper.toDrawSessionDomain({
        id: 'ds-bad',
        federationId: 'fed-1',
        seasonId: 's-1',
        seed: 'SEED-1',
        fingerprint: null,
        respectDivisions: true,
        status: 'lobby',
        pairsJson: { not: 'an-array' },
        executedByUserId: null,
        executedAt: null,
        createdAt: now,
        updatedAt: now,
      }),
    ).toThrow();
  });
});
