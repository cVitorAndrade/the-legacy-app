import { Reflector } from '@nestjs/core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { FEDERATION_ROLES_KEY } from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import {
  FederationInvitesController,
  InvitesController,
} from './federation-invites.controller';
import { FederationOnboardingController } from './federation-onboarding.controller';

describe('FederationInvitesController, InvitesController & FederationOnboardingController', () => {
  const reflector = new Reflector();

  it('PLT-TEN-01 & PLT-TEN-03: declara papéis corretos via @FederationRoles em cada endpoint administrativo', () => {
    const getMethod = (
      proto: object,
      methodName: string,
    ): ((...args: never[]) => unknown) => {
      const descriptor = Object.getOwnPropertyDescriptor(proto, methodName);
      return descriptor?.value as (...args: never[]) => unknown;
    };

    expect(
      reflector.get(
        FEDERATION_ROLES_KEY,
        getMethod(FederationInvitesController.prototype, 'list'),
      ),
    ).toEqual([
      FederationMemberRole.OWNER,
      FederationMemberRole.ADMIN,
      FederationMemberRole.COMMISSIONER,
    ]);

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
        getMethod(
          FederationOnboardingController.prototype,
          'reviewJoinRequest',
        ),
      ),
    ).toEqual([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);

    expect(
      reflector.get(
        FEDERATION_ROLES_KEY,
        getMethod(FederationOnboardingController.prototype, 'lockClubDraw'),
      ),
    ).toEqual([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);

    expect(
      reflector.get(
        FEDERATION_ROLES_KEY,
        getMethod(
          FederationOnboardingController.prototype,
          'reviewClubChangeRequest',
        ),
      ),
    ).toEqual([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);
  });

  it('delega corretamente para use cases propagando access.federationId e dados do usuário autenticado', async () => {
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
  });
});
