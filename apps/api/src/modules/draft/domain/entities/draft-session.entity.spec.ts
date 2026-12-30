import type { DraftRoomConfigSnapshot } from '@repo/draft-core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  canUserActForDraftClub,
  canUserControlDraftRoom,
} from '../enums/draft.enum';
import { DraftSession } from './draft-session.entity';

const NOW = new Date('2026-12-15T12:00:00.000Z');

function makeConfigSnapshot(): DraftRoomConfigSnapshot {
  return {
    configVersion: 1,
    engineVersion: '1.0.0',
    federationId: 'fed-1',
    draftMode: 'snake',
    seed: 'LEGACY-2026-01',
    clubOrderMode: 'random_seed',
    divisionPriority: 'lower_first',
    positionCounts: {
      goalkeepers: 1,
      defenders: 4,
      midfielders: 4,
      forwards: 2,
    },
    overallRules: [],
    balanceOvrEnabled: true,
    maxOvrSpreadTenths: 15,
    pickTimerSeconds: 60,
    timeoutPolicy: 'auto_pick_best_fit',
    surplusPolicy: 'free_agents',
    allowPostDeployReroll: true,
    maxPostDeployRerolls: 2,
    currencySymbol: '€',
    openingBidByOvrReference: true,
    minBidIncrement: 500_000,
    minReservePerRemainingSlot: 1_000_000,
    auctionLotTimerSeconds: 45,
    auctionAntiSnipingWindowSec: 10,
    auctionAntiSnipingExtensionSec: 15,
    snapshotFingerprint: 'fp-1',
  };
}

function makeLobbySession(): DraftSession {
  return new DraftSession(
    {
      federationId: 'fed-1',
      seasonId: 'season-1',
      kind: 'initial',
      mode: 'snake',
      status: 'lobby',
      allowVacantClubs: false,
      configVersion: 1,
      configSnapshot: makeConfigSnapshot(),
      snapshotFingerprint: 'fp-1',
      clubOrder: ['club-1', 'club-2'],
      schedule: [
        {
          slotIndex: 0,
          overallPickNumber: 1,
          roundNumber: 1,
          pickInRound: 1,
          clubId: 'club-1',
          requiredCategory: null,
          status: 'pending',
          pickId: null,
        },
      ],
      currentSlotIndex: 0,
      turnStartedAt: null,
      turnEndsAt: null,
      pausedRemainingMs: null,
      rerollCount: 0,
      balancedPreview: null,
      sequence: 1,
      version: 1,
      startedAt: null,
      completedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    },
    'sess-1',
  );
}

describe('DraftSession & Draft Permissions (DRF-CFG-01, DRF-AUT-01)', () => {
  it('DRF-CFG-01: permite trocar modo no lobby e bloqueia mutação da config após start()', () => {
    const session = makeLobbySession();
    const nextCfg = {
      ...makeConfigSnapshot(),
      draftMode: 'opening_auction' as const,
    };

    const seqMode = session.changeLobbyMode({
      mode: 'opening_auction',
      configSnapshot: nextCfg,
      snapshotFingerprint: 'fp-2',
      schedule: session.schedule,
      updatedAt: NOW,
    });
    expect(seqMode).toBe(2);
    expect(session.mode).toBe('opening_auction');
    expect(session.configVersion).toBe(2);

    const seqStart = session.start({
      allowVacantClubs: true,
      configSnapshot: session.configSnapshot,
      snapshotFingerprint: session.snapshotFingerprint,
      clubOrder: session.clubOrder,
      schedule: session.schedule,
      currentSlotIndex: 0,
      turnStartedAt: NOW,
      turnEndsAt: new Date(NOW.getTime() + 60_000),
      balancedPreview: null,
      startedAt: NOW,
    });
    expect(seqStart).toBe(3);
    expect(session.status).toBe('live');
    expect(session.allowVacantClubs).toBe(true);

    // Após live -> trocar modo é bloqueado (DRF-CFG-01)
    expect(() =>
      session.changeLobbyMode({
        mode: 'snake',
        configSnapshot: makeConfigSnapshot(),
        snapshotFingerprint: 'fp-3',
        schedule: session.schedule,
        updatedAt: NOW,
      }),
    ).toThrow(DomainError);

    // Pause -> Resume -> Complete
    session.pause({ remainingMs: 42_000, pausedAt: NOW });
    expect(session.status).toBe('paused');
    expect(session.pausedRemainingMs).toBe(42_000);

    session.resume({
      turnStartedAt: NOW,
      turnEndsAt: new Date(NOW.getTime() + 42_000),
      resumedAt: NOW,
    });
    expect(session.status).toBe('live');

    session.complete({ completedAt: NOW });
    expect(session.status).toBe('completed');
    expect(session.completedAt).toBe(NOW);
  });

  it('DRF-AUT-01: commissioner é somente leitura nos controles de sala e só opera o próprio clube', () => {
    expect(canUserControlDraftRoom(FederationMemberRole.OWNER)).toBe(true);
    expect(canUserControlDraftRoom(FederationMemberRole.ADMIN)).toBe(true);
    expect(canUserControlDraftRoom(FederationMemberRole.COMMISSIONER)).toBe(
      false,
    );
    expect(canUserControlDraftRoom(FederationMemberRole.MEMBER)).toBe(false);

    expect(
      canUserActForDraftClub({
        actorRole: FederationMemberRole.ADMIN,
        actorClubId: null,
        targetClubId: 'club-vacant',
        targetClubIsVacant: true,
        allowVacantClubs: true,
      }),
    ).toBe(true);
    // Admin/Owner NÃO opera clube vago sem allowVacantClubs nem clube ocupado de outro técnico
    expect(
      canUserActForDraftClub({
        actorRole: FederationMemberRole.ADMIN,
        actorClubId: null,
        targetClubId: 'club-vacant',
        targetClubIsVacant: true,
        allowVacantClubs: false,
      }),
    ).toBe(false);
    expect(
      canUserActForDraftClub({
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        targetClubId: 'club-occupied',
        targetClubIsVacant: false,
        allowVacantClubs: true,
      }),
    ).toBe(false);
    expect(
      canUserActForDraftClub({
        actorRole: FederationMemberRole.COMMISSIONER,
        actorClubId: 'club-1',
        targetClubId: 'club-1',
      }),
    ).toBe(true);
    expect(
      canUserActForDraftClub({
        actorRole: FederationMemberRole.COMMISSIONER,
        actorClubId: 'club-1',
        targetClubId: 'club-2',
      }),
    ).toBe(false);
    expect(
      canUserActForDraftClub({
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-2',
        targetClubId: 'club-1',
      }),
    ).toBe(false);
  });

  it('rejeita invariantes inválidos no construtor', () => {
    expect(
      () =>
        new DraftSession(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            kind: 'initial',
            mode: 'snake',
            status: 'lobby',
            allowVacantClubs: false,
            configVersion: 0,
            configSnapshot: makeConfigSnapshot(),
            snapshotFingerprint: 'fp-1',
            clubOrder: [],
            schedule: [],
            currentSlotIndex: 0,
            turnStartedAt: null,
            turnEndsAt: null,
            pausedRemainingMs: null,
            rerollCount: 0,
            balancedPreview: null,
            sequence: 0,
            version: 1,
            startedAt: null,
            completedAt: null,
            createdAt: NOW,
            updatedAt: NOW,
          },
          'sess-bad',
        ),
    ).toThrow(DomainError);
    // Rejeita serverNonce vazio ou apenas espaços (DRF-CFG-01, A14-05)
    expect(
      () =>
        new DraftSession(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            kind: 'initial',
            mode: 'snake',
            status: 'lobby',
            allowVacantClubs: false,
            configVersion: 1,
            configSnapshot: makeConfigSnapshot(),
            snapshotFingerprint: 'fp-1',
            serverNonce: '   ',
            clubOrder: ['club-1'],
            schedule: [],
            currentSlotIndex: 0,
            turnStartedAt: null,
            turnEndsAt: null,
            pausedRemainingMs: null,
            rerollCount: 0,
            balancedPreview: null,
            sequence: 0,
            version: 1,
            startedAt: null,
            completedAt: null,
            createdAt: NOW,
            updatedAt: NOW,
          },
          'sess-bad-nonce',
        ),
    ).toThrow(DomainError);

    const withNonce = new DraftSession(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        kind: 'initial',
        mode: 'balanced_auto',
        status: 'lobby',
        allowVacantClubs: false,
        configVersion: 1,
        configSnapshot: makeConfigSnapshot(),
        snapshotFingerprint: 'fp-1',
        serverNonce: '  nonce-hex-abc  ',
        clubOrder: ['club-1'],
        schedule: [],
        currentSlotIndex: 0,
        turnStartedAt: null,
        turnEndsAt: null,
        pausedRemainingMs: null,
        rerollCount: 0,
        balancedPreview: null,
        sequence: 1,
        version: 1,
        startedAt: null,
        completedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      },
      'sess-nonce',
    );
    expect(withNonce.serverNonce).toBe('nonce-hex-abc');
    expect(makeLobbySession().serverNonce).toBeNull();
  });

  it('DRF-CFG-01 / T01-05 / A14-02 / A14-05 / A14-14: updateLobbyConfig só no lobby, pause bloqueado em balanced_auto e applyBalancedReroll atualiza serverNonce + clubOrder', () => {
    const lobby = makeLobbySession();
    const updatedSeq = lobby.updateLobbyConfig({
      configSnapshot: {
        ...makeConfigSnapshot(),
        fixedOpeningBid: 2_000_000,
      },
      snapshotFingerprint: 'fp-updated',
      updatedAt: NOW,
    });
    expect(updatedSeq).toBe(2);
    expect(lobby.configVersion).toBe(2);
    expect(lobby.configSnapshot.fixedOpeningBid).toBe(2_000_000);

    // balanced_auto live: proíbe pause() e exige serverNonce em applyBalancedReroll atualizando clubOrder
    const balanced = makeLobbySession();
    balanced.changeLobbyMode({
      mode: 'balanced_auto',
      configSnapshot: { ...makeConfigSnapshot(), draftMode: 'balanced_auto' },
      snapshotFingerprint: 'fp-bal-1',
      schedule: [],
      updatedAt: NOW,
    });
    balanced.start({
      allowVacantClubs: false,
      configSnapshot: balanced.configSnapshot,
      snapshotFingerprint: 'fp-bal-1',
      serverNonce: 'nonce-init-1234',
      clubOrder: ['club-1', 'club-2'],
      schedule: [],
      currentSlotIndex: 0,
      turnStartedAt: null,
      turnEndsAt: null,
      balancedPreview: null,
      startedAt: NOW,
    });
    expect(balanced.serverNonce).toBe('nonce-init-1234');

    // A14-14: pause em balanced_auto lança DRAFT_PAUSE_UNSUPPORTED_MODE
    expect(() =>
      balanced.pause({ remainingMs: 10_000, pausedAt: NOW }),
    ).toThrow(DomainError);

    // A14-02: updateLobbyConfig após start() é bloqueado
    expect(() =>
      balanced.updateLobbyConfig({
        configSnapshot: balanced.configSnapshot,
        snapshotFingerprint: 'fp-nope',
        updatedAt: NOW,
      }),
    ).toThrow(DomainError);

    // A14-05 + T01-05: applyBalancedReroll atualiza serverNonce e clubOrder com orderedClubIds
    const rerollSeq = balanced.applyBalancedReroll({
      nextSeed: 'BAL-ABCDEF',
      nextFingerprint: 'fp-bal-2',
      serverNonce: 'nonce-reroll-5678',
      preview: {
        engineVersion: '1.0.0',
        configVersion: 3,
        isDryRun: true,
        snapshotFingerprint: 'fp-bal-2',
        seed: 'BAL-ABCDEF',
        orderedClubIds: ['club-2', 'club-1'],
        clubResults: [],
        surplusPlayers: [],
        metrics: {
          overallAverageOvr: 80,
          highestClubAvgOvr: 80,
          lowestClubAvgOvr: 80,
          ovrSpread: 0,
          totalAssignedPlayers: 0,
          totalPreAllocatedUsed: 0,
          totalDrawnPlayers: 0,
          surplusCount: 0,
          duplicatePlayersCount: 0,
          swapsPerformed: 0,
          clubsMeetingAllRules: 2,
          totalClubs: 2,
        },
        ruleAudits: [],
        isFullyCompliant: true,
        hasHardRuleFailures: false,
      },
      updatedAt: NOW,
    });
    expect(rerollSeq).toBe(4);
    expect(balanced.serverNonce).toBe('nonce-reroll-5678');
    expect(balanced.clubOrder).toEqual(['club-2', 'club-1']);

    // A14-14: complete() com schedule=[] avança sequence em apenas +1 (sem gap)
    const completeSeq = balanced.complete({
      schedule: [],
      currentSlotIndex: 0,
      completedAt: NOW,
    });
    expect(completeSeq).toBe(5);
    expect(balanced.status).toBe('completed');
    expect(balanced.schedule).toEqual([]);
  });
});
