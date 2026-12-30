import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDraftTurnSchedule,
  type DraftOpeningAuctionLot,
  type DraftPickRecord,
  type DraftPlayer,
  type DraftRoomClub,
  type DraftRoomState,
} from "@repo/draft-core";
import type {
  DraftRoomApiResponse,
  DraftRoomEventApi,
  DraftRoomRealtimeDeltaApi,
} from "../../../../../../types/draft";
import {
  applyDraftRoomRealtimeDelta,
  applyDraftRoomSyncEvents,
} from "./draft-room-delta";

function makePool(): DraftPlayer[] {
  const players: DraftPlayer[] = [];
  const specs = [
    { pos: "GK", count: 4, baseOvr: 84 },
    { pos: "CB", count: 10, baseOvr: 85 },
    { pos: "CM", count: 10, baseOvr: 86 },
    { pos: "CF", count: 6, baseOvr: 92 },
  ];
  let seq = 1;
  for (const spec of specs) {
    for (let i = 0; i < spec.count; i += 1) {
      players.push({
        id: `p-${seq}`,
        name: `Atleta ${spec.pos} ${seq}`,
        position: spec.pos,
        overall: Math.max(70, spec.baseOvr - i),
        nationality: "Brazil",
        originalClub: "PES FC",
        growthType: 51,
      });
      seq += 1;
    }
  }
  return players;
}

function makeRoomResponse(
  mode: "snake" | "opening_auction" = "opening_auction",
): DraftRoomApiResponse {
  const pool = makePool();
  const clubs: DraftRoomClub[] = [
    {
      id: "club-1",
      name: "Arsenal",
      abbreviation: "ARS",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A",
      divisionLevel: 1,
      orderIndex: 0,
      managerId: "m-1",
      managerName: "Tec 1",
      initialBudget: 50_000_000,
      remainingBudget: 50_000_000,
      availableBalance: 50_000_000,
      escrowReserved: 0,
      isUserClub: true,
    },
    {
      id: "club-2",
      name: "Chelsea",
      abbreviation: "CHE",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A",
      divisionLevel: 1,
      orderIndex: 1,
      managerId: "m-2",
      managerName: "Tec 2",
      initialBudget: 50_000_000,
      remainingBudget: 50_000_000,
      availableBalance: 50_000_000,
      escrowReserved: 0,
      isUserClub: false,
    },
  ];
  const positionCounts = {
    goalkeepers: 1,
    defenders: 4,
    midfielders: 4,
    forwards: 2,
  };
  const schedule = buildDraftTurnSchedule({
    clubs,
    draftMode: mode,
    positionCounts,
    preAllocations: [],
  });
  schedule[0] = { ...schedule[0]!, status: "active" };

  const roomState: DraftRoomState = {
    federationId: "fed-1",
    federationName: "Liga PES 6",
    seasonLabel: "Temporada 1",
    patchLabel: "PES 6 Vanilla",
    status: "live",
    config: {
      configVersion: 1,
      engineVersion: "1.0.0",
      federationId: "fed-1",
      draftMode: mode,
      seed: "SEED-DELTA",
      clubOrderMode: "manual",
      divisionPriority: "lower_first",
      positionCounts,
      overallRules: [],
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 15,
      pickTimerSeconds: 60,
      timeoutPolicy: "auto_pick_best_fit",
      surplusPolicy: "free_agents",
      allowPostDeployReroll: true,
      maxPostDeployRerolls: 2,
      currencySymbol: "€",
      openingBidByOvrReference: false,
      openingBidMode: "fixed",
      fixedOpeningBid: 1_000_000,
      minBidIncrement: 500_000,
      minReservePerRemainingSlot: 1_000_000,
      auctionLotTimerSeconds: 45,
      auctionAntiSnipingWindowSec: 10,
      auctionAntiSnipingExtensionSec: 15,
      snapshotFingerprint: "fp-delta",
    },
    clubs,
    pool,
    preAllocations: [],
    schedule,
    currentSlotIndex: 0,
    turnStartedAtMs: 1_765_000_000_000,
    turnEndsAtMs: 1_765_000_060_000,
    pausedRemainingMs: null,
    picks: [],
    activeAuction: null,
    balancedSimulation: null,
    rerollsUsed: 0,
    shortlistsByClubId: {},
    auditLog: [
      {
        id: "ev-1",
        sequence: 1,
        action: "room_started",
        actorName: "Owner",
        actorRole: "owner",
        summary: "Sala iniciada",
        configVersion: 1,
        timestampMs: 1_765_000_000_000,
        ruleWarningsCount: 0,
      },
    ],
    sequence: 1,
    version: 1,
  };

  return {
    sessionId: "sess-1",
    federationId: "fed-1",
    seasonId: "season-1",
    seasonStatus: "draft",
    timezone: "America/Sao_Paulo",
    allowVacantClubs: false,
    vacantClubs: [],
    clubAssignmentMode: "self_pick",
    clubDrawPending: false,
    serverNonce: null,
    openingAuctionFeasibility: null,
    serverNowMs: 1_765_000_000_000,
    viewer: {
      userId: "user-1",
      role: "owner",
      clubId: "club-1",
      canControlRoom: true,
    },
    roomState,
  };
}

describe("draft-room-delta (AUC-RT-01, A14-13)", () => {
  it("AUC-RT-01: aplica deltas contíguos de nomeação, lance e liquidação preservando a referência da pool de atletas", () => {
    const base = makeRoomResponse("opening_auction");
    const originalPoolRef = base.roomState.pool;

    const lot: DraftOpeningAuctionLot = {
      id: "lot-1",
      slotIndex: 0,
      overallPickNumber: 1,
      roundNumber: 1,
      nominatedByClubId: "club-1",
      playerId: "p-25",
      playerName: "Atleta CF 25",
      playerPosition: "CF",
      category: "FWD",
      overall: 92,
      nationality: "Brazil",
      originalClub: "PES FC",
      openingBid: 2_000_000,
      currentBid: 2_000_000,
      leadingClubId: "club-1",
      minIncrement: 500_000,
      endsAtMs: 1_765_000_045_000,
      bids: [
        {
          id: "bid-1",
          clubId: "club-1",
          clubName: "Arsenal",
          clubAbbreviation: "ARS",
          bidderName: "Tec 1",
          amount: 2_000_000,
          createdAtMs: 1_765_000_001_000,
          isInitialNomination: true,
        },
      ],
    };

    // 1. Nomeação (seq 2)
    const nomRes = applyDraftRoomRealtimeDelta({
      current: base,
      eventSessionId: "sess-1",
      serverNowMs: 1_765_000_001_000,
      delta: {
        status: "live",
        sequence: 2,
        version: 2,
        configVersion: 1,
        currentSlotIndex: 0,
        turnStartedAtMs: 1_765_000_000_000,
        turnEndsAtMs: 1_765_000_045_000,
        pausedRemainingMs: null,
        auditEntry: {
          id: "ev-2",
          sequence: 2,
          action: "auction_nominated",
          actorName: "Tec 1",
          actorRole: "member",
          summary: "Arsenal nomeou Atleta CF 25",
          configVersion: 1,
          timestampMs: 1_765_000_001_000,
          ruleWarningsCount: 0,
        },
        activeAuction: lot,
        clubBudgetUpdates: [
          {
            clubId: "club-1",
            remainingBudget: 50_000_000,
            availableBalance: 48_000_000,
            escrowReserved: 2_000_000,
          },
        ],
      },
    });
    assert.equal(nomRes.applied, true);
    assert.equal(nomRes.next.roomState.pool, originalPoolRef);
    assert.equal(nomRes.next.roomState.activeAuction?.id, "lot-1");
    assert.equal(nomRes.next.roomState.clubs[0]?.availableBalance, 48_000_000);
    assert.equal(nomRes.next.roomState.clubs[0]?.escrowReserved, 2_000_000);

    // 2. Cobertura de lance (seq 3)
    const bidLot: DraftOpeningAuctionLot = {
      ...lot,
      currentBid: 2_500_000,
      leadingClubId: "club-2",
      endsAtMs: 1_765_000_060_000,
      bids: [
        {
          id: "bid-2",
          clubId: "club-2",
          clubName: "Chelsea",
          clubAbbreviation: "CHE",
          bidderName: "Tec 2",
          amount: 2_500_000,
          createdAtMs: 1_765_000_010_000,
          isInitialNomination: false,
        },
        ...lot.bids,
      ],
    };
    const bidRes = applyDraftRoomRealtimeDelta({
      current: nomRes.next,
      eventSessionId: "sess-1",
      serverNowMs: 1_765_000_010_000,
      delta: {
        status: "live",
        sequence: 3,
        version: 3,
        configVersion: 1,
        currentSlotIndex: 0,
        turnStartedAtMs: 1_765_000_000_000,
        turnEndsAtMs: 1_765_000_060_000,
        pausedRemainingMs: null,
        auditEntry: {
          id: "ev-3",
          sequence: 3,
          action: "auction_bid_placed",
          actorName: "Tec 2",
          actorRole: "member",
          summary: "Chelsea assumiu liderança",
          configVersion: 1,
          timestampMs: 1_765_000_010_000,
          ruleWarningsCount: 0,
        },
        activeAuction: bidLot,
        clubBudgetUpdates: [
          {
            clubId: "club-1",
            remainingBudget: 50_000_000,
            availableBalance: 50_000_000,
            escrowReserved: 0,
          },
          {
            clubId: "club-2",
            remainingBudget: 50_000_000,
            availableBalance: 47_500_000,
            escrowReserved: 2_500_000,
          },
        ],
      },
    });
    assert.equal(bidRes.applied, true);
    assert.equal(bidRes.next.roomState.pool, originalPoolRef);
    assert.equal(bidRes.next.roomState.picks, base.roomState.picks);
    assert.equal(bidRes.next.roomState.activeAuction?.leadingClubId, "club-2");
    assert.equal(bidRes.next.roomState.clubs[0]?.escrowReserved, 0);
    assert.equal(bidRes.next.roomState.clubs[1]?.escrowReserved, 2_500_000);

    // 3. Liquidação (seq 4)
    const settledPick: DraftPickRecord = {
      id: "pick-1",
      federationId: "fed-1",
      sequence: 1,
      overallPickNumber: 1,
      roundNumber: 1,
      clubId: "club-2",
      playerId: "p-25",
      playerName: "Atleta CF 25",
      playerPosition: "CF",
      category: "FWD",
      overall: 92,
      nationality: "Brazil",
      originalClub: "PES FC",
      source: "auction_win",
      pricePaid: 2_500_000,
      pickedByName: "Relógio Oficial",
      pickedAtMs: 1_765_000_060_500,
      configVersion: 1,
    };
    const settleRes = applyDraftRoomRealtimeDelta({
      current: bidRes.next,
      eventSessionId: "sess-1",
      serverNowMs: 1_765_000_060_500,
      delta: {
        status: "live",
        sequence: 4,
        version: 4,
        configVersion: 1,
        currentSlotIndex: 1,
        turnStartedAtMs: 1_765_000_060_500,
        turnEndsAtMs: 1_765_000_120_500,
        pausedRemainingMs: null,
        auditEntry: {
          id: "ev-4",
          sequence: 4,
          action: "auction_settled",
          actorName: "Relógio Oficial",
          actorRole: "system",
          summary: "Chelsea arrematou Atleta CF 25",
          configVersion: 1,
          timestampMs: 1_765_000_060_500,
          ruleWarningsCount: 0,
        },
        activeAuction: null,
        pick: settledPick,
        slotUpdate: { slotIndex: 0, status: "picked", pickId: "pick-1" },
        nextActiveSlot: {
          ...bidRes.next.roomState.schedule[1]!,
          status: "active",
        },
        clubBudgetUpdates: [
          {
            clubId: "club-2",
            remainingBudget: 47_500_000,
            availableBalance: 47_500_000,
            escrowReserved: 0,
          },
        ],
      },
    });
    assert.equal(settleRes.applied, true);
    assert.equal(settleRes.next.roomState.activeAuction, null);
    assert.equal(settleRes.next.roomState.picks.length, 1);
    assert.equal(settleRes.next.roomState.schedule[0]?.status, "picked");
    assert.equal(settleRes.next.roomState.schedule[1]?.status, "active");
    assert.equal(settleRes.next.roomState.clubs[1]?.remainingBudget, 47_500_000);
    assert.equal(settleRes.next.roomState.auditLog[0]?.sequence, 4);
  });

  it("AUC-RT-01: ignora idempotentemente sequence antiga e aciona fallback seguro em gaps, ações estruturais e conclusão", () => {
    const base = makeRoomResponse("snake");
    const makeDelta = (
      overrides: Partial<DraftRoomRealtimeDeltaApi>,
    ): DraftRoomRealtimeDeltaApi => ({
      status: "live",
      sequence: 2,
      version: 2,
      configVersion: 1,
      currentSlotIndex: 0,
      turnStartedAtMs: 1_765_000_000_000,
      turnEndsAtMs: 1_765_000_060_000,
      pausedRemainingMs: null,
      auditEntry: {
        id: "ev-2",
        sequence: 2,
        action: "room_paused",
        actorName: "Owner",
        actorRole: "owner",
        summary: "Pausado",
        configVersion: 1,
        timestampMs: 1_765_000_005_000,
        ruleWarningsCount: 0,
      },
      ...overrides,
    });

    // Stale sequence (<= 1) -> no-op
    const stale = applyDraftRoomRealtimeDelta({
      current: base,
      eventSessionId: "sess-1",
      delta: makeDelta({ sequence: 1 }),
    });
    assert.equal(stale.applied, true);
    assert.equal(stale.skipped, true);

    // Gap de sequence
    const gap = applyDraftRoomRealtimeDelta({
      current: base,
      eventSessionId: "sess-1",
      delta: makeDelta({ sequence: 4 }),
    });
    assert.equal(gap.applied, false);
    assert.equal(gap.reason, "sequence_gap");

    // Sessão diferente
    const mismatch = applyDraftRoomRealtimeDelta({
      current: base,
      eventSessionId: "sess-other",
      delta: makeDelta({}),
    });
    assert.equal(mismatch.applied, false);
    assert.equal(mismatch.reason, "session_mismatch");

    // ConfigVersion alterado
    const cfgChanged = applyDraftRoomRealtimeDelta({
      current: base,
      eventSessionId: "sess-1",
      delta: makeDelta({ configVersion: 2 }),
    });
    assert.equal(cfgChanged.applied, false);
    assert.equal(cfgChanged.reason, "config_version_changed");

    // Ação estrutural
    const structural = applyDraftRoomRealtimeDelta({
      current: base,
      eventSessionId: "sess-1",
      delta: makeDelta({
        auditEntry: {
          ...makeDelta({}).auditEntry,
          action: "lobby_config_updated",
        },
      }),
    });
    assert.equal(structural.applied, false);
    assert.equal(structural.reason, "structural_action");

    // Transição para completed
    const completed = applyDraftRoomRealtimeDelta({
      current: base,
      eventSessionId: "sess-1",
      delta: makeDelta({ status: "completed" }),
    });
    assert.equal(completed.applied, false);
    assert.equal(completed.reason, "completed_transition");
  });

  it("AUC-RT-01: applyDraftRoomSyncEvents aplica múltiplos deltas em ordem crescente e detecta sync incompleto", () => {
    const base = makeRoomResponse("snake");
    const ev2: DraftRoomEventApi = {
      id: "ev-2",
      sequence: 2,
      action: "room_paused",
      actorName: "Owner",
      actorRole: "owner",
      summary: "Pausado",
      configVersion: 1,
      timestampMs: 1_765_000_005_000,
      ruleWarningsCount: 0,
      delta: {
        status: "paused",
        sequence: 2,
        version: 2,
        configVersion: 1,
        currentSlotIndex: 0,
        turnStartedAtMs: 1_765_000_000_000,
        turnEndsAtMs: null,
        pausedRemainingMs: 55_000,
        auditEntry: {
          id: "ev-2",
          sequence: 2,
          action: "room_paused",
          actorName: "Owner",
          actorRole: "owner",
          summary: "Pausado",
          configVersion: 1,
          timestampMs: 1_765_000_005_000,
          ruleWarningsCount: 0,
        },
      },
    };
    const ev3: DraftRoomEventApi = {
      id: "ev-3",
      sequence: 3,
      action: "room_resumed",
      actorName: "Owner",
      actorRole: "owner",
      summary: "Retomado",
      configVersion: 1,
      timestampMs: 1_765_000_010_000,
      ruleWarningsCount: 0,
      delta: {
        status: "live",
        sequence: 3,
        version: 3,
        configVersion: 1,
        currentSlotIndex: 0,
        turnStartedAtMs: 1_765_000_010_000,
        turnEndsAtMs: 1_765_000_065_000,
        pausedRemainingMs: null,
        auditEntry: {
          id: "ev-3",
          sequence: 3,
          action: "room_resumed",
          actorName: "Owner",
          actorRole: "owner",
          summary: "Retomado",
          configVersion: 1,
          timestampMs: 1_765_000_010_000,
          ruleWarningsCount: 0,
        },
      },
    };

    // Passando fora de ordem (ev3 antes de ev2) deve ordenar e aplicar
    const ok = applyDraftRoomSyncEvents({
      current: base,
      sessionId: "sess-1",
      events: [ev3, ev2],
      currentSequence: 3,
      serverNowMs: 1_765_000_010_000,
    });
    assert.equal(ok.applied, true);
    assert.equal(ok.next.roomState.sequence, 3);
    assert.equal(ok.next.roomState.status, "live");
    assert.equal(ok.next.roomState.turnEndsAtMs, 1_765_000_065_000);

    // Sync incompleto (servidor já está em 5 mas retornou só até 3)
    const incomplete = applyDraftRoomSyncEvents({
      current: base,
      sessionId: "sess-1",
      events: [ev2, ev3],
      currentSequence: 5,
    });
    assert.equal(incomplete.applied, false);
    assert.equal(incomplete.reason, "incomplete_sync");
  });

  it("AUC-RT-01 / DRF-TMO-01 [regressão 6C]: aplica appendedSlots, auto-skip de clubes cheios em opening_auction, poda shortlists e prioriza completed/structural sobre sequence_gap", () => {
    const base = makeRoomResponse("opening_auction");
    // Preenche club-1 com 10/11 atletas e adiciona p-25 na shortlist de ambos clubes
    const prePicks: DraftPickRecord[] = Array.from({ length: 10 }, (_, idx) => ({
      id: `pre-${idx + 1}`,
      federationId: "fed-1",
      sequence: idx + 1,
      overallPickNumber: idx + 1,
      roundNumber: 1,
      clubId: "club-1",
      playerId: `p-${idx + 1}`,
      playerName: `Player ${idx + 1}`,
      playerPosition: idx === 0 ? "GK" : "CB",
      category: idx === 0 ? "GK" : "DEF",
      overall: 80,
      nationality: "Brazil",
      originalClub: "PES FC",
      source: "auction_win",
      pricePaid: 1_000_000,
      pickedByName: "Relógio Oficial",
      pickedAtMs: 1_765_000_000_000,
      configVersion: 1,
    }));
    const withShortlists: DraftRoomApiResponse = {
      ...base,
      roomState: {
        ...base.roomState,
        picks: prePicks,
        shortlistsByClubId: {
          "club-1": ["p-25", "p-26"],
          "club-2": ["p-25"],
        },
      },
    };

    const nextSlotIdx = withShortlists.roomState.schedule.length;
    const eleventhPick: DraftPickRecord = {
      id: "pick-11",
      federationId: "fed-1",
      sequence: 11,
      overallPickNumber: 1,
      roundNumber: 1,
      clubId: "club-1",
      playerId: "p-25",
      playerName: "Atleta CF 25",
      playerPosition: "CF",
      category: "FWD",
      overall: 92,
      nationality: "Brazil",
      originalClub: "PES FC",
      source: "auction_win",
      pricePaid: 3_000_000,
      pickedByName: "Relógio Oficial",
      pickedAtMs: 1_765_000_050_000,
      configVersion: 1,
    };

    const res = applyDraftRoomRealtimeDelta({
      current: withShortlists,
      eventSessionId: "sess-1",
      delta: {
        status: "live",
        sequence: 2,
        version: 2,
        configVersion: 1,
        currentSlotIndex: 1,
        turnStartedAtMs: 1_765_000_050_000,
        turnEndsAtMs: 1_765_000_110_000,
        pausedRemainingMs: null,
        auditEntry: {
          id: "ev-2",
          sequence: 2,
          action: "auction_settled",
          actorName: "Relógio Oficial",
          actorRole: "system",
          summary: "Arsenal arrematou último atleta",
          configVersion: 1,
          timestampMs: 1_765_000_050_000,
          ruleWarningsCount: 0,
        },
        activeAuction: null,
        pick: eleventhPick,
        slotUpdate: { slotIndex: 0, status: "picked", pickId: "pick-11" },
        nextActiveSlot: {
          ...withShortlists.roomState.schedule[1]!,
          status: "active",
        },
        appendedSlots: [
          {
            slotIndex: nextSlotIdx,
            overallPickNumber: nextSlotIdx + 1,
            roundNumber: 12,
            pickInRound: 1,
            clubId: "club-2",
            requiredCategory: null,
            status: "pending",
            pickId: null,
          },
        ],
      },
    });
    assert.equal(res.applied, true);
    // Shortlists podadas automaticamente
    assert.deepEqual(res.next.roomState.shortlistsByClubId["club-1"], ["p-26"]);
    assert.deepEqual(res.next.roomState.shortlistsByClubId["club-2"], []);
    // Slot extra anexado no final do cronograma
    assert.equal(res.next.roomState.schedule.length, nextSlotIdx + 1);
    assert.equal(res.next.roomState.schedule[nextSlotIdx]?.roundNumber, 12);
    // Slots futuros de club-1 (que fechou 11/11) marcados como skipped automaticamente
    const futureClub1Slots = res.next.roomState.schedule
      .slice(1)
      .filter((slot) => slot.clubId === "club-1");
    assert.ok(futureClub1Slots.length > 0);
    assert.ok(futureClub1Slots.every((slot) => slot.status === "skipped"));

    // Precedência: completed com gap de sequence retorna completed_transition (nunca sequence_gap)
    const completedGap = applyDraftRoomRealtimeDelta({
      current: res.next,
      eventSessionId: "sess-1",
      delta: {
        status: "completed",
        sequence: 9,
        version: 9,
        configVersion: 1,
        currentSlotIndex: 0,
        turnStartedAtMs: null,
        turnEndsAtMs: null,
        pausedRemainingMs: null,
        auditEntry: {
          id: "ev-9",
          sequence: 9,
          action: "room_completed",
          actorName: "Owner",
          actorRole: "owner",
          summary: "Encerrado",
          configVersion: 1,
          timestampMs: 1_765_000_200_000,
          ruleWarningsCount: 0,
        },
      },
    });
    assert.equal(completedGap.applied, false);
    assert.equal(completedGap.reason, "completed_transition");
  });
});
