import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { PostLedgerEntriesUseCase } from 'src/modules/finance/application/use-cases/post-ledger-entries/post-ledger-entries.use-case';
import { OutboxRelayService } from 'src/modules/outbox/application/services/outbox-relay.service';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { InitializeClubSquadGamePlansUseCase } from 'src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  PES6_ATTRIBUTE_99_KEYS,
  Pes6Attributes99,
  Pes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { RealtimePublisher } from 'src/shared/application/realtime/protocols/realtime-publisher.protocol';
import { DraftSession } from '../../domain/entities/draft-session.entity';
import {
  DraftAuctionBidPersistedRecord,
  DraftAuctionLotPersistedRecord,
  DraftPickPersistedRecord,
  DraftRoomEventPersistedRecord,
  DraftRoomRepository,
  DraftShortlistPersistedRecord,
} from '../../domain/repositories/draft-room.repository';
import {
  DraftAuctionBudgetInfeasibleError,
  DraftClubActionForbiddenError,
  DraftClubDrawPendingError,
  DraftIdempotencyConflictError,
  DraftRoomControlForbiddenError,
  DraftRuleValidationError,
  DraftVacantClubBidForbiddenError,
  DraftVacantClubsNotAllowedError,
} from '../errors/draft.errors';
import {
  DraftFederationContext,
  DraftFederationContextPort,
  DraftFederationPlayerContext,
} from '../ports/draft-federation-context.port';
import { DraftTimerScheduler } from '../ports/draft-timer-scheduler.port';
import { DraftRoomOrchestratorService } from './draft-room-orchestrator.service';
import { DraftStateAssemblerService } from './draft-state-assembler.service';

function makeAttrs99(): Pes6Attributes99 {
  const out = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) out[key] = 78;
  return out;
}

function makePlayers(): DraftFederationPlayerContext[] {
  const specs: Array<{ pos: Pes6Position; count: number; baseOvr: number }> = [
    { pos: 'GK', count: 4, baseOvr: 84 },
    { pos: 'CB', count: 10, baseOvr: 85 },
    { pos: 'CM', count: 10, baseOvr: 86 },
    { pos: 'CF', count: 6, baseOvr: 92 },
  ];
  const list: DraftFederationPlayerContext[] = [];
  let seq = 1;
  for (const spec of specs) {
    for (let i = 0; i < spec.count; i += 1) {
      list.push({
        id: `p-${seq}`,
        optPlayerId: 100 + seq,
        name: `Atleta ${spec.pos} ${seq}`,
        registeredPosition: spec.pos,
        playablePositions: [spec.pos],
        overall: Math.max(72, spec.baseOvr - i * 2),
        nationality: 'Brazil',
        originalClubName: 'PES FC',
        attributes99: makeAttrs99(),
      });
      seq += 1;
    }
  }
  return list;
}

describe('DraftRoomOrchestratorService (DRF-*, AUC-*, FED-MEM-08, FIN-ESC-01, SQD-TAC-01)', () => {
  let nowMs = new Date('2026-12-15T15:00:00.000Z').getTime();
  const clock: Clock = {
    now: () => new Date(nowMs),
    nowMs: () => nowMs,
  };
  let uuidSeq = 1;
  const random: Random = {
    next: () => 0.5,
    uuid: () => `uuid-${uuidSeq++}`,
    nextInt: () => 0,
    createSeeded: () => ({
      next: () => 0.5,
      nextInt: () => 0,
      shuffle: <T>(items: readonly T[]) => [...items],
    }),
  };

  function createHarness(options?: {
    draftMode?:
      | 'snake'
      | 'position_snake'
      | 'opening_auction'
      | 'balanced_auto';
    club2Vacant?: boolean;
    positionCounts?: {
      goalkeepers: number;
      defenders: number;
      midfielders: number;
      forwards: number;
    };
    ovrReferenceValueEnabled?: boolean;
    clubAssignmentMode?: 'self_pick' | 'admin_assign' | 'club_draw';
    hasLockedClubDrawSession?: boolean;
    clubBudgets?: [bigint, bigint];
    clubOrderMode?: 'manual' | 'random_seed' | 'by_division';
    balanceVisibility?: 'public' | 'club_and_admins';
    salaryCapEnabled?: boolean;
    salaryCapAmount?: number | null;
    salaryCapExceedAction?: 'block_signings' | 'fine' | 'points_deduction';
  }) {
    const players = makePlayers();
    const positionCounts = options?.positionCounts ?? {
      goalkeepers: 1,
      defenders: 4,
      midfielders: 4,
      forwards: 2,
    };

    const [budget1, budget2] = options?.clubBudgets ?? [
      80_000_000n,
      80_000_000n,
    ];
    const balances = new Map<string, bigint>([
      ['club-1', budget1],
      ['club-2', budget2],
    ]);
    const escrows = new Map<string, bigint>([
      ['club-1', 0n],
      ['club-2', 0n],
    ]);

    const context: DraftFederationContext = {
      federation: {
        id: 'fed-1',
        name: 'Liga PES 6',
        slug: 'liga-pes-6',
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        optSnapshotId: null,
        ownerName: 'Dono',
        visibility: 'public',
        status: 'open',
        clubAssignmentMode: options?.clubAssignmentMode ?? 'self_pick',
        hidePreDrawnRoster: false,
      },
      season: {
        id: 'season-1',
        number: 1,
        name: 'Temporada 1',
        status: 'draft',
        setupConfig: {
          positionCounts,
          overallRules: [],
        },
        draftConfig: {
          draftMode: options?.draftMode ?? 'snake',
          executionTiming: 'post_deploy',
          clubOrderMode: options?.clubOrderMode ?? 'manual',
          manualClubOrder: ['club-1', 'club-2'],
          seed: 'LEGACY-TEST-01',
          pickTimerSeconds: 60,
          auctionLotTimerSeconds: 45,
          auctionAntiSnipingWindowSec: 10,
          auctionAntiSnipingExtensionSec: 15,
          minBidIncrement: 500_000,
          minReservePerRemainingSlot: 1_000_000,
          fixedOpeningBid: 1_000_000,
          openingBidOvrPercent: 50,
          openingBidMode:
            options?.ovrReferenceValueEnabled === false
              ? 'fixed'
              : 'ovr_reference_pct',
          openingBidByOvrReference: options?.ovrReferenceValueEnabled !== false,
          allowPostDeployReroll: true,
          maxPostDeployRerolls: 2,
        },
        financesConfig: {
          salariesEnabled: true,
          balanceVisibility: options?.balanceVisibility ?? 'public',
          salaryCapEnabled: options?.salaryCapEnabled ?? false,
          salaryCapAmount: options?.salaryCapAmount ?? null,
          salaryCapExceedAction: options?.salaryCapExceedAction ?? 'fine',
          ovrReferenceValueEnabled: options?.ovrReferenceValueEnabled !== false,
          ovrReferenceValueTiers:
            options?.ovrReferenceValueEnabled === false
              ? []
              : [
                  {
                    id: 'tier-90',
                    minOverall: 90,
                    maxOverall: 99,
                    referenceValue: 20_000_000,
                  },
                  {
                    id: 'tier-80',
                    minOverall: 80,
                    maxOverall: 89,
                    referenceValue: 10_000_000,
                  },
                  {
                    id: 'tier-1',
                    minOverall: 1,
                    maxOverall: 79,
                    referenceValue: 2_000_000,
                  },
                ],
        },
        operationsConfig: {
          windowRegime: 'always_open',
        },
        createdAt: new Date(nowMs),
        updatedAt: new Date(nowMs),
      },
      hasLockedClubDrawSession: options?.hasLockedClubDrawSession ?? false,
      clubs: [
        {
          clubId: 'club-1',
          optClubIndex: 0,
          name: 'Arsenal',
          abbreviation: 'ARS',
          logoUrl: null,
          divisionId: 'div-1',
          divisionName: 'Série A',
          divisionLevel: 1,
          initialBudget: budget1,
          availableBalance: budget1,
          escrowReserved: 0n,
          managerMemberId: 'member-1',
          managerUserId: 'user-1',
          managerName: 'Técnico 1',
          managerUsername: 'tec1',
        },
        {
          clubId: 'club-2',
          optClubIndex: 1,
          name: 'Chelsea',
          abbreviation: 'CHE',
          logoUrl: null,
          divisionId: 'div-1',
          divisionName: 'Série A',
          divisionLevel: 1,
          initialBudget: budget2,
          availableBalance: budget2,
          escrowReserved: 0n,
          managerMemberId: options?.club2Vacant ? null : 'member-2',
          managerUserId: options?.club2Vacant ? null : 'user-2',
          managerName: options?.club2Vacant ? null : 'Técnico 2',
          managerUsername: options?.club2Vacant ? null : 'tec2',
        },
      ],
      players,
      existingClubPlayers: [],
      optFormationsByClubIndex: new Map(),
    };

    let storedSession: DraftSession | null = null;
    const storedPicks: DraftPickPersistedRecord[] = [];
    const storedLots: DraftAuctionLotPersistedRecord[] = [];
    const storedBids: DraftAuctionBidPersistedRecord[] = [];
    const storedShortlists = new Map<string, DraftShortlistPersistedRecord>();
    const storedEvents: DraftRoomEventPersistedRecord[] = [];

    const contextPort: jest.Mocked<DraftFederationContextPort> = {
      resolveActiveSeasonId: jest
        .fn()
        .mockImplementation(
          (params: { federationId: string; seasonId?: string }) => {
            if (params.federationId !== context.federation.id) {
              return Promise.resolve(null);
            }
            if (params.seasonId && params.seasonId !== context.season.id) {
              return Promise.resolve(null);
            }
            return Promise.resolve(context.season.id);
          },
        ),
      loadFederationDraftContext: jest.fn().mockImplementation(() =>
        Promise.resolve({
          ...context,
          clubs: context.clubs.map((c) => ({
            ...c,
            availableBalance: balances.get(c.clubId) ?? c.initialBudget,
            escrowReserved: escrows.get(c.clubId) ?? 0n,
          })),
          existingClubPlayers: [...context.existingClubPlayers],
        }),
      ),
      lockClubFinancialBalancesForUpdate: jest
        .fn()
        .mockImplementation((params: { clubIds: string[] }) => {
          const map = new Map<
            string,
            { clubId: string; availableBalance: bigint; escrowReserved: bigint }
          >();
          for (const clubId of params.clubIds) {
            const club = context.clubs.find((c) => c.clubId === clubId);
            if (!club) continue;
            map.set(clubId, {
              clubId,
              availableBalance: balances.get(clubId) ?? club.initialBudget,
              escrowReserved: escrows.get(clubId) ?? 0n,
            });
          }
          return Promise.resolve(map);
        }),
      assignDraftedPlayerToClub: jest.fn((input) => {
        context.existingClubPlayers.push({
          id: input.id,
          clubId: input.clubId,
          playerId: input.playerId,
          optSlotIndex: context.existingClubPlayers.length,
          shirtNumber: context.existingClubPlayers.length + 1,
          acquiredPrice: input.acquiredPrice,
          salary: input.salary,
          isPreAllocated: input.isPreAllocated,
          createdAt: input.createdAt,
        });
        return Promise.resolve({
          shirtNumber: context.existingClubPlayers.length,
          optSlotIndex: context.existingClubPlayers.length - 1,
        });
      }),
      assignDraftedPlayersBatch: jest.fn((entries) => {
        for (const input of entries) {
          context.existingClubPlayers.push({
            id: input.id,
            clubId: input.clubId,
            playerId: input.playerId,
            optSlotIndex: context.existingClubPlayers.length,
            shirtNumber: context.existingClubPlayers.length + 1,
            acquiredPrice: input.acquiredPrice,
            salary: input.salary,
            isPreAllocated: input.isPreAllocated,
            createdAt: input.createdAt,
          });
        }
        return Promise.resolve();
      }),
      updateLobbyAuctionSettings: jest.fn((input) => {
        context.season.draftConfig = input.nextDraftConfig;
        context.season.financesConfig = input.nextFinancesConfig;
        for (const item of input.clubInitialBudgets) {
          const found = context.clubs.find((c) => c.clubId === item.clubId);
          if (found) found.initialBudget = item.initialBudget;
        }
        return Promise.resolve();
      }),
      activateSeasonIfDraft: jest.fn().mockImplementation(() => {
        context.season.status = 'active';
        return Promise.resolve();
      }),
    };

    const draftRepo: jest.Mocked<DraftRoomRepository> = {
      findSessionBySeasonAndKind: jest
        .fn()
        .mockImplementation(() => Promise.resolve(storedSession)),
      findExpiredLiveSessionsAndLots: jest.fn().mockResolvedValue([]),
      lockSessionForUpdate: jest
        .fn()
        .mockImplementation(() => Promise.resolve(storedSession)),
      createSession: jest.fn((s) => {
        storedSession = s;
        return Promise.resolve();
      }),
      saveSession: jest.fn((s) => {
        storedSession = s;
        return Promise.resolve();
      }),
      findPickByIdempotencyKey: jest.fn(({ federationId, idempotencyKey }) =>
        Promise.resolve(
          storedPicks.find(
            (p) =>
              p.federationId === federationId &&
              p.idempotencyKey === idempotencyKey,
          ) ?? null,
        ),
      ),
      listPicksBySession: jest
        .fn()
        .mockImplementation(({ federationId, sessionId }) =>
          Promise.resolve(
            storedPicks.filter(
              (p) =>
                p.federationId === federationId && p.sessionId === sessionId,
            ),
          ),
        ),
      createPicks: jest.fn((picks) => {
        storedPicks.push(...picks);
        return Promise.resolve();
      }),
      findOpenAuctionLot: jest
        .fn()
        .mockImplementation(() =>
          Promise.resolve(storedLots.find((l) => l.status === 'open') ?? null),
        ),
      findAuctionLotById: jest.fn(({ lotId }) =>
        Promise.resolve(storedLots.find((l) => l.id === lotId) ?? null),
      ),
      lockAuctionLotForUpdate: jest.fn(({ lotId }) =>
        Promise.resolve(storedLots.find((l) => l.id === lotId) ?? null),
      ),
      createAuctionLot: jest.fn((lot) => {
        storedLots.push(lot);
        return Promise.resolve();
      }),
      saveAuctionLot: jest.fn((lot) => {
        const idx = storedLots.findIndex((l) => l.id === lot.id);
        if (idx >= 0) storedLots[idx] = { ...lot };
        return Promise.resolve();
      }),
      findBidByIdempotencyKey: jest.fn(({ federationId, idempotencyKey }) =>
        Promise.resolve(
          storedBids.find(
            (b) =>
              b.federationId === federationId &&
              b.idempotencyKey === idempotencyKey,
          ) ?? null,
        ),
      ),
      listBidsByLot: jest.fn(({ federationId, lotId }) =>
        Promise.resolve(
          storedBids.filter(
            (b) => b.federationId === federationId && b.lotId === lotId,
          ),
        ),
      ),
      createAuctionBid: jest.fn((bid) => {
        storedBids.push(bid);
        return Promise.resolve();
      }),
      listShortlistsBySession: jest
        .fn()
        .mockImplementation(() =>
          Promise.resolve(Array.from(storedShortlists.values())),
        ),
      upsertShortlist: jest.fn((params) => {
        const record: DraftShortlistPersistedRecord = {
          id: params.id,
          federationId: params.federationId,
          sessionId: params.sessionId,
          clubId: params.clubId,
          playerIds: [...params.playerIds],
          updatedByUserId: params.updatedByUserId,
          updatedAt: params.updatedAt,
        };
        storedShortlists.set(params.clubId, record);
        return Promise.resolve(record);
      }),
      removePlayerFromSessionShortlists: jest.fn(({ playerId }) => {
        for (const [clubId, rec] of storedShortlists.entries()) {
          if (rec.playerIds.includes(playerId)) {
            storedShortlists.set(clubId, {
              ...rec,
              playerIds: rec.playerIds.filter((id) => id !== playerId),
            });
          }
        }
        return Promise.resolve();
      }),
      appendRoomEvent: jest.fn((ev) => {
        storedEvents.push(ev);
        return Promise.resolve();
      }),
      listRoomEvents: jest.fn(({ afterSequence }) =>
        Promise.resolve(
          afterSequence !== undefined
            ? storedEvents.filter((e) => e.sequence > afterSequence)
            : [...storedEvents],
        ),
      ),
    };

    const postLedger = {
      execute: jest.fn(
        (req: {
          lines: Array<{
            clubId: string;
            direction: 'credit' | 'debit';
            amount: bigint;
            escrowDelta?: bigint;
            idempotencyKey?: string;
          }>;
        }) => {
          const accountsByClubId = new Map<
            string,
            { availableBalance: bigint; escrowReserved: bigint }
          >();
          for (const line of req.lines) {
            const curBal = balances.get(line.clubId) ?? 0n;
            const curEsc = escrows.get(line.clubId) ?? 0n;
            const signed =
              line.direction === 'credit' ? line.amount : -line.amount;
            const nextBal = curBal + signed;
            const nextEsc = curEsc + (line.escrowDelta ?? 0n);
            balances.set(line.clubId, nextBal);
            escrows.set(line.clubId, nextEsc);
            accountsByClubId.set(line.clubId, {
              availableBalance: nextBal,
              escrowReserved: nextEsc,
            });
          }
          return Promise.resolve({
            idempotentHit: false,
            entries: [],
            accountsByClubId,
          });
        },
      ),
    };
    const initSquadPlans = {
      execute: jest.fn().mockResolvedValue({ createdCount: 2 }),
    };
    const audit = {
      execute: jest
        .fn<Promise<void>, [Record<string, unknown>]>()
        .mockResolvedValue(undefined),
    };
    const outbox = {
      execute: jest.fn<Promise<void>, [unknown]>().mockResolvedValue(undefined),
    };
    const outboxRelay = {
      registerHandler: jest.fn(),
      flushRegistered: jest.fn().mockResolvedValue(1),
    };
    const realtimePublisher = {
      publish: jest.fn(),
      registerBroadcaster: jest.fn(),
      unregisterBroadcaster: jest.fn(),
    };
    const timerScheduler: jest.Mocked<DraftTimerScheduler> = {
      registerHandler: jest.fn(),
      scheduleTurnTimeout: jest.fn().mockResolvedValue(undefined),
      scheduleAuctionLotClose: jest.fn().mockResolvedValue(undefined),
      cancelSessionTimers: jest.fn().mockResolvedValue(undefined),
    };
    const txManager: TransactionManagerService = {
      execute: jest.fn(async <T>(cb: () => Promise<T>) => cb()),
    };

    const assembler = new DraftStateAssemblerService();
    const orchestrator = new DraftRoomOrchestratorService(
      contextPort,
      draftRepo,
      assembler,
      postLedger as unknown as PostLedgerEntriesUseCase,
      initSquadPlans as unknown as InitializeClubSquadGamePlansUseCase,
      audit as unknown as RecordAuditLogUseCase,
      outbox as unknown as EnqueueOutboxEventUseCase,
      outboxRelay as unknown as OutboxRelayService,
      realtimePublisher as unknown as RealtimePublisher,
      timerScheduler,
      txManager,
      clock,
      random,
    );

    return {
      orchestrator,
      context,
      contextPort,
      draftRepo,
      postLedger,
      initSquadPlans,
      audit,
      outbox,
      outboxRelay,
      timerScheduler,
      balances,
      escrows,
      storedPicks,
      storedBids,
    };
  }

  beforeEach(() => {
    uuidSeq = 1;
    nowMs = new Date('2026-12-15T15:00:00.000Z').getTime();
  });

  it('FED-MEM-08 / DRF-AUT-01: GET é puro (sem escrita), commissioner é bloqueado em controles e clubes vagos exigem opt-in explícito', async () => {
    const h = createHarness({ draftMode: 'snake', club2Vacant: true });

    const initial = await h.orchestrator.getDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'user-owner',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(initial.sessionId).toBeNull();
    expect(initial.roomState.status).toBe('lobby');
    expect(initial.vacantClubs).toHaveLength(1);
    expect(h.draftRepo.createSession.mock.calls).toHaveLength(0);

    // Commissioner tentando alterar modo -> 403 DRF-AUT-01
    await expect(
      h.orchestrator.changeLobbyMode({
        federationId: 'fed-1',
        actorUserId: 'comm-1',
        actorName: 'Comissário',
        actorRole: FederationMemberRole.COMMISSIONER,
        actorClubId: null,
        mode: 'opening_auction',
      }),
    ).rejects.toThrow(DraftRoomControlForbiddenError);

    // Iniciar sem permitir clubes vagos -> 422 FED-MEM-08
    await expect(
      h.orchestrator.startDraftRoom({
        federationId: 'fed-1',
        actorUserId: 'user-owner',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        allowVacantClubs: false,
      }),
    ).rejects.toThrow(DraftVacantClubsNotAllowedError);

    // Iniciar permitindo clubes vagos -> abre sala e agenda 1º timer BullMQ pós-commit
    const started = await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'user-owner',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: true,
    });
    expect(started.roomState.status).toBe('live');
    expect(started.allowVacantClubs).toBe(true);
    expect(h.timerScheduler.scheduleTurnTimeout.mock.calls).toHaveLength(1);
    expect(h.outboxRelay.flushRegistered).toHaveBeenCalled();
  });

  it('DRF-VAL-02 / DRF-TMO-01 / FIN-SAL-01: executa pick idempotente, bloqueia rival, prioriza shortlist privada no timeout e mantém shortlist fora do broadcast', async () => {
    const h = createHarness({ draftMode: 'snake' });

    // Shortlist privada do club-1 (não dispara outbox)
    await h.orchestrator.updateShortlist({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerIds: ['p-25'], // CF OVR 92
    });
    expect(h.outbox.execute).not.toHaveBeenCalled();

    // Rival tentando ver shortlist do club-1 no GET -> isolada!
    const rivalView = await h.orchestrator.getDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'user-2',
      actorName: 'Técnico 2',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-2',
    });
    expect(rivalView.roomState.shortlistsByClubId['club-1']).toBeUndefined();

    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });

    // Rival tentando escolher pelo club-1 -> 403
    await expect(
      h.orchestrator.submitDraftPick({
        federationId: 'fed-1',
        actorUserId: 'user-2',
        actorName: 'Técnico 2',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-2',
        clubId: 'club-1',
        playerId: 'p-25',
        idempotencyKey: 'pick-forbid-1',
      }),
    ).rejects.toThrow(DraftClubActionForbiddenError);

    // Timeout do turno 1 -> prioriza shortlist privada p-25 (DRF-TMO-01)
    const afterTimeout = await h.orchestrator.resolveTurnTimeout({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      forceAutoPick: true,
    });
    expect(afterTimeout.roomState.picks).toHaveLength(1);
    expect(afterTimeout.roomState.picks[0]?.playerId).toBe('p-25');
    expect(afterTimeout.roomState.picks[0]?.source).toBe('auto_pick_shortlist');

    // Pick #2 (vez do club-2) + replay idempotente + conflito de idempotência
    const pick2 = await h.orchestrator.submitDraftPick({
      federationId: 'fed-1',
      actorUserId: 'user-2',
      actorName: 'Técnico 2',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-2',
      playerId: 'p-26',
      idempotencyKey: 'pick-club2-1',
    });
    expect(pick2.roomState.picks).toHaveLength(2);
    expect(h.contextPort.assignDraftedPlayerToClub.mock.calls).toHaveLength(2);

    // Replay idempotente devolve estado sem duplicar pick
    const replay = await h.orchestrator.submitDraftPick({
      federationId: 'fed-1',
      actorUserId: 'user-2',
      actorName: 'Técnico 2',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-2',
      playerId: 'p-26',
      idempotencyKey: 'pick-club2-1',
    });
    expect(replay.roomState.picks).toHaveLength(2);

    // Mesma chave com jogador diferente -> 409 DRAFT_IDEMPOTENCY_CONFLICT
    await expect(
      h.orchestrator.submitDraftPick({
        federationId: 'fed-1',
        actorUserId: 'user-2',
        actorName: 'Técnico 2',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-2',
        playerId: 'p-27',
        idempotencyKey: 'pick-club2-1',
      }),
    ).rejects.toThrow(DraftIdempotencyConflictError);

    // Atleta já escolhido -> 422 DraftRuleValidationError
    await expect(
      h.orchestrator.submitDraftPick({
        federationId: 'fed-1',
        actorUserId: 'user-2',
        actorName: 'Técnico 2',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-2',
        playerId: 'p-25',
        idempotencyKey: 'pick-dup-player',
      }),
    ).rejects.toThrow(DraftRuleValidationError);
  });

  it('AUC-BID-01..05 / AUC-SNP-01 / AUC-LIQ-01..02 / FIN-ESC-01: leilão de abertura retém/libera escrow no ledger, aplica anti-sniping e liquida atomicamente', async () => {
    const h = createHarness({ draftMode: 'opening_auction' });

    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });

    // Nomeação de p-25 (CF OVR 92 -> openingBid = 10_000_000)
    const nominated = await h.orchestrator.nominateAuctionPlayer({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'nom-1',
    });
    expect(nominated.roomState.activeAuction).not.toBeNull();
    expect(h.balances.get('club-1')).toBe(70_000_000n);
    expect(h.escrows.get('club-1')).toBe(10_000_000n);
    expect(h.timerScheduler.scheduleAuctionLotClose.mock.calls).toHaveLength(1);

    // Avança o relógio para 3s antes do fim (dentro da janela anti-sniping de 10s)
    const initialEndsAt = nominated.roomState.activeAuction!.endsAtMs;
    nowMs = initialEndsAt - 3_000;

    // Club-2 supera o lance com 11_000_000 -> libera escrow do club-1 e retém do club-2 + estende 15s
    const afterBid = await h.orchestrator.placeAuctionBid({
      federationId: 'fed-1',
      actorUserId: 'user-2',
      actorName: 'Técnico 2',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-2',
      amount: 11_000_000,
      idempotencyKey: 'bid-club2-1',
    });
    expect(afterBid.roomState.activeAuction?.leadingClubId).toBe('club-2');
    expect(afterBid.roomState.activeAuction!.endsAtMs).toBe(nowMs + 15_000);
    expect(h.balances.get('club-1')).toBe(80_000_000n);
    expect(h.escrows.get('club-1')).toBe(0n);
    expect(h.balances.get('club-2')).toBe(69_000_000n);
    expect(h.escrows.get('club-2')).toBe(11_000_000n);
    expect(h.timerScheduler.scheduleAuctionLotClose.mock.calls).toHaveLength(2);

    // Liquida após expiração -> libera escrow do vencedor + debita auction_win + cria ClubPlayer
    nowMs = afterBid.roomState.activeAuction!.endsAtMs + 1_000;
    const settled = await h.orchestrator.settleAuctionLot({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(settled.roomState.activeAuction).toBeNull();
    expect(settled.roomState.picks).toHaveLength(1);
    expect(settled.roomState.picks[0]?.clubId).toBe('club-2');
    expect(settled.roomState.picks[0]?.pricePaid).toBe(11_000_000);
    expect(h.balances.get('club-2')).toBe(69_000_000n);
    expect(h.escrows.get('club-2')).toBe(0n);

    // Regra: FIN-VAL-01 (A14-01) — com tabela OVR desligada, OVR 92 usa piso fixo (1M), nunca 10M hardcoded
    const fixedH = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
    });
    await fixedH.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    const fixedNom = await fixedH.orchestrator.nominateAuctionPlayer({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'nom-fixed-1',
    });
    expect(fixedNom.roomState.activeAuction?.openingBid).toBe(1_000_000);
    expect(fixedH.balances.get('club-1')).toBe(79_000_000n);
    expect(fixedH.escrows.get('club-1')).toBe(1_000_000n);
  });

  it('DRF-CFG-01 / SQD-TAC-01 (A14-05, A14-14, T01-11): balanced_auto usa serverNonce CSPRNG anti-cherry-picking, finalize não gera gap de sequence e cria ClubPlayers + SquadGamePlans 364B', async () => {
    const h = createHarness({ draftMode: 'balanced_auto' });

    const started = await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    expect(started.roomState.balancedSimulation).not.toBeNull();
    expect(started.serverNonce).toMatch(/^[0-9a-f]{32}$/);
    expect(started.roomState.config.seed).toMatch(/^BAL-[0-9A-F]{32}$/);
    expect(started.roomState.config.seed).not.toBe('LEGACY-TEST-01');

    // A14-05: customSeed / seedTag nunca vira seed direta — é combinada ao serverNonce CSPRNG
    const rerolled = await h.orchestrator.rerollBalancedDraft({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      seedTag: 'LEGACY-REROLL-99',
    });
    expect(rerolled.roomState.rerollsUsed).toBe(1);
    expect(rerolled.serverNonce).toMatch(/^[0-9a-f]{32}$/);
    expect(rerolled.roomState.config.seed).toMatch(/^BAL-[0-9A-F]{32}$/);
    expect(rerolled.roomState.config.seed).not.toBe('LEGACY-REROLL-99');
    expect(rerolled.roomState.config.seed).not.toBe(
      started.roomState.config.seed,
    );

    const seqBeforeFinalize = rerolled.roomState.sequence;
    const finalized = await h.orchestrator.finalizeDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(finalized.roomState.status).toBe('completed');
    expect(finalized.seasonStatus).toBe('active');
    // A14-14: zero lacuna de sequence ao finalizar balanced_auto (#N -> #N+1, nunca #N+2)
    expect(finalized.roomState.sequence).toBe(seqBeforeFinalize + 1);
    expect(h.contextPort.assignDraftedPlayersBatch.mock.calls).toHaveLength(1);
    expect(h.initSquadPlans.execute).toHaveBeenCalledTimes(1);
    expect(h.contextPort.activateSeasonIfDraft.mock.calls).toHaveLength(1);
    expect(h.timerScheduler.cancelSessionTimers.mock.calls).toHaveLength(1);
    // A14-13: somente a finalização carrega includeFinalizationData: true
    expect(
      h.contextPort.loadFederationDraftContext.mock.calls.some(
        ([callArgs]) => callArgs.includeFinalizationData === true,
      ),
    ).toBe(true);
  });

  it('DRF-AUT-01 / FED-MEM-08: commissioner atua pelo próprio clube, owner não opera clube ocupado alheio e opera clube vago apenas com allowVacantClubs', async () => {
    const h = createHarness({ draftMode: 'snake', club2Vacant: true });

    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: true,
    });

    // Owner NÃO pode operar club-1 (clube ocupado pelo user-1)
    await expect(
      h.orchestrator.submitDraftPick({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        clubId: 'club-1',
        playerId: 'p-25',
        idempotencyKey: 'owner-steal-club1',
      }),
    ).rejects.toThrow(DraftClubActionForbiddenError);

    // Commissioner vinculado ao club-1 joga normalmente no turno do próprio clube
    const commPick = await h.orchestrator.submitDraftPick({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Comissário',
      actorRole: FederationMemberRole.COMMISSIONER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'comm-own-pick',
    });
    expect(commPick.roomState.picks).toHaveLength(1);

    // Agora é turno do club-2 (vago) e allowVacantClubs === true -> Owner PODE operar
    const ownerVacantPick = await h.orchestrator.submitDraftPick({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      clubId: 'club-2',
      playerId: 'p-26',
      idempotencyKey: 'owner-vacant-pick',
    });
    expect(ownerVacantPick.roomState.picks).toHaveLength(2);
    expect(ownerVacantPick.roomState.picks[1]?.clubId).toBe('club-2');
  });

  it('DRF-TMO-01 / AUC-AUT-01: timer do sistema ignora disparo antecipado/slot obsoleto e pause/resume reagenda sem colisão', async () => {
    const h = createHarness({ draftMode: 'snake' });

    const started = await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });

    // Disparo antecipado do sistema (antes de turnEndsAt) -> no-op seguro
    const earlyTimer = await h.orchestrator.resolveTurnTimeout({
      federationId: 'fed-1',
      actorUserId: 'system',
      actorName: 'Relógio Oficial',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      isSystemTimer: true,
      expectedSlotIndex: 0,
    });
    expect(earlyTimer.roomState.picks).toHaveLength(0);

    // Pause + erro manual em sala pausada + Resume
    const paused = await h.orchestrator.pauseDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(paused.roomState.status).toBe('paused');

    await expect(
      h.orchestrator.resolveTurnTimeout({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        forceAutoPick: true,
      }),
    ).rejects.toThrow();

    nowMs += 10_000;
    const resumed = await h.orchestrator.resumeDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(resumed.roomState.status).toBe('live');
    expect(resumed.roomState.turnEndsAtMs).toBeGreaterThan(
      started.roomState.turnEndsAtMs!,
    );

    // Job antigo do slot 0 após avanço manual -> ignorado sem afetar slot 1
    await h.orchestrator.submitDraftPick({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'snake-pick-0',
    });
    nowMs = resumed.roomState.turnEndsAtMs! + 1_000;
    const staleTimer = await h.orchestrator.resolveTurnTimeout({
      federationId: 'fed-1',
      actorUserId: 'system',
      actorName: 'Relógio Oficial',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      isSystemTimer: true,
      expectedSlotIndex: 0,
    });
    expect(staleTimer.roomState.picks).toHaveLength(1);
    expect(staleTimer.roomState.currentSlotIndex).toBe(1);
  });

  it('AUC-BID-05 / FIN-LED-04 / DRF-QUO-01: chave de 160 chars funciona com ledger compacto, rejeita reuso divergente e leilão gera turnos extras quando clube enche cedo', async () => {
    const h = createHarness({ draftMode: 'opening_auction' });

    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });

    // Chave no limite máximo de 160 caracteres gera chaves compactas <= 58 chars para o ledger
    const longNomKey = 'n'.repeat(160);
    await h.orchestrator.nominateAuctionPlayer({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: longNomKey,
    });
    const holdCall = h.postLedger.execute.mock.calls[0]?.[0];
    expect(holdCall?.lines[0]?.idempotencyKey?.length).toBeLessThanOrEqual(60);

    // Reusar chave de nomeação para jogador diferente -> 409 DRAFT_IDEMPOTENCY_CONFLICT
    await expect(
      h.orchestrator.nominateAuctionPlayer({
        federationId: 'fed-1',
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        playerId: 'p-26',
        idempotencyKey: longNomKey,
      }),
    ).rejects.toThrow(DraftIdempotencyConflictError);

    // Reusar chave de nomeação em placeAuctionBid -> 409 DRAFT_IDEMPOTENCY_CONFLICT
    await expect(
      h.orchestrator.placeAuctionBid({
        federationId: 'fed-1',
        actorUserId: 'user-2',
        actorName: 'Técnico 2',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-2',
        amount: 11_000_000,
        idempotencyKey: longNomKey,
      }),
    ).rejects.toThrow(DraftIdempotencyConflictError);

    // Pause + Resume com lote aberto usa lotVersion monotônico sem colisão
    await h.orchestrator.pauseDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    nowMs += 5_000;
    await h.orchestrator.resumeDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    const resumedLotSchedule =
      h.timerScheduler.scheduleAuctionLotClose.mock.calls.at(-1)?.[0];
    expect(resumedLotSchedule?.lotVersion).toBe(2);
  });

  it('DRF-QUO-01 / AUC-LIQ-02 (T01-03): no opening_auction com elenco mínimo de 11 atletas, quando club-2 enche cedo vencendo lotes do club-1, pula slots do club-2 e gera turnos extras para club-1 completar 11/11', async () => {
    // 2 clubes × 11 vagas cada (1 GK, 4 DEF, 4 MID, 2 FWD) -> 22 slots iniciais
    const h = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
      positionCounts: {
        goalkeepers: 1,
        defenders: 4,
        midfielders: 4,
        forwards: 2,
      },
    });

    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });

    // Club-2 vence os primeiros 11 lotes (inclusive os nomeados por club-1), enchendo 11/11 cedo
    const firstElevenPlayers = [
      'p-1',
      'p-5',
      'p-6',
      'p-7',
      'p-8',
      'p-15',
      'p-16',
      'p-17',
      'p-18',
      'p-25',
      'p-26',
    ]; // 1 GK, 4 DEF, 4 MID, 2 FWD
    for (let i = 0; i < firstElevenPlayers.length; i += 1) {
      const stateBefore = await h.orchestrator.getDraftRoom({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
      });
      const activeSlot =
        stateBefore.roomState.schedule[stateBefore.roomState.currentSlotIndex];
      const nominatorUserId =
        activeSlot.clubId === 'club-1' ? 'user-1' : 'user-2';
      const nominated = await h.orchestrator.nominateAuctionPlayer({
        federationId: 'fed-1',
        actorUserId: nominatorUserId,
        actorName: nominatorUserId,
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: activeSlot.clubId,
        playerId: firstElevenPlayers[i],
        idempotencyKey: `early-fill-nom-${i}`,
      });
      if (activeSlot.clubId === 'club-1') {
        const lot = nominated.roomState.activeAuction!;
        await h.orchestrator.placeAuctionBid({
          federationId: 'fed-1',
          actorUserId: 'user-2',
          actorName: 'Técnico 2',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: 'club-2',
          amount: lot.currentBid + lot.minIncrement,
          idempotencyKey: `early-fill-bid-${i}`,
        });
      }
      nowMs += 60_000;
      await h.orchestrator.settleAuctionLot({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
      });
    }

    // Club-2 já tem 11/11 -> todos os próximos slots ativos devem pertencer a club-1 (slots do club-2 pulados)
    // E club-1 consegue completar todos os 11 atletas (gerando turnos extras além do schedule inicial)
    const club1Players = [
      'p-2',
      'p-9',
      'p-10',
      'p-11',
      'p-12',
      'p-19',
      'p-20',
      'p-21',
      'p-22',
      'p-27',
      'p-28',
    ];
    let lastState = await h.orchestrator.getDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(lastState.roomState.status).toBe('live');

    for (let i = 0; i < club1Players.length; i += 1) {
      const activeSlot =
        lastState.roomState.schedule[lastState.roomState.currentSlotIndex];
      expect(activeSlot.clubId).toBe('club-1');
      await h.orchestrator.nominateAuctionPlayer({
        federationId: 'fed-1',
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        playerId: club1Players[i],
        idempotencyKey: `extra-round-nom-${i}`,
      });
      nowMs += 60_000;
      lastState = await h.orchestrator.settleAuctionLot({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
      });
    }

    expect(lastState.roomState.status).toBe('completed');
    const club1Picks = lastState.roomState.picks.filter(
      (p) => p.clubId === 'club-1',
    );
    const club2Picks = lastState.roomState.picks.filter(
      (p) => p.clubId === 'club-2',
    );
    expect(club1Picks).toHaveLength(11);
    expect(club2Picks).toHaveLength(11);
  });

  it('AUC-BID-05 / PLT-TEN-01 (T05-01): idempotencyKey de pick/lance usada por outra federação não colide nem cria oráculo cross-tenant', async () => {
    const h = createHarness({ draftMode: 'snake' });
    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });

    // Simula pick pré-existente com a mesma idempotencyKey em outra federação
    h.storedPicks.push({
      id: 'pick-other-tenant',
      federationId: 'fed-other',
      sessionId: 'sess-other',
      seasonId: 'season-other',
      slotIndex: 0,
      overallPickNumber: 1,
      roundNumber: 1,
      clubId: 'club-other',
      playerId: 'p-1',
      origin: 'manual_pick',
      winningBid: null,
      ruleVersion: 1,
      validationSummary: {},
      idempotencyKey: 'shared-cross-tenant-key',
      actorUserId: 'user-other',
      actorName: 'Outro Técnico',
      createdAt: new Date(nowMs),
    });

    const picked = await h.orchestrator.submitDraftPick({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'shared-cross-tenant-key',
    });

    expect(picked.roomState.picks).toHaveLength(1);
    expect(h.draftRepo.findPickByIdempotencyKey.mock.calls).toContainEqual([
      {
        federationId: 'fed-1',
        idempotencyKey: 'shared-cross-tenant-key',
      },
    ]);

    // Mesmo cenário para lance/nomeação no opening_auction: chave em fed-other não bloqueia fed-1
    const hAuc = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
    });
    await hAuc.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    hAuc.storedBids.push({
      id: 'bid-other-tenant',
      federationId: 'fed-other',
      sessionId: 'sess-other',
      lotId: 'lot-other',
      clubId: 'club-other',
      actorUserId: 'user-other',
      bidderName: 'Outro Técnico',
      amount: 1_000_000n,
      isInitialNomination: true,
      idempotencyKey: 'shared-bid-cross-tenant',
      createdAt: new Date(nowMs),
    });
    const nominated = await hAuc.orchestrator.nominateAuctionPlayer({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'shared-bid-cross-tenant',
    });
    expect(nominated.roomState.activeAuction?.playerId).toBe('p-25');
    expect(hAuc.draftRepo.findBidByIdempotencyKey.mock.calls).toContainEqual([
      {
        federationId: 'fed-1',
        idempotencyKey: 'shared-bid-cross-tenant',
      },
    ]);
  });

  it('FED-MEM-02 (T05-02): dryRunAction não vaza elenco de clube vago mascarado via oráculo DRAFT_PLAYER_ALREADY_DRAFTED', async () => {
    const h = createHarness({
      draftMode: 'balanced_auto',
      club2Vacant: true,
    });
    h.context.federation.clubAssignmentMode = 'self_pick';
    h.context.federation.hidePreDrawnRoster = true;
    h.context.season.status = 'active';
    h.context.season.draftConfig = {
      ...h.context.season.draftConfig,
      draftMode: 'balanced_auto',
      executionTiming: 'pre_deploy',
    };
    h.context.existingClubPlayers.push(
      {
        id: 'cp-occupied',
        clubId: 'club-1',
        playerId: 'p-1',
        optSlotIndex: 0,
        shirtNumber: 1,
        acquiredPrice: 0n,
        salary: 100_000n,
        isPreAllocated: false,
        createdAt: new Date(nowMs),
      },
      {
        id: 'cp-vacant-secret',
        clubId: 'club-2',
        playerId: 'p-25',
        optSlotIndex: 0,
        shirtNumber: 9,
        acquiredPrice: 0n,
        salary: 200_000n,
        isPreAllocated: false,
        createdAt: new Date(nowMs),
      },
    );

    // Membro sem clube (ou comissário) sonda o atleta p-25 do clube vago mascarado via dry-run
    for (const role of [
      FederationMemberRole.MEMBER,
      FederationMemberRole.COMMISSIONER,
    ]) {
      const dryRun = await h.orchestrator.dryRunAction({
        federationId: 'fed-1',
        actorUserId: 'probe-user',
        actorName: 'Sondador',
        actorRole: role,
        actorClubId: null,
        kind: 'pick',
        playerId: 'p-25',
      });

      expect(
        dryRun.validation.violations.some(
          (v) => v.code === 'DRAFT_PLAYER_ALREADY_DRAFTED',
        ),
      ).toBe(false);
    }

    // Já para o atleta p-1 de clube OCUPADO, o dry-run continua identificando normalmente
    const occupiedDryRun = await h.orchestrator.dryRunAction({
      federationId: 'fed-1',
      actorUserId: 'probe-user',
      actorName: 'Sondador',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: null,
      kind: 'pick',
      playerId: 'p-1',
    });
    expect(
      occupiedDryRun.validation.violations.some(
        (v) => v.code === 'DRAFT_PLAYER_ALREADY_DRAFTED',
      ),
    ).toBe(true);

    // OWNER vê tudo sem mascaramento
    const ownerDryRun = await h.orchestrator.dryRunAction({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      kind: 'pick',
      playerId: 'p-25',
    });
    expect(
      ownerDryRun.validation.violations.some(
        (v) => v.code === 'DRAFT_PLAYER_ALREADY_DRAFTED',
      ),
    ).toBe(true);
  });

  it('AUC-RT-01: getDraftRealtimeCursor e listDraftEvents usam consulta leve de temporada sem carregar contexto completo', async () => {
    const h = createHarness();

    const emptyCursor = await h.orchestrator.getDraftRealtimeCursor({
      federationId: 'fed-1',
      seasonId: 'season-1',
    });
    expect(emptyCursor).toEqual({
      sessionId: null,
      currentSequence: 1,
      serverNowMs: nowMs,
    });

    const emptyEvents = await h.orchestrator.listDraftEvents({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
    });
    expect(emptyEvents).toEqual({
      sessionId: null,
      currentSequence: 1,
      serverNowMs: nowMs,
      events: [],
    });

    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });

    h.contextPort.loadFederationDraftContext.mockClear();

    const liveCursor = await h.orchestrator.getDraftRealtimeCursor({
      federationId: 'fed-1',
      seasonId: 'season-1',
    });
    expect(liveCursor.sessionId).toBeTruthy();
    expect(liveCursor.currentSequence).toBeGreaterThanOrEqual(2);
    expect(h.contextPort.loadFederationDraftContext.mock.calls).toHaveLength(0);

    const eventsRes = await h.orchestrator.listDraftEvents({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      afterSequence: 1,
      limit: 500, // clampado para DRAFT_MAX_EVENTS_LIMIT (200)
    });
    expect(eventsRes.sessionId).toBe(liveCursor.sessionId);
    expect(eventsRes.currentSequence).toBe(liveCursor.currentSequence);
    expect(eventsRes.events.length).toBeGreaterThan(0);
    expect(h.contextPort.resolveActiveSeasonId.mock.calls).toContainEqual([
      {
        federationId: 'fed-1',
        seasonId: undefined,
      },
    ]);
    expect(h.contextPort.loadFederationDraftContext.mock.calls).toHaveLength(0);

    await expect(
      h.orchestrator.listDraftEvents({
        federationId: 'fed-unknown',
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
      }),
    ).rejects.toMatchObject({ code: 'DRAFT_SEASON_NOT_FOUND' });
  });

  it('DRF-FIN-01 / FIN-VAL-01 / FIN-LED-01 (A14-02): diagnostica déficit no Lobby, bloqueia startDraftRoom com DRAFT_AUCTION_BUDGET_INFEASIBLE e libera após PATCH /draft/lobby/auction-config via ledger + audit_log', async () => {
    // 11 vagas × piso fixo 5M = 55M mínimo por clube; club-2 nasce com apenas 20M -> déficit de 35M!
    const h = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
      clubBudgets: [60_000_000n, 20_000_000n],
    });
    h.context.season.draftConfig = {
      ...h.context.season.draftConfig,
      fixedOpeningBid: 5_000_000,
      minReservePerRemainingSlot: 5_000_000,
    };

    const lobbyView = await h.orchestrator.getDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(lobbyView.openingAuctionFeasibility?.feasible).toBe(false);
    expect(lobbyView.openingAuctionFeasibility?.clubDeficits).toEqual([
      expect.objectContaining({
        clubId: 'club-2',
        deficit: 35_000_000,
      }),
    ]);

    // Tentar iniciar com déficit financeiro -> 422 DRAFT_AUCTION_BUDGET_INFEASIBLE
    await expect(
      h.orchestrator.startDraftRoom({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        allowVacantClubs: false,
      }),
    ).rejects.toThrow(DraftAuctionBudgetInfeasibleError);

    // Ajusta no Lobby: reduz piso fixo para 2M e aporta orçamento do club-2 para 30M via ledger append-only
    const updatedLobby = await h.orchestrator.updateLobbyAuctionConfig({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      fixedOpeningBid: 2_000_000,
      minBidIncrement: 250_000,
      clubBudgetAdjustments: [{ clubId: 'club-2', targetBudget: 30_000_000 }],
    });
    expect(updatedLobby.openingAuctionFeasibility?.feasible).toBe(true);
    expect(updatedLobby.roomState.config.fixedOpeningBid).toBe(2_000_000);
    expect(h.balances.get('club-2')).toBe(30_000_000n);
    expect(h.postLedger.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          expect.objectContaining({
            clubId: 'club-2',
            category: 'admin_adjustment',
            direction: 'credit',
            amount: 10_000_000n,
          }),
        ],
      }),
    );
    expect(h.audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'DRAFT_LOBBY_AUCTION_CONFIG_UPDATED',
      }),
    );

    // Agora startDraftRoom passa e posterior edição do Lobby é bloqueada (DRAFT_CONFIG_IMMUTABLE)
    const started = await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    expect(started.roomState.status).toBe('live');

    await expect(
      h.orchestrator.updateLobbyAuctionConfig({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        fixedOpeningBid: 1_000_000,
      }),
    ).rejects.toMatchObject({ code: 'DRAFT_CONFIG_IMMUTABLE' });
  });

  it('DRF-CFG-01 / CMP-TEM-01 (A14-03, A14-18): bloqueia criação lazy de DraftSession em pre_deploy/active/finished e updateShortlist em completed ou com atletas já draftados', async () => {
    // 1. Temporada pre_deploy (mesmo status='draft' ou 'active') bloqueia updateShortlist e startDraftRoom sem persistir DraftSession
    const preDeploy = createHarness({ draftMode: 'balanced_auto' });
    preDeploy.context.season.draftConfig = {
      ...preDeploy.context.season.draftConfig,
      executionTiming: 'pre_deploy',
    };
    preDeploy.context.season.status = 'active';
    preDeploy.context.existingClubPlayers.push({
      id: 'cp-pre-drawn',
      clubId: 'club-1',
      playerId: 'p-1',
      optSlotIndex: 0,
      shirtNumber: 1,
      acquiredPrice: 0n,
      salary: 100_000n,
      isPreAllocated: false,
      createdAt: new Date(nowMs),
    });

    await expect(
      preDeploy.orchestrator.updateShortlist({
        federationId: 'fed-1',
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        playerIds: ['p-2'],
      }),
    ).rejects.toMatchObject({ code: 'DRAFT_ALREADY_COMPLETED' });
    expect(preDeploy.draftRepo.createSession.mock.calls).toHaveLength(0);

    await expect(
      preDeploy.orchestrator.startDraftRoom({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        allowVacantClubs: false,
      }),
    ).rejects.toMatchObject({ code: 'DRAFT_ALREADY_COMPLETED' });
    expect(preDeploy.draftRepo.createSession.mock.calls).toHaveLength(0);

    // 2. Temporada finished sem sessão -> bloqueada
    const finished = createHarness({ draftMode: 'snake' });
    finished.context.season.status = 'finished';
    await expect(
      finished.orchestrator.changeLobbyMode({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        mode: 'opening_auction',
      }),
    ).rejects.toMatchObject({ code: 'DRAFT_SEASON_NOT_IN_DRAFT' });

    // 3. updateShortlist filtra jogadores já draftados (A14-18) e bloqueia quando sessão está completed (A14-03)
    const live = createHarness({ draftMode: 'snake' });
    await live.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    await live.orchestrator.submitDraftPick({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'sl-filter-pick-1',
    });
    const savedShortlist = await live.orchestrator.updateShortlist({
      federationId: 'fed-1',
      actorUserId: 'user-2',
      actorName: 'Técnico 2',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-2',
      playerIds: ['p-25', 'p-26', 'p-26'],
    });
    expect(savedShortlist.playerIds).toEqual(['p-26']);

    const bal = createHarness({ draftMode: 'balanced_auto' });
    await bal.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    await bal.orchestrator.finalizeDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    await expect(
      bal.orchestrator.updateShortlist({
        federationId: 'fed-1',
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        playerIds: ['p-2'],
      }),
    ).rejects.toMatchObject({ code: 'DRAFT_ALREADY_COMPLETED' });
  });

  it('FED-MEM-05 / FED-MEM-08 (A13-12, A14-11): startDraftRoom exige ao menos 1 rodada de club_draw travada salvo allowVacantClubs = true', async () => {
    const h = createHarness({
      draftMode: 'snake',
      clubAssignmentMode: 'club_draw',
      hasLockedClubDrawSession: false,
    });

    const lobby = await h.orchestrator.getDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(lobby.clubAssignmentMode).toBe('club_draw');
    expect(lobby.clubDrawPending).toBe(true);

    await expect(
      h.orchestrator.startDraftRoom({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        allowVacantClubs: false,
      }),
    ).rejects.toThrow(DraftClubDrawPendingError);

    // Com allowVacantClubs = true, permite iniciar explicitamente
    const started = await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: true,
    });
    expect(started.roomState.status).toBe('live');
  });

  it('FED-MEM-08 / DRF-TMO-01 / SQD-TAC-01 (A14-06): bloqueia lance competitivo de clube vago e pausa a sala em deadlock (< 11 atletas) em vez de ativar temporada incompleta', async () => {
    const h = createHarness({
      draftMode: 'opening_auction',
      club2Vacant: true,
      ovrReferenceValueEnabled: false,
    });

    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: true,
    });

    await h.orchestrator.nominateAuctionPlayer({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'nom-vacant-bid-test',
    });

    // FED-MEM-08: Owner NÃO pode dar lance competitivo pelo clube vago club-2 contra club-1 humano
    await expect(
      h.orchestrator.placeAuctionBid({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        clubId: 'club-2',
        amount: 2_000_000,
        idempotencyKey: 'bid-vacant-blocked',
      }),
    ).rejects.toThrow(DraftVacantClubBidForbiddenError);

    await expect(
      h.orchestrator.dryRunAction({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        kind: 'bid',
        clubId: 'club-2',
        amount: 2_000_000,
      }),
    ).rejects.toThrow(DraftVacantClubBidForbiddenError);

    // Deadlock real em opening_auction (< 11 atletas): se ambos os clubes ficam sem saldo para qualquer candidato,
    // resolveTurnTimeout pausa a sala PRESERVANDO o slot 'active' (zero DraftPick skipped!) e grava DRAFT_DEADLOCK_DETECTED.
    // Após aporte administrativo em /finances + POST /draft/resume, o clube retoma normalmente e nomeia o jogador!
    const dead = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
      clubBudgets: [20_000_000n, 20_000_000n],
    });
    await dead.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    dead.balances.set('club-1', 0n);
    dead.balances.set('club-2', 0n);
    const deadlocked = await dead.orchestrator.resolveTurnTimeout({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      forceAutoPick: true,
    });
    expect(deadlocked.roomState.status).toBe('paused');
    expect(deadlocked.seasonStatus).toBe('draft');
    expect(deadlocked.roomState.picks).toHaveLength(0);
    expect(
      deadlocked.roomState.schedule[deadlocked.roomState.currentSlotIndex]
        ?.status,
    ).toBe('active');
    expect(dead.contextPort.activateSeasonIfDraft.mock.calls).toHaveLength(0);
    expect(dead.audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'DRAFT_DEADLOCK_DETECTED' }),
    );
    expect(dead.timerScheduler.cancelSessionTimers.mock.calls).toHaveLength(1);

    // Recuperação completa pós-deadlock: aporte de caixa + resume + nomeação no slot preservado!
    dead.balances.set('club-1', 20_000_000n);
    dead.balances.set('club-2', 20_000_000n);
    const resumedAfterDeadlock = await dead.orchestrator.resumeDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(resumedAfterDeadlock.roomState.status).toBe('live');
    expect(
      resumedAfterDeadlock.roomState.schedule[
        resumedAfterDeadlock.roomState.currentSlotIndex
      ]?.status,
    ).toBe('active');

    const nominatedAfterRecovery =
      await dead.orchestrator.nominateAuctionPlayer({
        federationId: 'fed-1',
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        playerId: 'p-25',
        idempotencyKey: 'nom-after-deadlock-recovery',
      });
    expect(nominatedAfterRecovery.roomState.activeAuction?.playerId).toBe(
      'p-25',
    );

    // A14-06: Deadlock em opening_auction quando TODOS os clubes já têm >= 11 e < targetSquadSize (12),
    // mas estão sem caixa -> pausa sem gerar loop infinito de rodadas extras!
    const stall = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
      clubBudgets: [20_000_000n, 20_000_000n],
      positionCounts: {
        goalkeepers: 1,
        defenders: 4,
        midfielders: 4,
        forwards: 3, // total = 12 (> 11)
      },
    });
    const startedStall = await stall.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    const stallSessionId = startedStall.sessionId!;
    // Simula 11 picks já confirmados para cada clube (total 22 picks) deixando ambos em 11/12 sem caixa
    const club1PoolIds = [
      'p-1',
      'p-4',
      'p-5',
      'p-6',
      'p-7',
      'p-14',
      'p-15',
      'p-16',
      'p-17',
      'p-25',
      'p-26',
    ];
    const club2PoolIds = [
      'p-2',
      'p-8',
      'p-9',
      'p-10',
      'p-11',
      'p-18',
      'p-19',
      'p-20',
      'p-21',
      'p-27',
      'p-28',
    ];
    for (let i = 0; i < 11; i += 1) {
      stall.storedPicks.push({
        id: `stall-p1-${i}`,
        federationId: 'fed-1',
        sessionId: stallSessionId,
        seasonId: 'season-1',
        slotIndex: 100 + i * 2,
        overallPickNumber: 100 + i * 2,
        roundNumber: i + 1,
        clubId: 'club-1',
        playerId: club1PoolIds[i],
        origin: 'auction_win',
        winningBid: 1_000_000n,
        ruleVersion: 1,
        validationSummary: null,
        idempotencyKey: `stall-k1-${i}`,
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        createdAt: new Date(nowMs),
      });
      stall.storedPicks.push({
        id: `stall-p2-${i}`,
        federationId: 'fed-1',
        sessionId: stallSessionId,
        seasonId: 'season-1',
        slotIndex: 101 + i * 2,
        overallPickNumber: 101 + i * 2,
        roundNumber: i + 1,
        clubId: 'club-2',
        playerId: club2PoolIds[i],
        origin: 'auction_win',
        winningBid: 1_000_000n,
        ruleVersion: 1,
        validationSummary: null,
        idempotencyKey: `stall-k2-${i}`,
        actorUserId: 'user-2',
        actorName: 'Técnico 2',
        createdAt: new Date(nowMs),
      });
    }
    stall.balances.set('club-1', 0n);
    stall.balances.set('club-2', 0n);
    const scheduleLenBeforeStall = (
      await stall.orchestrator.getDraftRoom({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
      })
    ).roomState.schedule.length;
    const stalled = await stall.orchestrator.resolveTurnTimeout({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      forceAutoPick: true,
    });
    expect(stalled.roomState.status).toBe('paused');
    expect(stalled.roomState.picks).toHaveLength(22);
    expect(stalled.roomState.schedule).toHaveLength(scheduleLenBeforeStall);
    const stallDeadlockAudit = stall.audit.execute.mock.calls
      .map((call) => call[0])
      .find((entry) => entry['action'] === 'DRAFT_DEADLOCK_DETECTED');
    expect(stallDeadlockAudit).toBeDefined();
    expect(
      (stallDeadlockAudit?.['after'] as { incompleteUnderMinimum?: unknown[] })
        ?.incompleteUnderMinimum,
    ).toEqual([]);
  });

  it('DRF-CFG-01 / PLT-AUD-01 / AUC-RT-01 / FIN-AUT-01 (A14-10, A14-13, A14-14, T01-05): proíbe pause em balanced_auto, grava audit_logs + correlationId, carrega contexto leve 1x por mutação, emite delta seguro e sweeper recupera expirados', async () => {
    // 1. Proíbe pause em balanced_auto e audita reroll
    const bal = createHarness({
      draftMode: 'balanced_auto',
      clubOrderMode: 'random_seed',
    });
    await bal.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    await expect(
      bal.orchestrator.pauseDraftRoom({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
      }),
    ).rejects.toMatchObject({ code: 'DRAFT_PAUSE_UNSUPPORTED_MODE' });

    await bal.orchestrator.rerollBalancedDraft({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      seedTag: 'TAG-1',
    });
    expect(bal.audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'DRAFT_BALANCED_REROLLED' }),
    );

    // 2. Em snake + balanceVisibility='club_and_admins':
    //    - submitDraftPick faz APENAS 1 carga leve (includeFinalizationData: false)
    //    - delta emitido no outbox contém pick sem clubBudgetUpdates (FIN-AUT-01)
    //    - pause/resume gravam audit_logs e resume inclui correlationId no timer
    const snake = createHarness({
      draftMode: 'snake',
      balanceVisibility: 'club_and_admins',
    });
    await snake.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    snake.contextPort.loadFederationDraftContext.mockClear();
    snake.outbox.execute.mockClear();

    await snake.orchestrator.submitDraftPick({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25',
      idempotencyKey: 'perf-pick-1',
    });
    expect(
      snake.contextPort.loadFederationDraftContext.mock.calls,
    ).toHaveLength(1);
    expect(
      snake.contextPort.loadFederationDraftContext.mock.calls[0]?.[0],
    ).toEqual(expect.objectContaining({ includeFinalizationData: false }));
    const outboxPayload = (
      snake.outbox.execute.mock.calls[0]?.[0] as
        | {
            payload?: {
              delta?: {
                pick?: { playerId: string };
                clubBudgetUpdates?: unknown;
              };
            };
          }
        | undefined
    )?.payload;
    expect(outboxPayload?.delta?.pick?.playerId).toBe('p-25');
    expect(outboxPayload?.delta?.clubBudgetUpdates).toBeUndefined();

    await snake.orchestrator.pauseDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    await snake.orchestrator.resumeDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(snake.audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'DRAFT_ROOM_PAUSED' }),
    );
    expect(snake.audit.execute).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'DRAFT_ROOM_RESUMED' }),
    );
    const resumedScheduleCall =
      snake.timerScheduler.scheduleTurnTimeout.mock.calls.at(-1)?.[0];
    expect(resumedScheduleCall?.correlationId).toBeTruthy();

    // 3. A14-10: sweepExpiredTimers recupera turno vencido quando Redis perdeu o job BullMQ
    nowMs += 120_000;
    snake.draftRepo.findExpiredLiveSessionsAndLots.mockResolvedValueOnce([
      {
        kind: 'turn_timeout',
        federationId: 'fed-1',
        seasonId: 'season-1',
        sessionId: 'sess-swept',
        slotIndex: 1,
        dueAt: new Date(nowMs - 1_000),
      },
    ]);
    const sweptCount = await snake.orchestrator.sweepExpiredTimers();
    expect(sweptCount).toBe(1);
    const afterSweep = await snake.orchestrator.getDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(afterSweep.roomState.picks).toHaveLength(2);
  });

  it('FIN-CAP-01 / AUC-BID-04 (A14-02): salaryCapExceedAction = block_signings bloqueia nomeação e lance no orquestrador quando folha excede teto', async () => {
    const h = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
      salaryCapEnabled: true,
      salaryCapAmount: 400_000, // 11 vagas × min 20k = 220k; OVR 92 = 250k + 10*20k = 450k > 400k -> bloqueado!
      salaryCapExceedAction: 'block_signings',
    });

    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });

    await expect(
      h.orchestrator.nominateAuctionPlayer({
        federationId: 'fed-1',
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: 'club-1',
        playerId: 'p-25', // CF OVR 92 (salário 250k)
        idempotencyKey: 'cap-nom-blocked',
      }),
    ).rejects.toThrow(DraftRuleValidationError);
  });

  it('FIN-VAL-01 / consistencia-e-concorrencia / T01-10 / PLT-AUD-01 (A14-02, A14-05): valida domínio e continuidade 1..99 no Lobby, trava contas FOR UPDATE anti-TOCTOU, audita before/seedBase e propaga ruleWarningsCount em lance', async () => {
    const h = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
      clubBudgets: [50_000_000n, 50_000_000n],
    });

    // 1. Validação de domínio direta (sem depender de ValidationPipe HTTP)
    await expect(
      h.orchestrator.updateLobbyAuctionConfig({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        fixedOpeningBid: 0,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_OPENING_BID_CONFIG' });

    await expect(
      h.orchestrator.updateLobbyAuctionConfig({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        clubBudgetAdjustments: [{ clubId: 'club-1', targetBudget: 12.5 }],
      }),
    ).rejects.toMatchObject({ code: 'INVALID_CLUB_BUDGET_TARGET' });

    // 2. FIN-VAL-01: tabela OVR ativa com lacuna (70..99 sem 1..69) é bloqueada mesmo sob openingBidMode='fixed'
    await expect(
      h.orchestrator.updateLobbyAuctionConfig({
        federationId: 'fed-1',
        actorUserId: 'owner-1',
        actorName: 'Dono',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        openingBidMode: 'fixed',
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: [
          { minOverall: 70, maxOverall: 99, referenceValue: 5_000_000 },
        ],
      }),
    ).rejects.toMatchObject({ code: 'INVALID_OVR_REFERENCE_TIERS' });

    // 3. Anti-TOCTOU: se conta financeira mudou concorrentemente (60M no lock vs 50M lido no context),
    //    lockClubFinancialBalancesForUpdate determina o diff real (-15M para atingir 45M) e o audit_log factual!
    h.contextPort.lockClubFinancialBalancesForUpdate.mockImplementationOnce(
      () => {
        h.balances.set('club-1', 60_000_000n);
        return Promise.resolve(
          new Map([
            [
              'club-1',
              {
                clubId: 'club-1',
                availableBalance: 60_000_000n,
                escrowReserved: 0n,
              },
            ],
          ]),
        );
      },
    );

    await h.orchestrator.updateLobbyAuctionConfig({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      ovrReferenceValueEnabled: true,
      ovrReferenceValueTiers: [
        { minOverall: 1, maxOverall: 79, referenceValue: 2_000_000 },
        { minOverall: 80, maxOverall: 99, referenceValue: 10_000_000 },
      ],
      clubBudgetAdjustments: [{ clubId: 'club-1', targetBudget: 45_000_000 }],
    });
    expect(
      h.contextPort.lockClubFinancialBalancesForUpdate.mock.calls,
    ).toHaveLength(1);
    expect(h.postLedger.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          expect.objectContaining({
            clubId: 'club-1',
            direction: 'debit',
            amount: 15_000_000n,
          }),
        ],
      }),
    );
    const lobbyUpdatedAudit = h.audit.execute.mock.calls
      .map((call) => call[0])
      .find(
        (entry) => entry['action'] === 'DRAFT_LOBBY_AUCTION_CONFIG_UPDATED',
      );
    expect(
      (lobbyUpdatedAudit?.['after'] as { budgetAdjustments?: unknown })
        ?.budgetAdjustments,
    ).toEqual([{ clubId: 'club-1', before: '60000000', after: '45000000' }]);

    // 4. PLT-AUD-01 + A14-05: changeLobbyMode grava `before` e balanced_auto grava `seedBase` em DRAFT_ROOM_STARTED
    await h.orchestrator.changeLobbyMode({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      mode: 'balanced_auto',
    });
    const modeChangedAudit = h.audit.execute.mock.calls
      .map((call) => call[0])
      .find((entry) => entry['action'] === 'DRAFT_LOBBY_MODE_CHANGED');
    expect((modeChangedAudit?.['before'] as { mode?: string })?.mode).toBe(
      'opening_auction',
    );
    expect((modeChangedAudit?.['after'] as { mode?: string })?.mode).toBe(
      'balanced_auto',
    );
    await h.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    const roomStartedAudit = h.audit.execute.mock.calls
      .map((call) => call[0])
      .find((entry) => entry['action'] === 'DRAFT_ROOM_STARTED');
    const roomStartedAfter = roomStartedAudit?.['after'] as
      | { seedBase?: unknown; serverNonce?: unknown }
      | undefined;
    expect(typeof roomStartedAfter?.seedBase).toBe('string');
    expect(typeof roomStartedAfter?.serverNonce).toBe('string');

    // 5. T01-10: placeAuctionBid propaga ruleWarningsCount > 0 quando DRAFT_OVR_BALANCE_ADVISORY dispara
    const adv = createHarness({
      draftMode: 'opening_auction',
      ovrReferenceValueEnabled: false,
    });
    adv.context.season.draftConfig = {
      ...adv.context.season.draftConfig,
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 5, // 0.5 OVR de spread máximo -> dispara advisory imediatamente quando club-2 pega estrela
    };
    const startedAdv = await adv.orchestrator.startDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      allowVacantClubs: false,
    });
    const advSessionId = startedAdv.sessionId!;
    // Dá 1 atleta OVR baixo (76) ao club-1 e 2 atletas OVR alto (90/90) ao club-2 (clubPicks.length >= 2)
    adv.storedPicks.push(
      {
        id: 'adv-p1',
        federationId: 'fed-1',
        sessionId: advSessionId,
        seasonId: 'season-1',
        slotIndex: 50,
        overallPickNumber: 50,
        roundNumber: 1,
        clubId: 'club-1',
        playerId: 'p-12', // DEF OVR 76
        origin: 'auction_win',
        winningBid: 1_000_000n,
        ruleVersion: 1,
        validationSummary: null,
        idempotencyKey: 'adv-k1',
        actorUserId: 'user-1',
        actorName: 'Técnico 1',
        createdAt: new Date(nowMs),
      },
      {
        id: 'adv-p2',
        federationId: 'fed-1',
        sessionId: advSessionId,
        seasonId: 'season-1',
        slotIndex: 51,
        overallPickNumber: 51,
        roundNumber: 1,
        clubId: 'club-2',
        playerId: 'p-26', // CF OVR 90
        origin: 'auction_win',
        winningBid: 1_000_000n,
        ruleVersion: 1,
        validationSummary: null,
        idempotencyKey: 'adv-k2',
        actorUserId: 'user-2',
        actorName: 'Técnico 2',
        createdAt: new Date(nowMs),
      },
      {
        id: 'adv-p3',
        federationId: 'fed-1',
        sessionId: advSessionId,
        seasonId: 'season-1',
        slotIndex: 52,
        overallPickNumber: 52,
        roundNumber: 2,
        clubId: 'club-2',
        playerId: 'p-14', // MID OVR 90
        origin: 'auction_win',
        winningBid: 1_000_000n,
        ruleVersion: 1,
        validationSummary: null,
        idempotencyKey: 'adv-k3',
        actorUserId: 'user-2',
        actorName: 'Técnico 2',
        createdAt: new Date(nowMs),
      },
    );
    await adv.orchestrator.nominateAuctionPlayer({
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorName: 'Técnico 1',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-1',
      playerId: 'p-25', // CF OVR 92
      idempotencyKey: 'adv-nom-1',
    });
    const bidRes = await adv.orchestrator.placeAuctionBid({
      federationId: 'fed-1',
      actorUserId: 'user-2',
      actorName: 'Técnico 2',
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: 'club-2',
      amount: 2_000_000,
      idempotencyKey: 'adv-bid-1',
    });
    const bidAuditEvent = bidRes.roomState.auditLog.find(
      (ev) => ev.action === 'auction_bid_placed',
    );
    expect(bidAuditEvent?.ruleWarningsCount).toBeGreaterThan(0);
  });
});
