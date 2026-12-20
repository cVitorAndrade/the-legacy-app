import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDraftTurnSchedule,
  computeClubDraftSummaries,
  computeDraftRoomKpis,
  formatDraftCountdown,
  formatDraftCurrency,
  formatDraftRuleViolation,
  nominateAuctionPlayer,
  placeOpeningAuctionBid,
  resolveDraftRoomActiveTab,
  resolveTurnTimeout,
  settleOpeningAuctionLot,
  startDraftRoom,
  submitDraftPick,
  toggleShortlistPlayer,
  validateDraftPick,
  type DraftPlayer,
  type DraftRoomClub,
  type DraftRoomState,
} from "./draft-room-engine";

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
        overall: Math.max(72, spec.baseOvr - i * 2),
        nationality: "Brazil",
        originalClub: "PES FC",
      });
      seq += 1;
    }
  }
  return players;
}

function makeRoom(
  mode: "snake" | "position_snake" | "opening_auction" = "snake",
): DraftRoomState {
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
      managerId: "u-1",
      managerName: "Tec 1",
      initialBudget: 80_000_000,
      remainingBudget: 80_000_000,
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
      managerId: "u-2",
      managerName: "Tec 2",
      initialBudget: 80_000_000,
      remainingBudget: 80_000_000,
      isUserClub: false,
    },
  ];
  const positionCounts = {
    goalkeepers: 1,
    defenders: 4,
    midfielders: 4,
    forwards: 2,
  };
  return {
    federationId: "fed-1",
    federationName: "Liga PES 6",
    seasonLabel: "Temporada 1",
    patchLabel: "PES 6 Vanilla",
    status: "lobby",
    config: {
      configVersion: 1,
      engineVersion: "1.0.0",
      federationId: "fed-1",
      draftMode: mode,
      seed: "LEGACY-WEB-01",
      clubOrderMode: "manual",
      divisionPriority: "lower_first",
      positionCounts,
      overallRules: [],
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 15,
      pickTimerSeconds: 60,
      timeoutPolicy: "auto_pick_best_fit",
      surplusPolicy: "auction_pool",
      allowPostDeployReroll: true,
      maxPostDeployRerolls: 2,
      currencySymbol: "€",
      openingBidByOvrReference: true,
      minBidIncrement: 500_000,
      minReservePerRemainingSlot: 1_000_000,
      auctionLotTimerSeconds: 45,
      auctionAntiSnipingWindowSec: 10,
      auctionAntiSnipingExtensionSec: 15,
      snapshotFingerprint: "fp-web",
    },
    clubs,
    pool,
    preAllocations: [],
    schedule: buildDraftTurnSchedule({
      clubs,
      draftMode: mode,
      positionCounts,
      preAllocations: [],
    }),
    currentSlotIndex: 0,
    turnStartedAtMs: null,
    turnEndsAtMs: null,
    pausedRemainingMs: null,
    picks: [],
    activeAuction: null,
    balancedSimulation: null,
    rerollsUsed: 0,
    shortlistsByClubId: {},
    auditLog: [],
    sequence: 1,
    version: 1,
  };
}

describe("draft-room-engine (re-export @repo/draft-core)", () => {
  const actor = { name: "Admin", role: "owner" as const };
  const nowMs = 1_765_000_000_000;

  it("DRF-VAL-01 / DRF-TMO-01: executa pick, traduz violações, shortlist e KPIs/resumos", () => {
    const started = startDraftRoom(makeRoom("snake"), actor, nowMs);
    assert.equal(started.ok, true);

    const withShortlist = toggleShortlistPlayer(
      started.state,
      "club-1",
      "p-25",
    );
    const timedOut = resolveTurnTimeout(withShortlist, actor, nowMs + 61_000);
    assert.equal(timedOut.ok, true);
    assert.equal(timedOut.state.picks[0]?.playerId, "p-25");
    assert.equal(timedOut.state.picks[0]?.source, "auto_pick_shortlist");

    const invalidDup = validateDraftPick(timedOut.state, {
      clubId: "club-2",
      playerId: "p-25",
      nowMs: nowMs + 62_000,
    });
    assert.equal(invalidDup.valid, false);
    assert.ok(formatDraftRuleViolation(invalidDup.errors[0]!).title.length > 0);

    const summaries = computeClubDraftSummaries(timedOut.state);
    const kpis = computeDraftRoomKpis(timedOut.state, summaries);
    assert.equal(kpis.completedSlots, 1);
    assert.equal(formatDraftCountdown(65_000), "01:05");
    assert.equal(formatDraftCurrency(1_500_000, "€"), "€ 1,5M");
    assert.equal(
      resolveDraftRoomActiveTab({
        federationId: "fed-1",
        liveQueryTab: null,
        pendingTab: null,
        roomStatus: "completed",
      }),
      "board",
    );
  });

  it("AUC-BID-01..04 / AUC-SNP-01: fluxo completo de nomeação, lance com anti-sniping e liquidação", () => {
    const started = startDraftRoom(makeRoom("opening_auction"), actor, nowMs);
    const nom = nominateAuctionPlayer(started.state, {
      clubId: "club-1",
      playerId: "p-25",
      actor,
      nowMs,
    });
    assert.equal(nom.ok, true);

    const lot = nom.state.activeAuction!;
    const bid = placeOpeningAuctionBid(nom.state, {
      clubId: "club-2",
      amount: lot.currentBid + lot.minIncrement,
      actor: { name: "Tec 2", role: "member" },
      nowMs: lot.endsAtMs - 2_000,
    });
    assert.equal(bid.ok, true);
    assert.ok(bid.state.activeAuction!.endsAtMs > lot.endsAtMs);

    const settled = settleOpeningAuctionLot(
      bid.state,
      actor,
      bid.state.activeAuction!.endsAtMs + 500,
    );
    assert.equal(settled.ok, true);
    assert.equal(settled.state.picks[0]?.clubId, "club-2");

    // Pick normal em snake
    const snakeStarted = startDraftRoom(makeRoom("snake"), actor, nowMs);
    const picked = submitDraftPick(snakeStarted.state, {
      clubId: "club-1",
      playerId: "p-1",
      actor,
      source: "manual_pick",
      nowMs,
    });
    assert.equal(picked.ok, true);
  });
});
