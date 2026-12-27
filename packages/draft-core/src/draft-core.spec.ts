import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DRAFT_MAX_SHORTLIST_LENGTH,
  buildDraftTurnSchedule,
  checkInitialDraftSetupFeasibility,
  computeOpeningBidByOvr,
  createInitialDraftConfig,
  formatDraftCurrency,
  formatDraftRuleViolation,
  nominateAuctionPlayer,
  placeOpeningAuctionBid,
  resolveDraftPositionCategory,
  resolveDraftRoomActiveTab,
  resolveTurnTimeout,
  selectAutoPickCandidate,
  settleOpeningAuctionLot,
  simulateBalancedDraft,
  startDraftRoom,
  submitDraftPick,
  validateDraftPick,
  validateOpeningAuctionBid,
  type DraftPlayer,
  type DraftRoomClub,
  type DraftRoomState,
  type DraftSetupContext,
} from "./index";

function makePool(): DraftPlayer[] {
  const players: DraftPlayer[] = [];
  const specs: Array<{ pos: string; count: number; baseOvr: number }> = [
    { pos: "GK", count: 4, baseOvr: 84 },
    { pos: "CB", count: 12, baseOvr: 86 },
    { pos: "CM", count: 12, baseOvr: 88 },
    { pos: "CF", count: 8, baseOvr: 92 },
  ];
  let seq = 1;
  for (const spec of specs) {
    for (let i = 0; i < spec.count; i += 1) {
      players.push({
        id: `p-${seq}`,
        name: `Atleta ${spec.pos} ${seq}`,
        position: spec.pos,
        overall: Math.max(70, spec.baseOvr - i * 2),
        nationality: "Brazil",
        originalClub: "PES FC",
      });
      seq += 1;
    }
  }
  return players;
}

function makeRoomState(
  mode: "snake" | "position_snake" | "opening_auction" | "balanced_auto",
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
      managerId: "user-1",
      managerName: "Técnico 1",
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
      managerId: "user-2",
      managerName: "Técnico 2",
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
  const schedule = buildDraftTurnSchedule({
    clubs,
    draftMode: mode,
    positionCounts,
    preAllocations: [],
  });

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
      seed: "LEGACY-TEST-01",
      clubOrderMode: "manual",
      divisionPriority: "lower_first",
      positionCounts,
      overallRules: [{ id: "ovr-90", range: { min: 90, max: 99 }, quantity: 1 }],
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 20,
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
      snapshotFingerprint: "abc12345",
    },
    clubs,
    pool,
    preAllocations: [],
    schedule,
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

describe("@repo/draft-core (DRF-*, AUC-*)", () => {
  const actor = { name: "Admin", role: "owner" as const };
  const nowMs = 1_765_000_000_000;

  it("DRF-VIA-02 / DRF-QUO-01 / DRF-OVR-01: valida viabilidade inicial e executa simulateBalancedDraft determinístico", () => {
    const pool = makePool();
    const clubs = [
      { id: "club-1", name: "Arsenal", abbreviation: "ARS", logoUrl: "" },
      { id: "club-2", name: "Chelsea", abbreviation: "CHE", logoUrl: "" },
    ];
    const setup: DraftSetupContext = {
      optFileName: "test.opt",
      positionCounts: {
        goalkeepers: 1,
        defenders: 4,
        midfielders: 4,
        forwards: 2,
      },
      selectedClubs: clubs,
      selectedPlayers: pool,
      overallRules: [{ id: "ovr-90", range: { min: 90, max: 99 }, quantity: 1 }],
      preAllocatedPlayers: [],
      divisions: [
        {
          id: "div-1",
          name: "Série A",
          acronym: "SRA",
          divisionLevel: 1,
          clubsCount: 2,
          color: "#9cff93",
        },
      ],
      marketWindowRegime: "always_open",
      currencySymbol: "€",
    };

    const initialCheck = checkInitialDraftSetupFeasibility({
      availablePool: pool.map((p) => ({
        id: p.id,
        category:
          p.position === "GK"
            ? "GK"
            : p.position === "CB"
              ? "DEF"
              : p.position === "CM"
                ? "MID"
                : "FWD",
        overall: p.overall,
      })),
      clubs: clubs.map((club) => ({
        clubId: club.id,
        remainingPositions: { GK: 1, DEF: 4, MID: 4, FWD: 2 },
        remainingOverallRules: { "ovr-90": 1 },
        remainingSlots: 11,
      })),
      overallRules: setup.overallRules,
    });
    assert.equal(initialCheck.feasible, true);

    const cfg = createInitialDraftConfig(["club-1", "club-2"]);
    const simA = simulateBalancedDraft(setup, cfg);
    const simB = simulateBalancedDraft(setup, cfg);
    assert.equal(simA.hasHardRuleFailures, false);
    assert.equal(simA.snapshotFingerprint, simB.snapshotFingerprint);
    assert.equal(simA.clubResults[0]?.players.length, 11);
    assert.equal(simA.clubResults[1]?.players.length, 11);
  });

  it("DRF-VAL-01 / DRF-VIA-01 / DRF-TMO-01: valida pick, devolve violações tipadas e prioriza shortlist válida no timeout", () => {
    const lobby = makeRoomState("snake");
    const started = startDraftRoom(lobby, actor, nowMs);
    assert.equal(started.ok, true);

    const liveState: DraftRoomState = {
      ...started.state,
      shortlistsByClubId: {
        "club-1": ["p-29"], // CF OVR 92
      },
    };

    // Clube fora da vez recebe violação estruturada traduzível por messageKey
    const wrongTurn = validateDraftPick(liveState, {
      clubId: "club-2",
      playerId: "p-29",
      nowMs,
    });
    assert.equal(wrongTurn.valid, false);
    assert.ok(wrongTurn.errors.some((v) => v.code === "DRAFT_NOT_CLUB_TURN"));
    const translated = formatDraftRuleViolation(wrongTurn.errors[0]!);
    assert.ok(translated.title.length > 0);

    // Timeout prioriza shortlist válida (DRF-TMO-01)
    const candidate = selectAutoPickCandidate(
      liveState,
      "club-1",
      "best_fit",
      nowMs,
    );
    assert.equal(candidate?.player.id, "p-29");
    assert.equal(candidate?.source, "auto_pick_shortlist");

    const picked = submitDraftPick(liveState, {
      clubId: "club-1",
      playerId: "p-29",
      actor,
      source: "manual_pick",
      nowMs,
    });
    assert.equal(picked.ok, true);
    assert.equal(picked.state.picks.length, 1);
    assert.equal(picked.state.currentSlotIndex, 1);
  });

  it("DRF-FIN-01 / AUC-BID-01..04 / AUC-SNP-01: leilão de abertura valida teto real, anti-sniping, liquidação e timeout de nomeação", () => {
    const lobby = makeRoomState("opening_auction");
    const started = startDraftRoom(lobby, actor, nowMs);
    assert.equal(started.ok, true);

    // Timeout sem lote aberto no opening_auction DEVE nomear (não entregar grátis)
    const timedOutNom = resolveTurnTimeout(started.state, actor, nowMs + 61_000);
    assert.equal(timedOutNom.ok, true);
    assert.notEqual(timedOutNom.state.activeAuction, null);
    assert.equal(timedOutNom.state.picks.length, 0);

    const lot = timedOutNom.state.activeAuction!;
    const minNext = lot.currentBid + lot.minIncrement;
    const bidCheck = validateOpeningAuctionBid(timedOutNom.state, {
      clubId: "club-2",
      amount: minNext,
      nowMs: lot.endsAtMs - 3_000, // dentro da janela de anti-sniping (10s)
    });
    assert.equal(bidCheck.valid, true);

    const bidRes = placeOpeningAuctionBid(timedOutNom.state, {
      clubId: "club-2",
      amount: minNext,
      actor: { name: "Técnico 2", role: "member" },
      nowMs: lot.endsAtMs - 3_000,
    });
    assert.equal(bidRes.ok, true);
    assert.equal(bidRes.state.activeAuction?.leadingClubId, "club-2");
    // Anti-sniping estendeu o prazo
    assert.ok(bidRes.state.activeAuction!.endsAtMs > lot.endsAtMs);

    const settled = settleOpeningAuctionLot(
      bidRes.state,
      actor,
      bidRes.state.activeAuction!.endsAtMs + 1_000,
    );
    assert.equal(settled.ok, true);
    assert.equal(settled.state.activeAuction, null);
    assert.equal(settled.state.picks.length, 1);
    assert.equal(settled.state.picks[0]?.clubId, "club-2");
    assert.equal(settled.state.picks[0]?.pricePaid, minNext);

    // Lance nominal por OVR
    assert.equal(computeOpeningBidByOvr(92, true, 1_000_000), 10_000_000);
    assert.equal(computeOpeningBidByOvr(92, false, 1_500_000), 1_500_000);

    // Nomeação direta com override inválido
    const badNom = nominateAuctionPlayer(started.state, {
      clubId: "club-1",
      playerId: "p-29",
      actor,
      openingBidOverride: 500,
      nowMs,
    });
    assert.equal(badNom.ok, false);
  });

  it("DRF-FIN-01 / UI-TAB: respeita minReservePerRemainingSlot customizado na validação de pick e padroniza aba rosters sem schedule", () => {
    assert.equal(DRAFT_MAX_SHORTLIST_LENGTH, 60);

    assert.equal(
      resolveDraftRoomActiveTab({
        federationId: "fed-1",
        liveQueryTab: null,
        pendingTab: null,
        roomStatus: "completed",
        hasSchedule: false,
      }),
      "rosters",
    );
    assert.equal(
      resolveDraftRoomActiveTab({
        federationId: "fed-1",
        liveQueryTab: null,
        pendingTab: null,
        roomStatus: "completed",
        hasSchedule: true,
      }),
      "board",
    );

    // minReservePerRemainingSlot customizado com openingBidByOvrReference = false
    const customAuction = makeRoomState("opening_auction");
    customAuction.config.openingBidByOvrReference = false;
    customAuction.config.minReservePerRemainingSlot = 2_500_000;
    const started = startDraftRoom(customAuction, actor, nowMs);
    assert.equal(started.ok, true);

    const check = validateDraftPick(started.state, {
      clubId: "club-1",
      playerId: "p-29",
      nowMs,
    });
    assert.equal(check.valid, true);
  });

  it("SQD-PLY-01 / FIN-MOE-01: resolveDraftPositionCategory rejeita SWB, reconhece aliases PES 6 e formatDraftCurrency formata B/M/K sem 1000k", () => {
    assert.equal(resolveDraftPositionCategory("SWB"), null);
    assert.equal(resolveDraftPositionCategory("LM"), "MID");
    assert.equal(resolveDraftPositionCategory("SMF"), "MID");
    assert.equal(resolveDraftPositionCategory("LW"), "FWD");
    assert.equal(resolveDraftPositionCategory("WG"), "FWD");
    assert.equal(resolveDraftPositionCategory("ST"), "FWD");
    assert.equal(resolveDraftPositionCategory("CBT"), "DEF");
    assert.equal(resolveDraftPositionCategory("CWP"), "DEF");
    assert.equal(resolveDraftPositionCategory("ASW"), "DEF");

    assert.equal(formatDraftCurrency(999_600, "€"), "€ 1M");
    assert.equal(formatDraftCurrency(1_500_000_000, "€"), "€ 1,5B");
    assert.equal(formatDraftCurrency(50_000, "€"), "€ 50K");
  });
});
