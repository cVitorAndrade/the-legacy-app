import 'reflect-metadata';
import { DraftInvalidStateError } from 'src/modules/draft/application/errors/draft.errors';
import { DraftRoomOrchestratorService } from 'src/modules/draft/application/services/draft-room-orchestrator.service';
import type { FederationAccessContext } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { FEDERATION_ROLES_KEY } from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import { FederationDraftController } from './federation-draft.controller';

describe('FederationDraftController (DRF-AUT-01, PLT-TEN-03, AUC-BID-05)', () => {
  const access: FederationAccessContext = {
    federationId: 'fed-1',
    memberId: 'm-1',
    userId: 'u-1',
    role: FederationMemberRole.OWNER,
    memberStatus: 'bound',
    clubId: 'club-1',
  };
  const user: AuthenticatedUser = {
    id: 'u-1',
    email: 'owner@test.local',
    name: 'Dono',
    username: 'dono',
    role: 'USER',
    sessionId: 's-1',
  };

  it('DRF-AUT-01: aplica @FederationRoles(OWNER, ADMIN) nas 8 rotas administrativas de controle da sala', () => {
    const adminMethods: Array<keyof FederationDraftController> = [
      'changeLobbyMode',
      'startDraftRoom',
      'pauseDraftRoom',
      'resumeDraftRoom',
      'settleAuctionLot',
      'resolveTimeout',
      'rerollBalanced',
      'finalizeDraft',
    ];

    for (const methodName of adminMethods) {
      const handler = FederationDraftController.prototype[methodName];
      const roles = Reflect.getMetadata(FEDERATION_ROLES_KEY, handler) as
        | FederationMemberRole[]
        | undefined;
      expect(roles).toEqual([
        FederationMemberRole.OWNER,
        FederationMemberRole.ADMIN,
      ]);
    }
  });

  it('seguranca-de-aplicacao (A14-12): aplica @Throttle explícito em todas as 15 rotas HTTP de FederationDraftController', () => {
    const allMethods: Array<keyof FederationDraftController> = [
      'getDraftRoom',
      'listDraftEvents',
      'dryRunAction',
      'changeLobbyMode',
      'startDraftRoom',
      'pauseDraftRoom',
      'resumeDraftRoom',
      'submitDraftPick',
      'nominateAuctionPlayer',
      'placeAuctionBid',
      'settleAuctionLot',
      'resolveTimeout',
      'rerollBalanced',
      'finalizeDraft',
      'updateShortlist',
    ];

    for (const methodName of allMethods) {
      const handler = FederationDraftController.prototype[methodName];
      const metadataKeys = Reflect.getMetadataKeys(handler) as unknown[];
      const limitKey = metadataKeys.find(
        (key): key is string =>
          typeof key === 'string' && key.includes('THROTTLER:LIMIT'),
      );
      expect(limitKey).toBeDefined();
      const limit = Reflect.getMetadata(limitKey ?? '', handler) as number;
      expect(limit).toBeGreaterThan(0);
    }
  });

  it('exige Idempotency-Key válido (4..160 chars) e delega corretamente ao orquestrador usando federationId do contexto', async () => {
    const submitDraftPick = jest.fn().mockResolvedValue({ ok: true });
    const resolveTurnTimeout = jest.fn().mockResolvedValue({ ok: true });
    const settleAuctionLot = jest.fn().mockResolvedValue({ ok: true });
    const orchestrator = {
      submitDraftPick,
      resolveTurnTimeout,
      settleAuctionLot,
    } as unknown as DraftRoomOrchestratorService;

    const controller = new FederationDraftController(orchestrator);

    await expect(
      controller.submitDraftPick(
        access,
        user,
        { playerId: 'p-1' },
        undefined,
        '127.0.0.1',
      ),
    ).rejects.toThrow(DraftInvalidStateError);

    await expect(
      controller.submitDraftPick(
        access,
        user,
        { playerId: 'p-1' },
        'ab', // < 4 chars
        '127.0.0.1',
      ),
    ).rejects.toThrow(DraftInvalidStateError);

    await controller.submitDraftPick(
      access,
      user,
      { playerId: 'p-1', clubId: 'club-1' },
      'valid-idemp-key',
      '127.0.0.1',
    );
    expect(submitDraftPick).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        actorUserId: 'u-1',
        playerId: 'p-1',
        idempotencyKey: 'valid-idemp-key',
      }),
    );

    await controller.resolveTimeout(
      access,
      user,
      { forceAutoPick: true, expectedSlotIndex: 3, expectedLotId: 'lot-9' },
      '127.0.0.1',
    );
    expect(resolveTurnTimeout).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        forceAutoPick: true,
        expectedSlotIndex: 3,
        expectedLotId: 'lot-9',
      }),
    );

    await controller.settleAuctionLot(
      access,
      user,
      { expectedLotId: 'lot-9' },
      '127.0.0.1',
    );
    expect(settleAuctionLot).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        expectedLotId: 'lot-9',
      }),
    );
  });
});
