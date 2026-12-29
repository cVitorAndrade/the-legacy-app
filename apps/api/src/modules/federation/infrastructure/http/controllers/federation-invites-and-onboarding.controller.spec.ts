import { ParseUUIDPipe } from '@nestjs/common';
import { GUARDS_METADATA, ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { THROTTLER_LIMIT } from '@nestjs/throttler/dist/throttler.constants';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { FEDERATION_ROLES_KEY } from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import { FederationRoleGuard } from 'src/shared/infrastructure/http/guards/federation-role.guard';
import {
  FederationInvitesController,
  InvitesController,
} from './federation-invites.controller';
import { FederationOnboardingController } from './federation-onboarding.controller';

describe('FederationInvitesController, InvitesController & FederationOnboardingController', () => {
  const reflector = new Reflector();

  const getMethod = (
    proto: object,
    methodName: string,
  ): ((...args: never[]) => unknown) => {
    const descriptor = Object.getOwnPropertyDescriptor(proto, methodName);
    return descriptor?.value as (...args: never[]) => unknown;
  };

  it('PLT-TEN-01, FED-INV-03 (A12-01) & A13-14: restringe /invites a OWNER/ADMIN (sem COMMISSIONER) e declara @FederationRoles / @RequireFederationMember em todos endpoints', () => {
    // Regra: FED-INV-03 (A12-01) — COMMISSIONER removido de GET /invites
    expect(
      reflector.get(
        FEDERATION_ROLES_KEY,
        getMethod(FederationInvitesController.prototype, 'list'),
      ),
    ).toEqual([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);

    expect(
      reflector.get(
        FEDERATION_ROLES_KEY,
        getMethod(FederationInvitesController.prototype, 'create'),
      ),
    ).toEqual([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);

    expect(
      reflector.get(
        FEDERATION_ROLES_KEY,
        getMethod(FederationInvitesController.prototype, 'revoke'),
      ),
    ).toEqual([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);

    expect(
      reflector.get(
        FEDERATION_ROLES_KEY,
        getMethod(FederationInvitesController.prototype, 'rotate'),
      ),
    ).toEqual([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);

    // Endpoints administrativos de onboarding e club_draw
    for (const methodName of [
      'listJoinRequests',
      'reviewJoinRequest',
      'reviewClubPreference',
      'assignClubToMember',
      'openClubDrawRound',
      'updateClubDrawMode',
      'setClubDrawParticipantCheckin',
      'setClubDrawParticipantPot',
      'lockClubDraw',
      'reviewClubChangeRequest',
      'unassignMemberClub',
    ]) {
      expect(
        reflector.get(
          FEDERATION_ROLES_KEY,
          getMethod(FederationOnboardingController.prototype, methodName),
        ),
      ).toEqual([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);
    }

    // Endpoints de membro comum (@RequireFederationMember() -> UseGuards(FederationRoleGuard) sem restrição de roles)
    for (const methodName of [
      'claimClub',
      'enterWithoutClub',
      'submitClubPreference',
      'cancelMyClubPreference',
      'toggleClubDrawCheckin',
      'joinWaitlist',
      'leaveWaitlist',
      'submitClubChangeRequest',
      'cancelMyClubChangeRequest',
    ]) {
      const handler = getMethod(
        FederationOnboardingController.prototype,
        methodName,
      );
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toEqual(
        expect.arrayContaining([FederationRoleGuard]),
      );
      expect(reflector.get(FEDERATION_ROLES_KEY, handler)).toBeUndefined();
    }
  });

  it('FED-INV-05 (A12-05): configura @Throttle dedicado em /invites/:code, /redeem, /join, /join-requests e /onboarding', () => {
    const throttlerKey = `${THROTTLER_LIMIT}default`;
    expect(
      Reflect.getMetadata(
        throttlerKey,
        getMethod(InvitesController.prototype, 'preview'),
      ),
    ).toBe(30);
    expect(
      Reflect.getMetadata(
        throttlerKey,
        getMethod(InvitesController.prototype, 'redeem'),
      ),
    ).toBe(15);
    expect(
      Reflect.getMetadata(
        throttlerKey,
        getMethod(FederationOnboardingController.prototype, 'joinFederation'),
      ),
    ).toBe(15);
    expect(
      Reflect.getMetadata(
        throttlerKey,
        getMethod(
          FederationOnboardingController.prototype,
          'submitJoinRequest',
        ),
      ),
    ).toBe(10);
    expect(
      Reflect.getMetadata(
        throttlerKey,
        getMethod(
          FederationOnboardingController.prototype,
          'cancelMyJoinRequest',
        ),
      ),
    ).toBe(15);
    expect(
      Reflect.getMetadata(
        throttlerKey,
        getMethod(FederationOnboardingController.prototype, 'getOnboarding'),
      ),
    ).toBe(60);
  });

  it('PLT-TEN-02 / A12-14: aplica ParseUUIDPipe em sub-recursos (inviteId, requestId, clubId, memberId) e omite em federationId', () => {
    type RouteArgEntry = { data?: unknown; pipes?: unknown[] };
    const getParamPipes = (
      controllerClass: object,
      methodName: string,
      paramName: string,
    ): unknown[] => {
      const metadata = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        controllerClass,
        methodName,
      ) as Record<string, RouteArgEntry> | undefined;
      const entry = Object.values(metadata ?? {}).find(
        (item) => item.data === paramName,
      );
      return entry?.pipes ?? [];
    };

    expect(
      getParamPipes(FederationInvitesController, 'revoke', 'inviteId').some(
        (p) => p instanceof ParseUUIDPipe,
      ),
    ).toBe(true);
    expect(
      getParamPipes(FederationInvitesController, 'rotate', 'inviteId').some(
        (p) => p instanceof ParseUUIDPipe,
      ),
    ).toBe(true);

    for (const [methodName, paramName] of [
      ['reviewJoinRequest', 'requestId'],
      ['claimClub', 'clubId'],
      ['reviewClubPreference', 'requestId'],
      ['assignClubToMember', 'memberId'],
      ['setClubDrawParticipantCheckin', 'memberId'],
      ['setClubDrawParticipantPot', 'memberId'],
      ['reviewClubChangeRequest', 'requestId'],
      ['unassignMemberClub', 'memberId'],
    ] as const) {
      expect(
        getParamPipes(
          FederationOnboardingController,
          methodName,
          paramName,
        ).some((p) => p instanceof ParseUUIDPipe),
      ).toBe(true);
    }

    // PLT-TEN-02: federationId sem ParseUUIDPipe nas rotas pré-filiação para não vazar 400 vs 404
    for (const methodName of [
      'joinFederation',
      'submitJoinRequest',
      'cancelMyJoinRequest',
      'getOnboarding',
    ] as const) {
      expect(
        getParamPipes(
          FederationOnboardingController,
          methodName,
          'federationId',
        ),
      ).toEqual([]);
    }
  });

  it('PLT-TEN-03: delega corretamente para use cases de convites e onboarding/club_draw propagando access.federationId e access.role', async () => {
    const listUc = { execute: jest.fn().mockResolvedValue({ invites: [] }) };
    const createUc = { execute: jest.fn().mockResolvedValue({ invite: {} }) };
    const revokeUc = { execute: jest.fn().mockResolvedValue({}) };
    const rotateUc = { execute: jest.fn().mockResolvedValue({}) };
    const invitesCtrl = new FederationInvitesController(
      listUc as never,
      createUc as never,
      revokeUc as never,
      rotateUc as never,
    );

    const access = {
      federationId: 'fed-1',
      memberId: 'mem-1',
      userId: 'usr-1',
      role: FederationMemberRole.OWNER,
      memberStatus: 'staff' as const,
      clubId: null,
    };
    const user = {
      id: 'user-1',
      email: 'owner@test.com',
      name: 'Owner',
      username: 'owner',
      role: 'USER',
    };

    await invitesCtrl.list(access);
    expect(listUc.execute).toHaveBeenCalledWith({
      federationId: 'fed-1',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });

    await invitesCtrl.create(
      access,
      user as never,
      { kind: 'general', label: 'Convite S1' },
      '127.0.0.1',
    );
    expect(createUc.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.OWNER,
        kind: 'general',
        label: 'Convite S1',
      }),
    );

    const previewUc = { execute: jest.fn().mockResolvedValue({}) };
    const redeemUc = { execute: jest.fn().mockResolvedValue({}) };
    const publicInvitesCtrl = new InvitesController(
      previewUc as never,
      redeemUc as never,
    );
    await publicInvitesCtrl.preview('LGCY-ABCD-EFGH', user as never);
    expect(previewUc.execute).toHaveBeenCalledWith({
      rawCode: 'LGCY-ABCD-EFGH',
      viewerUserId: 'user-1',
    });

    await publicInvitesCtrl.redeem(
      'LGCY-ABCD-EFGH',
      user as never,
      '127.0.0.1',
    );
    expect(redeemUc.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        rawCode: 'LGCY-ABCD-EFGH',
        userId: 'user-1',
      }),
    );

    // Onboarding & club_draw novos endpoints
    const manageJoinUc = {
      list: jest.fn().mockResolvedValue({ joinRequests: [] }),
    };
    const manageDrawUc = {
      openNewRound: jest.fn().mockResolvedValue({ roundNumber: 2 }),
      updateDrawMode: jest
        .fn()
        .mockResolvedValue({ drawMode: 'division_pots' }),
      setParticipantCheckinByAdmin: jest
        .fn()
        .mockResolvedValue({ checkedIn: true }),
      setParticipantPotByAdmin: jest
        .fn()
        .mockResolvedValue({ potDivisionId: 'div-1' }),
      lockDraw: jest.fn().mockResolvedValue({ sessionId: 'ds-1' }),
    };
    const onboardingCtrl = new FederationOnboardingController(
      {} as never,
      manageJoinUc as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      manageDrawUc as never,
      {} as never,
    );

    await onboardingCtrl.listJoinRequests(access);
    expect(manageJoinUc.list).toHaveBeenCalledWith({
      federationId: 'fed-1',
      actorRole: FederationMemberRole.OWNER,
    });

    await onboardingCtrl.openClubDrawRound(
      access,
      user as never,
      { drawMode: 'division_pots' },
      '127.0.0.1',
    );
    expect(manageDrawUc.openNewRound).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        drawMode: 'division_pots',
        actorRole: FederationMemberRole.OWNER,
      }),
    );

    await onboardingCtrl.updateClubDrawMode(
      access,
      user as never,
      { drawMode: 'top_down_divisions' },
      '127.0.0.1',
    );
    expect(manageDrawUc.updateDrawMode).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        drawMode: 'top_down_divisions',
      }),
    );

    await onboardingCtrl.setClubDrawParticipantCheckin(
      access,
      user as never,
      'mem-target',
      { checkedIn: true, potDivisionId: 'div-1' },
      '127.0.0.1',
    );
    expect(manageDrawUc.setParticipantCheckinByAdmin).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        targetMemberId: 'mem-target',
        checkedIn: true,
        potDivisionId: 'div-1',
      }),
    );

    await onboardingCtrl.setClubDrawParticipantPot(
      access,
      user as never,
      'mem-target',
      { potDivisionId: null },
      '127.0.0.1',
    );
    expect(manageDrawUc.setParticipantPotByAdmin).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        targetMemberId: 'mem-target',
        potDivisionId: null,
      }),
    );

    await onboardingCtrl.lockClubDraw(
      access,
      user as never,
      { adminTag: 'RODADA-1' },
      '127.0.0.1',
    );
    expect(manageDrawUc.lockDraw).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        adminTag: 'RODADA-1',
        actorRole: FederationMemberRole.OWNER,
      }),
    );
  });
});
