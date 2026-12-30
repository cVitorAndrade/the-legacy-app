import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OvrReferenceValueTier } from "@repo/contracts";
import {
  DRAFT_MAX_SHORTLIST_LENGTH,
  DRAFT_SURPLUS_LABELS,
  DRAFT_TIMEOUT_LABELS,
  advanceOpeningAuctionSchedule,
  buildDraftSetupContextFromState,
  buildDraftTurnSchedule,
  changeLobbyDraftMode,
  checkInitialDraftSetupFeasibility,
  checkOpeningAuctionFinancialFeasibility,
  computeClubOverallFreeSlotsSnapshot,
  computeDraftSnapshotFingerprint,
  computeOpeningAuctionBid,
  computeOpeningBidByOvr,
  createDraftFeasibilityEvaluator,
  createInitialDraftConfig,
  deriveFeasibleCatalogDraftRules,
  evaluatePreAllocationCandidate,
  formatDraftCurrency,
  formatDraftRuleViolation,
  formatOvrAverage,
  nominateAuctionPlayer,
  placeOpeningAuctionBid,
  resolveClubOrder,
  resolveDraftPositionCategory,
  resolveDraftRoomActiveTab,
  resolveTurnTimeout,
  selectAutoPickCandidate,
  settleOpeningAuctionLot,
  simulateBalancedDraft,
  startDraftRoom,
  submitDraftPick,
  validateAuctionNomination,
  validateDraftPick,
  validateOpeningAuctionBid,
  validateOverallRulesStructure,
  type DraftClub,
  type DraftDivisionContext,
  type DraftPlayer,
  type DraftRoomClub,
  type DraftRoomState,
  type DraftSetupContext,
  type DraftTurnSlot,
  type FeasibilityPlayerInput,
} from "./index";

const SAMPLE_OVR_TIERS: readonly OvrReferenceValueTier[] = [
  { id: "t-90", minOverall: 90, maxOverall: 99, referenceValue: 20_000_000 },
  { id: "t-80", minOverall: 80, maxOverall: 89, referenceValue: 10_000_000 },
  { id: "t-1", minOverall: 1, maxOverall: 79, referenceValue: 2_000_000 },
];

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

function toFeasibilityPool(
  players: readonly DraftPlayer[],
): FeasibilityPlayerInput[] {
  return players.map((p) => ({
    id: p.id,
    category: resolveDraftPositionCategory(p.position)!,
    overall: p.overall,
  }));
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
      surplusPolicy: "free_agents",
      allowPostDeployReroll: true,
      maxPostDeployRerolls: 2,
      currencySymbol: "€",
      openingBidByOvrReference: true,
      openingBidMode: "ovr_reference_pct",
      fixedOpeningBid: 1_000_000,
      openingBidOvrPercent: 50,
      ovrReferenceValueEnabled: true,
      ovrReferenceValueTiers: [...SAMPLE_OVR_TIERS],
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

describe("@repo/draft-core (DRF-*, AUC-*, FIN-VAL-01, CMP-DIV-01)", () => {
  const actor = { name: "Admin", role: "owner" as const };
  const nowMs = 1_765_000_000_000;

  it("DRF-VIA-02 / DRF-QUO-01 / DRF-OVR-01 / SQD-OVR-01: valida viabilidade inicial, executa simulateBalancedDraft determinístico e formata OVR em 1 casa decimal", () => {
    const pool = makePool();
    const clubs: DraftClub[] = [
      { id: "club-1", name: "Arsenal", abbreviation: "ARS", logoUrl: "", divisionId: "div-1" },
      { id: "club-2", name: "Chelsea", abbreviation: "CHE", logoUrl: "", divisionId: "div-1" },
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
          clubIds: ["club-1", "club-2"],
        },
      ],
      marketWindowRegime: "always_open",
      currencySymbol: "€",
    };

    const initialCheck = checkInitialDraftSetupFeasibility({
      availablePool: toFeasibilityPool(pool),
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
    assert.equal(cfg.surplusPolicy, "free_agents");
    assert.equal(cfg.openingBidByOvrReference, false);
    assert.equal(cfg.openingBidMode, "fixed");
    assert.deepEqual(Object.keys(DRAFT_SURPLUS_LABELS).sort(), [
      "admin_pool",
      "free_agents",
    ]);
    assert.deepEqual(Object.keys(DRAFT_TIMEOUT_LABELS).sort(), [
      "auto_pick_best_fit",
      "auto_pick_random_fit",
    ]);

    const simA = simulateBalancedDraft(setup, cfg);
    const simB = simulateBalancedDraft(setup, cfg);
    assert.equal(simA.hasHardRuleFailures, false);
    assert.equal(simA.snapshotFingerprint, simB.snapshotFingerprint);
    assert.equal(simA.clubResults[0]?.players.length, 11);
    assert.equal(simA.clubResults[1]?.players.length, 11);
    assert.equal(formatOvrAverage(82.46), "82,5");
    assert.equal(formatOvrAverage(80), "80,0");
  });

  it("DRF-OVR-01 / DRF-FIN-01 (A04-07, T01-08): rejeita faixas de Overall sobrepostas, IDs duplicados e nunca desativa checagem financeira multi-clube", () => {
    const overlapping = [
      { id: "r1", range: { min: 85, max: 99 }, quantity: 2 },
      { id: "r2", range: { min: 90, max: 99 }, quantity: 1 },
    ];
    const overlapCheck = validateOverallRulesStructure(overlapping);
    assert.equal(overlapCheck.valid, false);
    assert.equal(overlapCheck.isDisjoint, false);
    assert.ok(
      overlapCheck.errors.some((e) => e.code === "OVERLAPPING_OVERALL_RULES"),
    );

    const duplicateIds = [
      { id: "same-id", range: { min: 90, max: 99 }, quantity: 1 },
      { id: "same-id", range: { min: 80, max: 89 }, quantity: 1 },
    ];
    const dupCheck = validateOverallRulesStructure(duplicateIds);
    assert.equal(dupCheck.valid, false);
    assert.equal(dupCheck.hasDuplicateIds, true);
    assert.ok(
      dupCheck.errors.some((e) => e.code === "DUPLICATE_OVERALL_RULE_ID"),
    );

    const outOfRange = [
      { id: "bad-low", range: { min: 0, max: 50 }, quantity: 1 },
      { id: "bad-high", range: { min: 80, max: 100 }, quantity: 1 },
    ];
    assert.equal(validateOverallRulesStructure(outOfRange).valid, false);

    const pool = toFeasibilityPool(makePool());
    const clubs = [
      {
        clubId: "club-1",
        remainingPositions: { GK: 1, DEF: 4, MID: 4, FWD: 2 },
        remainingOverallRules: { r1: 2, r2: 1 },
        remainingSlots: 11,
      },
      {
        clubId: "club-2",
        remainingPositions: { GK: 1, DEF: 4, MID: 4, FWD: 2 },
        remainingOverallRules: { r1: 2, r2: 1 },
        remainingSlots: 11,
      },
    ];

    const initOverlap = checkInitialDraftSetupFeasibility({
      availablePool: pool,
      clubs,
      overallRules: overlapping,
    });
    assert.equal(initOverlap.feasible, false);
    assert.equal(initOverlap.structureError?.code, "OVERLAPPING_OVERALL_RULES");

    const evaluator = createDraftFeasibilityEvaluator({
      availablePool: pool,
      clubs,
      overallRules: overlapping,
    });
    assert.equal(evaluator.isCurrentStateFeasible(), false);
    // Garante que A04-07 não faz `if (!isDisjoint) return true`
    assert.equal(
      evaluator.checkMultiClubOpeningBudgets({
        budgetsByClubId: new Map([
          ["club-1", 500_000_000],
          ["club-2", 500_000_000],
        ]),
        minReservePerSlot: 1_000_000,
        useOvrReferenceOpeningBid: true,
      }),
      false,
    );

    const initDup = checkInitialDraftSetupFeasibility({
      availablePool: pool,
      clubs: [
        {
          clubId: "club-1",
          remainingPositions: { GK: 1, DEF: 4, MID: 4, FWD: 2 },
          remainingOverallRules: { "same-id": 1 },
          remainingSlots: 11,
        },
      ],
      overallRules: duplicateIds,
    });
    assert.equal(initDup.feasible, false);
    assert.equal(initDup.structureError?.code, "DUPLICATE_OVERALL_RULE_ID");
  });

  it("DRF-OVR-01 / DRF-VIA-01 / DRF-VIA-02 (A04-08): regra unificada Cota Mínima + Vagas Livres + Excedente Global + Guarda 2D em pré-alocações", () => {
    // 2 clubes × 11 vagas (1 GK, 4 DEF, 4 MID, 2 FWD)
    // Regra: 90-99 >= 1 por clube (vagasLivresOvr = 11 - 1 = 10)
    // Pool tem 3 atletas 90-99 (1 excedente global além das 2 cotas mínimas)
    const pool: FeasibilityPlayerInput[] = [
      { id: "gk-1", category: "GK", overall: 82 },
      { id: "gk-2", category: "GK", overall: 81 },
      { id: "gk-3", category: "GK", overall: 78 },
      { id: "cf-95", category: "FWD", overall: 95 },
      { id: "cf-93", category: "FWD", overall: 93 },
      { id: "cf-91", category: "FWD", overall: 91 },
      { id: "cf-82", category: "FWD", overall: 82 },
      { id: "cf-80", category: "FWD", overall: 80 },
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `cb-${i}`,
        category: "DEF" as const,
        overall: 80 - i,
      })),
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `cm-${i}`,
        category: "MID" as const,
        overall: 80 - i,
      })),
    ];
    const rules = [{ id: "ovr-90", range: { min: 90, max: 99 }, quantity: 1 }];
    const targets = { GK: 1, DEF: 4, MID: 4, FWD: 2 };
    const clubIds = ["club-1", "club-2"];

    // Club 1 já tem 1 atleta 90-99 (cota satisfeita 1/1), ainda há 1 excedente global e vagas livres
    const allocsWithOne = new Map<string, FeasibilityPlayerInput[]>([
      ["club-1", [pool.find((p) => p.id === "cf-95")!]],
      ["club-2", []],
    ]);

    const snap = computeClubOverallFreeSlotsSnapshot({
      clubId: "club-1",
      clubIds,
      totalSquadTarget: 11,
      overallRules: rules,
      pool,
      allocationsByClub: allocsWithOne,
    });
    assert.equal(snap.freeOverallSlotsTotal, 10);
    assert.equal(snap.freeOverallSlotsRemaining, 10);
    assert.equal(snap.rules[0]?.isQuotaMetInClub, true);
    assert.equal(snap.rules[0]?.globalSurplusRemaining, 1);

    // Candidato fora da pool oficial deve ser bloqueado com PLAYER_NOT_IN_POOL (A04-04)
    const outsidePoolCheck = evaluatePreAllocationCandidate({
      clubId: "club-1",
      candidate: { id: "ghost-player", category: "FWD", overall: 95 },
      positionTargets: targets,
      overallRules: rules,
      pool,
      allocationsByClub: allocsWithOne,
      clubIds,
    });
    assert.equal(outsidePoolCheck.allowed, false);
    assert.equal(outsidePoolCheck.reasonCode, "PLAYER_NOT_IN_POOL");

    // Deve PERMITIR um 2º atleta 90-99 para club-1 usando 1 vaga livre + o 1 excedente global
    const allowSecond = evaluatePreAllocationCandidate({
      clubId: "club-1",
      candidate: pool.find((p) => p.id === "cf-93")!,
      positionTargets: targets,
      overallRules: rules,
      pool,
      allocationsByClub: allocsWithOne,
      clubIds,
    });
    assert.equal(allowSecond.allowed, true);
    assert.equal(allowSecond.usesFreeSlot, true);

    // Se a pool tiver apenas 2 atletas 90-99 (globalSurplusRemaining = 0), deve BLOQUEAR o 2º para club-1
    const tightPool = pool.filter((p) => p.id !== "cf-91");
    const blockNoSurplus = evaluatePreAllocationCandidate({
      clubId: "club-1",
      candidate: tightPool.find((p) => p.id === "cf-93")!,
      positionTargets: targets,
      overallRules: rules,
      pool: tightPool,
      allocationsByClub: allocsWithOne,
      clubIds,
    });
    assert.equal(blockNoSurplus.allowed, false);
    assert.equal(blockNoSurplus.reasonCode, "NO_GLOBAL_OVERALL_SURPLUS");

    // Guarda 2D: 2 clubes, 90-99: 2 com apenas 2 GK 95 + 2 MID 95.
    // Club 1 já pegou 1 MID 95; tentar pegar o 2º MID 95 quebra a viabilidade 2D da sala (deixaria Club 2 precisando de 2 GK!)
    const tight2DPool: FeasibilityPlayerInput[] = [
      { id: "gk-95-a", category: "GK", overall: 95 },
      { id: "gk-95-b", category: "GK", overall: 95 },
      { id: "cm-95-a", category: "MID", overall: 95 },
      { id: "cm-95-b", category: "MID", overall: 95 },
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `d-${i}`,
        category: "DEF" as const,
        overall: 78,
      })),
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `m-${i}`,
        category: "MID" as const,
        overall: 78,
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `f-${i}`,
        category: "FWD" as const,
        overall: 78,
      })),
    ];
    const block2D = evaluatePreAllocationCandidate({
      clubId: "club-1",
      candidate: tight2DPool.find((p) => p.id === "cm-95-b")!,
      positionTargets: targets,
      overallRules: [{ id: "ovr-90", range: { min: 90, max: 99 }, quantity: 2 }],
      pool: tight2DPool,
      allocationsByClub: new Map([
        ["club-1", [tight2DPool.find((p) => p.id === "cm-95-a")!]],
        ["club-2", []],
      ]),
      clubIds,
    });
    assert.equal(block2D.allowed, false);
    assert.equal(block2D.reasonCode, "ROOM_2D_INFEASIBLE");
  });

  it("DRF-VIA-02 (T01-01): simulateBalancedDraft usa solver 2D e resolve setup apertado (2 GK 95 + 2 MID 95) sem falhas para múltiplas seeds", () => {
    const tightPlayers: DraftPlayer[] = [
      { id: "gk-95-1", name: "Buffon", position: "GK", overall: 95, nationality: "Italy", originalClub: "JUV" },
      { id: "gk-95-2", name: "Cech", position: "GK", overall: 95, nationality: "Czech", originalClub: "CHE" },
      { id: "cm-95-1", name: "Zidane", position: "CM", overall: 95, nationality: "France", originalClub: "RMA" },
      { id: "cm-95-2", name: "Kaka", position: "CM", overall: 95, nationality: "Brazil", originalClub: "MIL" },
      ...Array.from({ length: 8 }, (_, i) => ({
        id: `cb-${i}`,
        name: `Def ${i}`,
        position: "CB",
        overall: 78 + (i % 4),
        nationality: "Brazil",
        originalClub: "PES",
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `cm-${i}`,
        name: `Mid ${i}`,
        position: "CM",
        overall: 78 + (i % 4),
        nationality: "Brazil",
        originalClub: "PES",
      })),
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `cf-${i}`,
        name: `Fwd ${i}`,
        position: "CF",
        overall: 78 + (i % 4),
        nationality: "Brazil",
        originalClub: "PES",
      })),
    ];

    const clubs: DraftClub[] = [
      { id: "club-1", name: "Arsenal", abbreviation: "ARS", logoUrl: "" },
      { id: "club-2", name: "Chelsea", abbreviation: "CHE", logoUrl: "" },
    ];
    const setup: DraftSetupContext = {
      optFileName: "tight-2d.opt",
      positionCounts: { goalkeepers: 1, defenders: 4, midfielders: 4, forwards: 2 },
      selectedClubs: clubs,
      selectedPlayers: tightPlayers,
      overallRules: [{ id: "ovr-90", range: { min: 90, max: 99 }, quantity: 2 }],
      preAllocatedPlayers: [],
      divisions: [],
      marketWindowRegime: "always_open",
      currencySymbol: "€",
    };

    for (const seed of ["SEED-A", "SEED-B", "SEED-C", "LEGACY-2026-01", "TIGHT-99"]) {
      const cfg = { ...createInitialDraftConfig(["club-1", "club-2"]), seed };
      const sim = simulateBalancedDraft(setup, cfg);
      assert.equal(sim.hasHardRuleFailures, false, `Falhou para seed ${seed}`);
      assert.equal(sim.metrics.clubsMeetingAllRules, 2);
      for (const res of sim.clubResults) {
        assert.equal(res.positionCounts.GK, 1);
        assert.equal(res.overallRuleCompliance[0]?.actual, 2);
      }
    }
  });

  it("CMP-DIV-01 / DRF-CFG-01 (T01-04, T01-05): resolveClubOrder e balanced_auto respeitam division.clubIds/club.divisionId e são invariantes à ordem de entrada", () => {
    const clubsOrderA: DraftClub[] = [
      { id: "c-alpha", name: "Alpha", abbreviation: "ALP", logoUrl: "", divisionId: "div-b" },
      { id: "c-beta", name: "Beta", abbreviation: "BET", logoUrl: "", divisionId: "div-a" },
      { id: "c-gamma", name: "Gamma", abbreviation: "GAM", logoUrl: "", divisionId: "div-b" },
      { id: "c-delta", name: "Delta", abbreviation: "DEL", logoUrl: "", divisionId: "div-a" },
    ];
    const clubsOrderB = [...clubsOrderA].reverse();

    const divisions: DraftDivisionContext[] = [
      {
        id: "div-a",
        name: "Série A",
        acronym: "SRA",
        divisionLevel: 1,
        clubsCount: 2,
        color: "#9cff93",
        clubIds: ["c-beta", "c-delta"],
      },
      {
        id: "div-b",
        name: "Série B",
        acronym: "SRB",
        divisionLevel: 2,
        clubsCount: 2,
        color: "#00e3fd",
        clubIds: ["c-alpha", "c-gamma"],
      },
    ];

    const cfg = {
      clubOrderMode: "by_division" as const,
      divisionPriority: "lower_first" as const,
      manualClubOrder: [] as string[],
      seed: "DIV-INVARIANCE-01",
    };

    const resA = resolveClubOrder(clubsOrderA, cfg, divisions);
    const resB = resolveClubOrder(clubsOrderB, cfg, divisions);

    // Mesma ordem de turnos independente da ordem de entrada
    assert.deepEqual(
      resA.orderedClubs.map((c) => c.id),
      resB.orderedClubs.map((c) => c.id),
    );
    // Divisão inferior (Série B = alpha, gamma) vem antes de Série A (beta, delta)
    assert.deepEqual(
      new Set(resA.orderedClubs.slice(0, 2).map((c) => c.id)),
      new Set(["c-alpha", "c-gamma"]),
    );
    assert.equal(resA.divisionByClubId.get("c-alpha"), "SRB");
    assert.equal(resA.divisionByClubId.get("c-beta"), "SRA");

    // Também invariante no fallback sem clubIds nem divisionId
    const bareDivisions: DraftDivisionContext[] = [
      { id: "div-a", name: "Série A", acronym: "SRA", divisionLevel: 1, clubsCount: 2, color: "#9cff93" },
      { id: "div-b", name: "Série B", acronym: "SRB", divisionLevel: 2, clubsCount: 2, color: "#00e3fd" },
    ];
    const bareClubsA = clubsOrderA.map(({ divisionId: _d, ...rest }) => rest);
    const bareClubsB = [...bareClubsA].reverse();
    const bareResA = resolveClubOrder(bareClubsA, cfg, bareDivisions);
    const bareResB = resolveClubOrder(bareClubsB, cfg, bareDivisions);
    assert.deepEqual(
      bareResA.orderedClubs.map((c) => c.id),
      bareResB.orderedClubs.map((c) => c.id),
    );

    // Fingerprint idêntico independente da ordem de entrada de selectedClubs
    const baseCfg = createInitialDraftConfig(clubsOrderA.map((c) => c.id));
    const fpA = computeDraftSnapshotFingerprint(
      {
        optFileName: null,
        positionCounts: { goalkeepers: 1, defenders: 4, midfielders: 4, forwards: 2 },
        selectedClubs: clubsOrderA,
        selectedPlayers: [],
        overallRules: [],
        preAllocatedPlayers: [],
        divisions,
        marketWindowRegime: "always_open",
        currencySymbol: "€",
      },
      baseCfg,
    );
    const fpB = computeDraftSnapshotFingerprint(
      {
        optFileName: null,
        positionCounts: { goalkeepers: 1, defenders: 4, midfielders: 4, forwards: 2 },
        selectedClubs: clubsOrderB,
        selectedPlayers: [],
        overallRules: [],
        preAllocatedPlayers: [],
        divisions,
        marketWindowRegime: "always_open",
        currencySymbol: "€",
      },
      baseCfg,
    );
    assert.equal(fpA, fpB);

    // T01-05: balanced_auto em DraftRoomState com clubes em ordem lower_first não inverte divisionLabel
    const room = makeRoomState("balanced_auto");
    room.clubs = [
      {
        ...room.clubs[0]!,
        id: "club-b",
        name: "Série B FC",
        divisionId: "div-2",
        divisionName: "Série B",
        divisionLevel: 2,
        orderIndex: 0,
      },
      {
        ...room.clubs[1]!,
        id: "club-a",
        name: "Série A FC",
        divisionId: "div-1",
        divisionName: "Série A",
        divisionLevel: 1,
        orderIndex: 1,
      },
    ];
    const started = startDraftRoom(room, actor, nowMs);
    assert.equal(started.ok, true);
    const sim = started.state.balancedSimulation!;
    const resClubA = sim.clubResults.find((r) => r.club.id === "club-a");
    const resClubB = sim.clubResults.find((r) => r.club.id === "club-b");
    assert.equal(resClubA?.divisionLabel, "D1");
    assert.equal(resClubB?.divisionLabel, "D2");
  });

  it("DRF-FIN-01 / FIN-VAL-01 / FIN-LED-03 (A08-03, A08-04, A11-02, A14-01): zera tabela hardcoded 1M..14M e valida viabilidade financeira clube a clube com déficit exato e congestão", () => {
    // 1. Sem tabela OVR ativa: ignora tabela antiga (10M/14M) e usa estritamente piso fixo >= 1
    assert.equal(computeOpeningBidByOvr(95, true, 1_500_000), 1_500_000);
    assert.equal(
      computeOpeningBidByOvr(95, true, 1_500_000, {
        ovrReferenceValueEnabled: false,
        ovrReferenceValueTiers: SAMPLE_OVR_TIERS,
        openingBidOvrPercent: 50,
      }),
      1_500_000,
    );
    // Piso efetivo nunca cai abaixo de 1 (FIN-LED-03)
    assert.equal(
      computeOpeningAuctionBid(50, {
        openingBidMode: "ovr_reference_pct",
        fixedOpeningBid: 1,
        openingBidOvrPercent: 10,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: [
          { id: "tiny", minOverall: 1, maxOverall: 99, referenceValue: 1 },
        ],
      }),
      1,
    );
    // Com tabela OVR ativa: 50% de 20M = 10M (half_up em BigInt)
    assert.equal(
      computeOpeningAuctionBid(92, {
        openingBidMode: "ovr_reference_pct",
        fixedOpeningBid: 1_000_000,
        openingBidOvrPercent: 50,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: SAMPLE_OVR_TIERS,
      }),
      10_000_000,
    );

    const pool = toFeasibilityPool(makePool());
    const baseClubs = [
      {
        clubId: "club-1",
        initialBudget: 15_000_000,
        remainingPositions: { GK: 1, DEF: 4, MID: 4, FWD: 2 },
        remainingOverallRules: { "ovr-90": 1 },
        remainingSlots: 11,
      },
      {
        clubId: "club-2",
        initialBudget: 8_000_000,
        remainingPositions: { GK: 1, DEF: 4, MID: 4, FWD: 2 },
        remainingOverallRules: { "ovr-90": 1 },
        remainingSlots: 11,
      },
    ];
    const rules = [{ id: "ovr-90", range: { min: 90, max: 99 }, quantity: 1 }];

    // 2. Modo fixo (piso 1M × 11 = 11M): club-1 ok (15M), club-2 déficit exato de 3M
    const fixedCheck = checkOpeningAuctionFinancialFeasibility({
      availablePool: pool,
      clubs: baseClubs,
      overallRules: rules,
      pricingPolicy: {
        openingBidMode: "fixed",
        fixedOpeningBid: 1_000_000,
        ovrReferenceValueEnabled: false,
      },
    });
    assert.equal(fixedCheck.feasible, false);
    assert.equal(fixedCheck.blockingReason, "INSUFFICIENT_CLUB_BUDGET");
    assert.equal(fixedCheck.clubDeficits.length, 1);
    assert.equal(fixedCheck.clubDeficits[0]?.clubId, "club-2");
    assert.equal(fixedCheck.clubDeficits[0]?.minRequiredBudget, 11_000_000);
    assert.equal(fixedCheck.clubDeficits[0]?.deficit, 3_000_000);

    // 3. Rejeita piso fixo = 0 (FIN-LED-03 / A14-01) e modo % OVR sem tabela ativa
    assert.equal(
      checkOpeningAuctionFinancialFeasibility({
        availablePool: pool,
        clubs: baseClubs,
        overallRules: rules,
        pricingPolicy: {
          openingBidMode: "fixed",
          fixedOpeningBid: 0,
          ovrReferenceValueEnabled: false,
        },
      }).blockingReason,
      "INVALID_PRICING_POLICY",
    );
    assert.equal(
      checkOpeningAuctionFinancialFeasibility({
        availablePool: pool,
        clubs: baseClubs,
        overallRules: rules,
        pricingPolicy: {
          openingBidMode: "ovr_reference_pct",
          fixedOpeningBid: 1_000_000,
          openingBidOvrPercent: 50,
          ovrReferenceValueEnabled: false,
          ovrReferenceValueTiers: SAMPLE_OVR_TIERS,
        },
      }).blockingReason,
      "INVALID_PRICING_POLICY",
    );

    assert.equal(
      checkOpeningAuctionFinancialFeasibility({
        availablePool: pool,
        clubs: baseClubs,
        overallRules: rules,
        pricingPolicy: {
          openingBidMode: "ovr_reference_pct",
          fixedOpeningBid: 1_000_000,
          openingBidOvrPercent: 50,
          ovrReferenceValueEnabled: true,
          ovrReferenceValueTiers: [
            { id: "ov1", minOverall: 80, maxOverall: 95, referenceValue: 10_000_000 },
            { id: "ov2", minOverall: 90, maxOverall: 99, referenceValue: 20_000_000 },
          ],
        },
      }).blockingReason,
      "INVALID_PRICING_POLICY",
    );

    // No modo fixo (!useOvrReferenceOpeningBid), openingBid maior do atleta atual NÃO infla reserva das vagas futuras
    const fixedEvaluator = createDraftFeasibilityEvaluator({
      availablePool: pool.map((p) => ({
        ...p,
        openingBid: p.overall >= 90 ? 5_000_000 : 1_000_000,
      })),
      clubs: [
        {
          clubId: "club-1",
          remainingPositions: { GK: 1, DEF: 4, MID: 4, FWD: 2 },
          remainingOverallRules: { "ovr-90": 1 },
          remainingSlots: 11,
        },
      ],
      overallRules: rules,
    });
    const fixedBudgetRes = fixedEvaluator.checkAuctionBudgetAfterWin({
      clubId: "club-1",
      player: { id: "p-29", category: "FWD", overall: 92, openingBid: 5_000_000 },
      bidAmount: 5_000_000,
      budgetsByClubId: new Map([["club-1", 15_000_000]]),
      minReservePerSlot: 1_000_000,
      useOvrReferenceOpeningBid: false,
    });
    assert.equal(fixedBudgetRes.minRequiredReserve, 10_000_000);
    assert.equal(fixedBudgetRes.maxAllowedBid, 5_000_000);
    assert.equal(fixedBudgetRes.clubAffordable, true);

    // 4. Modo % OVR ativo: exige 1 atleta 90+ (10M) + 10 atletas 70..79 (1M cada) = 20M mínimo individual
    const ovrCheck = checkOpeningAuctionFinancialFeasibility({
      availablePool: pool,
      clubs: [
        { ...baseClubs[0]!, initialBudget: 100_000_000 },
        { ...baseClubs[1]!, initialBudget: 19_000_000 },
      ],
      overallRules: rules,
      pricingPolicy: {
        openingBidMode: "ovr_reference_pct",
        fixedOpeningBid: 1_000_000,
        openingBidOvrPercent: 50,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: SAMPLE_OVR_TIERS,
      },
    });
    assert.equal(ovrCheck.feasible, false);
    assert.equal(ovrCheck.blockingReason, "INSUFFICIENT_CLUB_BUDGET");
    assert.equal(ovrCheck.clubDeficits[0]?.clubId, "club-2");
    assert.equal(ovrCheck.clubDeficits[0]?.minRequiredBudget, 20_000_000);
    assert.equal(ovrCheck.clubDeficits[0]?.deficit, 1_000_000);

    // 5. Congestão global: ambos clubes conseguem isoladamente com 1 atleta barato (1M) + 1 caro (5M) = 6M,
    // mas só há 1 atleta barato na pool → sala inteira exige 1M + 5M + 5M + 5M = 16M > 6M + 6M = 12M
    const congestionPool: FeasibilityPlayerInput[] = [
      { id: "gk-low", category: "GK", overall: 65 },
      { id: "gk-hi", category: "GK", overall: 85 },
      { id: "cf-hi-1", category: "FWD", overall: 85 },
      { id: "cf-hi-2", category: "FWD", overall: 85 },
    ];
    const congestionCheck = checkOpeningAuctionFinancialFeasibility({
      availablePool: congestionPool,
      clubs: [
        {
          clubId: "c1",
          initialBudget: 6_000_000,
          remainingPositions: { GK: 1, DEF: 0, MID: 0, FWD: 1 },
          remainingOverallRules: {},
          remainingSlots: 2,
        },
        {
          clubId: "c2",
          initialBudget: 6_000_000,
          remainingPositions: { GK: 1, DEF: 0, MID: 0, FWD: 1 },
          remainingOverallRules: {},
          remainingSlots: 2,
        },
      ],
      overallRules: [],
      pricingPolicy: {
        openingBidMode: "ovr_reference_pct",
        fixedOpeningBid: 1_000_000,
        openingBidOvrPercent: 50,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: SAMPLE_OVR_TIERS,
      },
    });
    assert.equal(congestionCheck.feasible, false);
    assert.equal(congestionCheck.blockingReason, "ROOM_BUDGET_CONGESTION");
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

    const wrongTurn = validateDraftPick(liveState, {
      clubId: "club-2",
      playerId: "p-29",
      nowMs,
    });
    assert.equal(wrongTurn.valid, false);
    assert.ok(wrongTurn.errors.some((v) => v.code === "DRAFT_NOT_CLUB_TURN"));
    const translated = formatDraftRuleViolation(wrongTurn.errors[0]!);
    assert.ok(translated.title.length > 0);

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

  it("DRF-FIN-01 / AUC-BID-01..04 / AUC-SNP-01 (A14-16): validateAuctionNomination, leilão com anti-sniping e advanceOpeningAuctionSchedule sem duplicar roundNumber", () => {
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

    // validateAuctionNomination (função pura única A14-16)
    const okNom = validateAuctionNomination(started.state, {
      clubId: "club-1",
      playerId: "p-29",
      openingBidOverride: 12_000_000,
      nowMs,
    });
    assert.equal(okNom.valid, true);
    assert.equal(okNom.openingBid, 12_000_000);

    const lowNom = validateAuctionNomination(started.state, {
      clubId: "club-1",
      playerId: "p-29",
      openingBidOverride: 500,
      nowMs,
    });
    assert.equal(lowNom.valid, false);
    assert.equal(lowNom.code, "DRAFT_AUCTION_BID_TOO_LOW");

    const badNom = nominateAuctionPlayer(started.state, {
      clubId: "club-1",
      playerId: "p-29",
      actor,
      openingBidOverride: 0,
      nowMs,
    });
    assert.equal(badNom.ok, false);
    assert.equal(badNom.code, "DRAFT_AUCTION_INVALID_AMOUNT");

    // advanceOpeningAuctionSchedule gera nova rodada inteira (lastRound + 1) sem duplicar clube na mesma rodada
    const initialSchedule: DraftTurnSlot[] = [
      {
        slotIndex: 0,
        overallPickNumber: 1,
        roundNumber: 1,
        pickInRound: 1,
        clubId: "club-1",
        requiredCategory: null,
        status: "active",
        pickId: null,
      },
      {
        slotIndex: 1,
        overallPickNumber: 2,
        roundNumber: 1,
        pickInRound: 2,
        clubId: "club-2",
        requiredCategory: null,
        status: "pending",
        pickId: null,
      },
    ];
    // club-2 já completou o elenco (2/2), club-1 ainda precisa (1/2)
    const advanced = advanceOpeningAuctionSchedule({
      schedule: initialSchedule,
      completedSlotIndex: 0,
      pickId: "pick-1",
      clubOrder: ["club-1", "club-2"],
      targetSquadSize: 2,
      picksCountByClub: new Map([
        ["club-1", 1],
        ["club-2", 2],
      ]),
      remainingPoolCount: 10,
    });
    assert.equal(advanced.isCompleted, false);
    assert.equal(advanced.nextSchedule[1]?.status, "skipped");
    assert.equal(advanced.nextSchedule[2]?.roundNumber, 2);
    assert.equal(advanced.nextSchedule[2]?.clubId, "club-1");
    assert.equal(advanced.nextSchedule[2]?.status, "active");
    assert.equal(advanced.nextSlotIndex, 2);
  });

  it("SQD-OVR-01 / SQD-PLY-01 / FIN-MOE-01 (T01-09): deriveFeasibleCatalogDraftRules opera sem piso 70 em pool 45..68, rejeita SWB e formata moeda B/M/K", () => {
    assert.equal(DRAFT_MAX_SHORTLIST_LENGTH, 60);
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

    // Pool inteiramente abaixo de 70 OVR (45..68) deve derivar faixas factíveis (não [])
    const lowOvrPool: DraftPlayer[] = [];
    const lowSpecs: Array<{ pos: string; count: number }> = [
      { pos: "GK", count: 6 },
      { pos: "CB", count: 16 },
      { pos: "CM", count: 16 },
      { pos: "CF", count: 10 },
    ];
    let seq = 1;
    for (const spec of lowSpecs) {
      for (let i = 0; i < spec.count; i += 1) {
        lowOvrPool.push({
          id: `low-${seq}`,
          name: `Amador ${seq}`,
          position: spec.pos,
          overall: 45 + ((seq * 7) % 24), // 45..68
          nationality: "Brazil",
          originalClub: "Liga Amadora",
        });
        seq += 1;
      }
    }

    const derived = deriveFeasibleCatalogDraftRules(2, lowOvrPool);
    assert.ok(derived.overallRules.length > 0);
    assert.ok(derived.overallRules.some((r) => r.range.min < 70));
    const derivedCheck = checkInitialDraftSetupFeasibility({
      availablePool: toFeasibilityPool(lowOvrPool),
      clubs: [0, 1].map((idx) => ({
        clubId: `c-${idx}`,
        remainingPositions: {
          GK: derived.positionCounts.goalkeepers,
          DEF: derived.positionCounts.defenders,
          MID: derived.positionCounts.midfielders,
          FWD: derived.positionCounts.forwards,
        },
        remainingOverallRules: Object.fromEntries(
          derived.overallRules.map((r) => [r.id, r.quantity]),
        ),
        remainingSlots:
          derived.positionCounts.goalkeepers +
          derived.positionCounts.defenders +
          derived.positionCounts.midfielders +
          derived.positionCounts.forwards,
      })),
      overallRules: derived.overallRules,
    });
    assert.equal(derivedCheck.feasible, true);
  });

  it("MKT-TRF-02 (T03-07): propaga marketWindowRegime real do configSnapshot em buildDraftSetupContextFromState", () => {
    const baseState = makeRoomState("snake");
    assert.equal(
      buildDraftSetupContextFromState(baseState).marketWindowRegime,
      "always_open",
    );

    const fixedState: DraftRoomState = {
      ...baseState,
      config: { ...baseState.config, marketWindowRegime: "fixed_windows" },
    };
    const closedState: DraftRoomState = {
      ...baseState,
      config: { ...baseState.config, marketWindowRegime: "closed" },
    };

    assert.equal(
      buildDraftSetupContextFromState(fixedState).marketWindowRegime,
      "fixed_windows",
    );
    assert.equal(
      buildDraftSetupContextFromState(closedState).marketWindowRegime,
      "closed",
    );

    const resClosed = changeLobbyDraftMode(
      closedState,
      "opening_auction",
      actor,
      nowMs,
    );
    assert.equal(resClosed.ok, true);
    assert.equal(resClosed.state.config.marketWindowRegime, "closed");
  });

  it("FIN-CAP-01 / AUC-BID-04 (A14-02): bloqueia nomeação e lance no opening_auction quando salaryCapExceedAction = block_signings (considerando reserva salarial das vagas restantes)", () => {
    const lobby = makeRoomState("opening_auction");
    const salaryTiers = [
      { id: "s1", minOverall: 90, maxOverall: 99, salaryPerRound: 500_000 },
      { id: "s2", minOverall: 80, maxOverall: 89, salaryPerRound: 200_000 },
      { id: "s3", minOverall: 1, maxOverall: 79, salaryPerRound: 50_000 },
    ];
    // 11 vagas: 1 atleta de 500k + 10 vagas restantes × 50k (piso) = 1.000.000 > teto 900.000 -> bloqueia!
    const started = startDraftRoom(
      {
        ...lobby,
        config: {
          ...lobby.config,
          salariesEnabled: true,
          ovrSalaryTiers: salaryTiers,
          salaryCapEnabled: true,
          salaryCapAmount: 900_000,
          salaryCapExceedAction: "block_signings",
        },
      },
      actor,
      nowMs,
    );
    assert.equal(started.ok, true);

    // Nomeação de p-29 (OVR 92 -> 500k; 500k + 10*50k = 1M > 900k) deve falhar com DRAFT_AUCTION_SALARY_CAP_EXCEEDED
    const blockedNom = validateDraftPick(started.state, {
      clubId: "club-1",
      playerId: "p-29",
      nowMs,
    });
    assert.equal(blockedNom.valid, false);
    assert.ok(
      blockedNom.errors.some(
        (v) => v.code === "DRAFT_AUCTION_SALARY_CAP_EXCEEDED",
      ),
    );
    const formattedCap = formatDraftRuleViolation(
      blockedNom.errors.find(
        (v) => v.code === "DRAFT_AUCTION_SALARY_CAP_EXCEEDED",
      )!,
    );
    assert.ok(formattedCap.title.includes("Teto salarial"));

    // Nomeação de atleta OVR 82 (200k + 10*50k = 700k <= 900k) deve passar
    const midPlayer = started.state.pool.find(
      (p) => p.overall >= 80 && p.overall <= 85,
    )!;
    const okNom = validateDraftPick(started.state, {
      clubId: "club-1",
      playerId: midPlayer.id,
      nowMs,
    });
    assert.equal(okNom.valid, true);

    // Em modo fine (não block_signings), não bloqueia nomeação nem lance
    const fineState: DraftRoomState = {
      ...started.state,
      config: {
        ...started.state.config,
        salaryCapExceedAction: "fine",
      },
    };
    const fineNom = validateDraftPick(fineState, {
      clubId: "club-1",
      playerId: "p-29",
      nowMs,
    });
    assert.equal(fineNom.valid, true);

    // Em lance competitivo: simula lote aberto de OVR 92 -> club-2 bloqueado por block_signings
    const openLotState = nominateAuctionPlayer(fineState, {
      clubId: "club-1",
      playerId: "p-29",
      actor,
      nowMs,
    });
    assert.equal(openLotState.ok, true);
    const strictBidState: DraftRoomState = {
      ...openLotState.state,
      config: {
        ...openLotState.state.config,
        salaryCapExceedAction: "block_signings",
      },
    };
    const blockedBid = validateOpeningAuctionBid(strictBidState, {
      clubId: "club-2",
      amount:
        strictBidState.activeAuction!.currentBid +
        strictBidState.activeAuction!.minIncrement,
      nowMs: nowMs + 1_000,
    });
    assert.equal(blockedBid.valid, false);
    assert.ok(
      blockedBid.errors.some(
        (v) => v.code === "DRAFT_AUCTION_SALARY_CAP_EXCEEDED",
      ),
    );
  });

  it("DRF-CFG-01 (T01-10): validateOpeningAuctionBid emite warning DRAFT_OVR_BALANCE_ADVISORY simétrico ao validateDraftPick", () => {
    const lobby = makeRoomState("opening_auction");
    const started = startDraftRoom(
      {
        ...lobby,
        config: {
          ...lobby.config,
          balanceOvrEnabled: true,
          maxOvrSpreadTenths: 10, // 1.0 OVR de tolerância
        },
      },
      actor,
      nowMs,
    );
    assert.equal(started.ok, true);

    // Club-2 já possui 2 craques (p-29 CF OVR 92, p-17 CM OVR 88) e club-1 possui 2 jogadores mais baixos (p-15 CB OVR 70, p-16 CB OVR 70)
    const stateWithPicks: DraftRoomState = {
      ...started.state,
      picks: [
        {
          id: "pk-1",
          federationId: "fed-1",
          sequence: 1,
          overallPickNumber: 1,
          roundNumber: 1,
          clubId: "club-1",
          playerId: "p-15",
          playerName: "Atleta CB 15",
          playerPosition: "CB",
          category: "DEF",
          overall: 70,
          nationality: "Brazil",
          originalClub: "PES FC",
          source: "auction_win",
          pricePaid: 1_000_000,
          pickedByName: "T1",
          pickedAtMs: nowMs,
          configVersion: 1,
        },
        {
          id: "pk-2",
          federationId: "fed-1",
          sequence: 2,
          overallPickNumber: 2,
          roundNumber: 1,
          clubId: "club-1",
          playerId: "p-16",
          playerName: "Atleta CB 16",
          playerPosition: "CB",
          category: "DEF",
          overall: 70,
          nationality: "Brazil",
          originalClub: "PES FC",
          source: "auction_win",
          pricePaid: 1_000_000,
          pickedByName: "T1",
          pickedAtMs: nowMs,
          configVersion: 1,
        },
        {
          id: "pk-3",
          federationId: "fed-1",
          sequence: 3,
          overallPickNumber: 3,
          roundNumber: 2,
          clubId: "club-2",
          playerId: "p-29",
          playerName: "Atleta CF 29",
          playerPosition: "CF",
          category: "FWD",
          overall: 92,
          nationality: "Brazil",
          originalClub: "PES FC",
          source: "auction_win",
          pricePaid: 2_000_000,
          pickedByName: "T2",
          pickedAtMs: nowMs,
          configVersion: 1,
        },
        {
          id: "pk-4",
          federationId: "fed-1",
          sequence: 4,
          overallPickNumber: 4,
          roundNumber: 2,
          clubId: "club-2",
          playerId: "p-17",
          playerName: "Atleta CM 17",
          playerPosition: "CM",
          category: "MID",
          overall: 88,
          nationality: "Brazil",
          originalClub: "PES FC",
          source: "auction_win",
          pricePaid: 2_000_000,
          pickedByName: "T2",
          pickedAtMs: nowMs,
          configVersion: 1,
        },
      ],
      activeAuction: {
        id: "lot-adv-1",
        slotIndex: 0,
        overallPickNumber: 5,
        roundNumber: 3,
        nominatedByClubId: "club-1",
        playerId: "p-18",
        playerName: "Atleta CM 18",
        playerPosition: "CM",
        category: "MID",
        overall: 86,
        nationality: "Brazil",
        originalClub: "PES FC",
        openingBid: 1_000_000,
        currentBid: 1_000_000,
        leadingClubId: "club-1",
        minIncrement: 500_000,
        endsAtMs: nowMs + 45_000,
        bids: [],
      },
    };

    const bidValidation = validateOpeningAuctionBid(stateWithPicks, {
      clubId: "club-2",
      amount: 1_500_000,
      nowMs: nowMs + 1_000,
    });
    assert.equal(bidValidation.valid, true);
    assert.ok(
      bidValidation.warnings.some(
        (w) => w.code === "DRAFT_OVR_BALANCE_ADVISORY",
      ),
    );
  });

  it("DRF-TMO-01 / A14-06 / A14-13: advanceOpeningAuctionSchedule aceita slotStatus skipped e selectAutoPickCandidate faz short-circuit determinístico por overall DESC", () => {
    const schedule: DraftTurnSlot[] = [
      {
        slotIndex: 0,
        overallPickNumber: 1,
        roundNumber: 1,
        pickInRound: 1,
        clubId: "club-1",
        requiredCategory: null,
        status: "active",
        pickId: null,
      },
      {
        slotIndex: 1,
        overallPickNumber: 2,
        roundNumber: 1,
        pickInRound: 2,
        clubId: "club-2",
        requiredCategory: null,
        status: "pending",
        pickId: null,
      },
    ];
    // Slot 0 é pulado sem candidato e club-2 já fechou o elenco -> cria rodada 2 só para club-1
    const skippedRes = advanceOpeningAuctionSchedule({
      schedule,
      completedSlotIndex: 0,
      pickId: null,
      slotStatus: "skipped",
      clubOrder: ["club-1", "club-2"],
      targetSquadSize: 2,
      picksCountByClub: new Map([
        ["club-1", 1],
        ["club-2", 2],
      ]),
      remainingPoolCount: 5,
    });
    assert.equal(skippedRes.isCompleted, false);
    assert.equal(skippedRes.nextSchedule[0]?.status, "skipped");
    assert.equal(skippedRes.nextSchedule[0]?.pickId, null);
    assert.equal(skippedRes.nextSchedule[1]?.status, "skipped");
    assert.equal(skippedRes.nextSchedule[2]?.clubId, "club-1");
    assert.equal(skippedRes.nextSchedule[2]?.status, "active");

    // Short-circuit best_fit seleciona o maior OVR válido na pool
    const lobby = makeRoomState("snake");
    const started = startDraftRoom(lobby, actor, nowMs);
    const best = selectAutoPickCandidate(
      started.state,
      "club-1",
      "best_fit",
      nowMs,
    );
    assert.notEqual(best, null);
    assert.equal(best?.source, "auto_pick_best");
    const maxOvrInPool = Math.max(...started.state.pool.map((p) => p.overall));
    assert.equal(best?.player.overall, maxOvrInPool);
  });

  it("DRF-CFG-01 / A03-05 [regressão 6C]: campo aditivo DraftPlayer.growthType não altera computeDraftSnapshotFingerprint", () => {
    const roomWithoutGrowth = makeRoomState("snake");
    const setupWithout = buildDraftSetupContextFromState(roomWithoutGrowth);
    const setupWithGrowth: DraftSetupContext = {
      ...setupWithout,
      selectedPlayers: setupWithout.selectedPlayers.map((p, idx) => ({
        ...p,
        growthType: idx % 2 === 0 ? 51 : null,
      })),
    };
    const cfg = createInitialDraftConfig(
      setupWithout.selectedClubs.map((c) => c.id),
    );

    assert.equal(
      computeDraftSnapshotFingerprint(setupWithGrowth, cfg),
      computeDraftSnapshotFingerprint(setupWithout, cfg),
    );
  });
});
