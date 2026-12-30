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
  DraftClubActionForbiddenError,
  DraftIdempotencyConflictError,
  DraftRoomControlForbiddenError,
  DraftRuleValidationError,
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
  }) {
    const players = makePlayers();
    const positionCounts = options?.positionCounts ?? {
      goalkeepers: 1,
      defenders: 4,
      midfielders: 4,
      forwards: 2,
    };

    const balances = new Map<string, bigint>([
      ['club-1', 80_000_000n],
      ['club-2', 80_000_000n],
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
        clubAssignmentMode: 'self_pick',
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
          clubOrderMode: 'manual',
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
          initialBudget: 80_000_000n,
          availableBalance: 80_000_000n,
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
          initialBudget: 80_000_000n,
          availableBalance: 80_000_000n,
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
      activateSeasonIfDraft: jest.fn().mockImplementation(() => {
        context.season.status = 'active';
        return Promise.resolve();
      }),
    };

    const draftRepo: jest.Mocked<DraftRoomRepository> = {
      findSessionBySeasonAndKind: jest
        .fn()
        .mockImplementation(() => Promise.resolve(storedSession)),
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
          for (const line of req.lines) {
            const curBal = balances.get(line.clubId) ?? 0n;
            const curEsc = escrows.get(line.clubId) ?? 0n;
            const signed =
              line.direction === 'credit' ? line.amount : -line.amount;
            balances.set(line.clubId, curBal + signed);
            escrows.set(line.clubId, curEsc + (line.escrowDelta ?? 0n));
          }
          return Promise.resolve({
            idempotentHit: false,
            entries: [],
            accountsByClubId: new Map(),
          });
        },
      ),
    };
    const initSquadPlans = {
      execute: jest.fn().mockResolvedValue({ createdCount: 2 }),
    };
    const audit = { execute: jest.fn().mockResolvedValue(undefined) };
    const outbox = { execute: jest.fn().mockResolvedValue(undefined) };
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

  it('DRF-CFG-01 / SQD-TAC-01: balanced_auto permite re-sorteio dentro do limite e finalize cria ClubPlayers, SquadGamePlans 364B e ativa temporada', async () => {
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

    const rerolled = await h.orchestrator.rerollBalancedDraft({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      customSeed: 'LEGACY-REROLL-99',
    });
    expect(rerolled.roomState.rerollsUsed).toBe(1);
    expect(rerolled.roomState.config.seed).toBe('LEGACY-REROLL-99');

    const finalized = await h.orchestrator.finalizeDraftRoom({
      federationId: 'fed-1',
      actorUserId: 'owner-1',
      actorName: 'Dono',
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
    });
    expect(finalized.roomState.status).toBe('completed');
    expect(finalized.seasonStatus).toBe('active');
    expect(h.contextPort.assignDraftedPlayersBatch.mock.calls).toHaveLength(1);
    expect(h.initSquadPlans.execute).toHaveBeenCalledTimes(1);
    expect(h.contextPort.activateSeasonIfDraft.mock.calls).toHaveLength(1);
    expect(h.timerScheduler.cancelSessionTimers.mock.calls).toHaveLength(1);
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
});
