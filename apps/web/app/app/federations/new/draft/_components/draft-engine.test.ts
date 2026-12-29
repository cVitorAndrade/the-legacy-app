import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeDraftSnapshotFingerprint,
  createSeededRng,
  deriveNextSeed,
  resolveClubOrder,
  simulateBalancedDraft,
} from "./draft-engine";
import {
  DRAFT_CONFIG_VERSION,
  DRAFT_ENGINE_VERSION,
  MAX_DRAFT_SEED_LENGTH,
  createInitialDraftConfig,
  resolveDraftPositionCategory,
  type DraftClub,
  type DraftDivisionContext,
  type DraftOverallRule,
  type DraftPlayer,
  type DraftPreAllocation,
  type DraftSetupContext,
} from "./draft-types";
import { validateDraftConfig } from "./draft-validation";

const SAMPLE_CLUBS: DraftClub[] = [
  { id: "rma", name: "Real Madrid", abbreviation: "RMA", logoUrl: "" },
  { id: "bar", name: "Barcelona", abbreviation: "BAR", logoUrl: "" },
  { id: "mun", name: "Manchester United", abbreviation: "MUN", logoUrl: "" },
  { id: "che", name: "Chelsea", abbreviation: "CHE", logoUrl: "" },
  { id: "juv", name: "Juventus", abbreviation: "JUV", logoUrl: "" },
  { id: "mil", name: "AC Milan", abbreviation: "MIL", logoUrl: "" },
];

const SAMPLE_CLUB_IDS = SAMPLE_CLUBS.map((club) => club.id);

const SAMPLE_OVERALL_RULES: DraftOverallRule[] = [
  { id: "ovr-elite", range: { min: 90, max: 99 }, quantity: 2 },
  { id: "ovr-great", range: { min: 85, max: 89 }, quantity: 4 },
  { id: "ovr-good", range: { min: 80, max: 84 }, quantity: 4 },
  { id: "ovr-common", range: { min: 70, max: 79 }, quantity: 6 },
];

const SAMPLE_PRE_ALLOCATIONS: DraftPreAllocation[] = [
  {
    id: "alloc-1",
    playerId: "23",
    name: "Nesta",
    positions: ["CB"],
    allocatedClubId: "mil",
    allocatedAt: "AC Milan",
    overall: 94,
  },
  {
    id: "alloc-2",
    playerId: "5",
    name: "Zidane",
    positions: ["AMF"],
    allocatedClubId: "rma",
    allocatedAt: "Real Madrid",
    overall: 95,
  },
  {
    id: "alloc-3",
    playerId: "13",
    name: "Buffon",
    positions: ["GK"],
    allocatedClubId: "juv",
    allocatedAt: "Juventus",
    overall: 96,
  },
  {
    id: "alloc-4",
    playerId: "2",
    name: "Ronaldinho",
    positions: ["SS"],
    allocatedClubId: "bar",
    allocatedAt: "Barcelona",
    overall: 98,
  },
];

const SAMPLE_DIVISIONS: DraftDivisionContext[] = [
  {
    id: "div-a",
    name: "Série A Elite",
    acronym: "SAE",
    divisionLevel: 1,
    clubsCount: 3,
    color: "#9cff93",
  },
  {
    id: "div-b",
    name: "Série B Acesso",
    acronym: "SRB",
    divisionLevel: 2,
    clubsCount: 3,
    color: "#00e3fd",
  },
];

function createSyntheticPool(): DraftPlayer[] {
  const players: DraftPlayer[] = [
    {
      id: "23",
      name: "Nesta",
      position: "CB",
      overall: 94,
      nationality: "Italy",
      originalClub: "AC Milan",
    },
    {
      id: "5",
      name: "Zidane",
      position: "AMF",
      overall: 95,
      nationality: "France",
      originalClub: "Real Madrid",
    },
    {
      id: "13",
      name: "Buffon",
      position: "GK",
      overall: 96,
      nationality: "Italy",
      originalClub: "Juventus",
    },
    {
      id: "2",
      name: "Ronaldinho",
      position: "SS",
      overall: 98,
      nationality: "Brazil",
      originalClub: "Barcelona",
    },
  ];

  const posSpecs: Array<{ pos: string; count: number }> = [
    { pos: "GK", count: 16 },
    { pos: "CB", count: 44 },
    { pos: "CMF", count: 58 },
    { pos: "CF", count: 34 },
  ];

  const ovrPattern = [
    93, 91, 90, 88, 87, 86, 85, 84, 83, 82, 81, 78, 77, 76, 75, 74, 73, 72,
  ];
  let seq = 100;

  for (const spec of posSpecs) {
    for (let i = 0; i < spec.count; i++) {
      const ovr = ovrPattern[i % ovrPattern.length]!;
      players.push({
        id: `p-${seq}`,
        name: `Player ${spec.pos} ${seq}`,
        position: spec.pos,
        overall: ovr,
        nationality: "Brazil",
        originalClub: "PES United",
      });
      seq++;
    }
  }

  return players;
}

function createSampleSetup(
  overrides: Partial<DraftSetupContext> = {},
): DraftSetupContext {
  return {
    optFileName: "KONAMI-WIN32PES6OPT",
    positionCounts: { goalkeepers: 2, defenders: 6, midfielders: 8, forwards: 4 },
    selectedClubs: SAMPLE_CLUBS,
    selectedPlayers: createSyntheticPool(),
    overallRules: SAMPLE_OVERALL_RULES.map((rule) => ({
      ...rule,
      range: { ...rule.range },
    })),
    preAllocatedPlayers: SAMPLE_PRE_ALLOCATIONS.map((item) => ({
      ...item,
      positions: [...item.positions],
    })),
    divisions: SAMPLE_DIVISIONS,
    marketWindowRegime: "fixed_windows",
    currencySymbol: "€",
    ...overrides,
  };
}

describe("resolveDraftPositionCategory & PRNG", () => {
  it("resolves valid PES 6 positions and returns null for unknown/empty positions", () => {
    assert.equal(resolveDraftPositionCategory("GK"), "GK");
    assert.equal(resolveDraftPositionCategory("cb"), "DEF");
    assert.equal(resolveDraftPositionCategory("AMF"), "MID");
    assert.equal(resolveDraftPositionCategory("SS"), "FWD");
    assert.equal(resolveDraftPositionCategory(""), null);
    assert.equal(resolveDraftPositionCategory("INVALID_POS"), null);
  });

  it("produces identical sequences for the same seed and increments sequential seeds beyond 4 digits", () => {
    const rngA = createSeededRng("LEGACY-2026-01");
    const rngB = createSeededRng("LEGACY-2026-01");
    assert.deepEqual(
      Array.from({ length: 10 }, () => rngA()),
      Array.from({ length: 10 }, () => rngB()),
    );
    assert.equal(deriveNextSeed("LEGACY-2026-01", 1), "LEGACY-2026-02");
    assert.equal(deriveNextSeed("LEGACY-2026-9999", 9999), "LEGACY-2026-10000");
    assert.equal(deriveNextSeed("CUSTOM", 2), deriveNextSeed("CUSTOM", 2));
  });
});

describe("resolveClubOrder", () => {
  it("deduplicates clubs in all modes and preserves exact manual order", () => {
    const duplicatedClubs = [...SAMPLE_CLUBS, SAMPLE_CLUBS[0]!, SAMPLE_CLUBS[1]!];
    const randomRes = resolveClubOrder(
      duplicatedClubs,
      {
        clubOrderMode: "random_seed",
        divisionPriority: "lower_first",
        manualClubOrder: [],
        seed: "SEED-DEDUP",
      },
      SAMPLE_DIVISIONS,
    );
    assert.equal(randomRes.orderedClubs.length, SAMPLE_CLUBS.length);

    const manual = ["mil", "juv", "bar"];
    const manualRes = resolveClubOrder(
      duplicatedClubs,
      {
        clubOrderMode: "manual",
        divisionPriority: "lower_first",
        manualClubOrder: manual,
        seed: "SEED-1",
      },
      SAMPLE_DIVISIONS,
    );
    assert.deepEqual(
      manualRes.orderedClubs.slice(0, 3).map((c) => c.id),
      manual,
    );
    assert.equal(manualRes.orderedClubs.length, SAMPLE_CLUBS.length);
  });

  it("groups lower division clubs first when divisionPriority is lower_first", () => {
    const { orderedClubs, divisionByClubId } = resolveClubOrder(
      SAMPLE_CLUBS,
      {
        clubOrderMode: "by_division",
        divisionPriority: "lower_first",
        manualClubOrder: [],
        seed: "SEED-DIV",
      },
      SAMPLE_DIVISIONS,
    );

    assert.deepEqual(
      orderedClubs.slice(0, 3).map((c) => divisionByClubId.get(c.id)),
      ["SRB", "SRB", "SRB"],
    );
    assert.deepEqual(
      orderedClubs.slice(3, 6).map((c) => divisionByClubId.get(c.id)),
      ["SAE", "SAE", "SAE"],
    );
  });
});

describe("simulateBalancedDraft", () => {
  it("is strictly invariant to input array ordering for clubs, players, and rules", () => {
    const setupA = createSampleSetup();
    const setupB = createSampleSetup({
      selectedClubs: [...setupA.selectedClubs].reverse(),
      selectedPlayers: [...setupA.selectedPlayers].reverse(),
      overallRules: [...setupA.overallRules].reverse(),
      preAllocatedPlayers: [...setupA.preAllocatedPlayers].reverse(),
    });
    const config = createInitialDraftConfig(SAMPLE_CLUB_IDS);

    const runA = simulateBalancedDraft(setupA, config);
    const runB = simulateBalancedDraft(setupB, config);

    assert.equal(runA.engineVersion, DRAFT_ENGINE_VERSION);
    assert.equal(runA.configVersion, DRAFT_CONFIG_VERSION);
    assert.equal(runA.isDryRun, true);
    assert.equal(runA.snapshotFingerprint, runB.snapshotFingerprint);
    assert.deepEqual(
      runA.clubResults.map((c) => ({
        club: c.club.id,
        players: c.players.map((p) => p.player.id),
      })),
      runB.clubResults.map((c) => ({
        club: c.club.id,
        players: c.players.map((p) => p.player.id),
      })),
    );
  });

  it("changes fingerprint when Step 1 inputs change so locked drafts are invalidated", () => {
    const setupA = createSampleSetup();
    const setupModified = createSampleSetup({
      positionCounts: { goalkeepers: 3, defenders: 6, midfielders: 7, forwards: 4 },
    });
    const config = createInitialDraftConfig(SAMPLE_CLUB_IDS);

    assert.notEqual(
      computeDraftSnapshotFingerprint(setupA, config),
      computeDraftSnapshotFingerprint(setupModified, config),
    );
  });

  it("DRF-OVR-01 (A04-07): rejects overlapping overall rules explicitly with hard audit failure", () => {
    const fourClubs = SAMPLE_CLUBS.slice(0, 4);
    const players: DraftPlayer[] = [
      { id: "ov-1", name: "Overlap 1", position: "CB", overall: 90, nationality: "BR", originalClub: "X" },
      { id: "ov-2", name: "Overlap 2", position: "CB", overall: 90, nationality: "BR", originalClub: "X" },
      { id: "ov-3", name: "Overlap 3", position: "CMF", overall: 90, nationality: "BR", originalClub: "X" },
      { id: "ov-4", name: "Overlap 4", position: "CF", overall: 90, nationality: "BR", originalClub: "X" },
      { id: "el-1", name: "Elite 95", position: "CF", overall: 95, nationality: "BR", originalClub: "X" },
      { id: "gr-1", name: "Great 1", position: "GK", overall: 85, nationality: "BR", originalClub: "X" },
      { id: "gr-2", name: "Great 2", position: "GK", overall: 85, nationality: "BR", originalClub: "X" },
      { id: "gr-3", name: "Great 3", position: "GK", overall: 85, nationality: "BR", originalClub: "X" },
      { id: "gr-4", name: "Great 4", position: "GK", overall: 85, nationality: "BR", originalClub: "X" },
      { id: "cm-1", name: "Common DEF 1", position: "CB", overall: 75, nationality: "BR", originalClub: "X" },
      { id: "cm-2", name: "Common DEF 2", position: "CB", overall: 75, nationality: "BR", originalClub: "X" },
      { id: "cm-3", name: "Common MID 1", position: "CMF", overall: 75, nationality: "BR", originalClub: "X" },
      { id: "cm-4", name: "Common MID 2", position: "CMF", overall: 75, nationality: "BR", originalClub: "X" },
      { id: "cm-5", name: "Common MID 3", position: "CMF", overall: 75, nationality: "BR", originalClub: "X" },
      { id: "cm-6", name: "Common FWD 1", position: "CF", overall: 75, nationality: "BR", originalClub: "X" },
      { id: "cm-7", name: "Common FWD 2", position: "CF", overall: 75, nationality: "BR", originalClub: "X" },
    ];

    const setup: DraftSetupContext = {
      optFileName: null,
      positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
      selectedClubs: fourClubs,
      selectedPlayers: players,
      overallRules: [
        { id: "rule-a", range: { min: 80, max: 90 }, quantity: 2 },
        { id: "rule-b", range: { min: 90, max: 99 }, quantity: 1 },
      ],
      preAllocatedPlayers: [],
      divisions: [],
      marketWindowRegime: "always_open",
      currencySymbol: "€",
    };

    const result = simulateBalancedDraft(
      setup,
      createInitialDraftConfig(fourClubs.map((c) => c.id)),
    );
    assert.equal(result.hasHardRuleFailures, true);
    assert.equal(
      result.ruleAudits.find((a) => a.code === "OVERALL_RULES")?.status,
      "fail",
    );
  });

  it("satisfies pre-allocations, positional quotas, overall rules, balance, and zero duplicates", () => {
    const setup = createSampleSetup();
    const config = createInitialDraftConfig(SAMPLE_CLUB_IDS);
    const result = simulateBalancedDraft(setup, config);

    assert.equal(result.hasHardRuleFailures, false);
    assert.equal(result.isFullyCompliant, true);
    assert.equal(result.metrics.duplicatePlayersCount, 0);
    assert.equal(result.metrics.totalAssignedPlayers, 120);
    assert.equal(
      result.metrics.totalAssignedPlayers + result.metrics.surplusCount,
      setup.selectedPlayers.length,
    );
    assert.ok(result.metrics.ovrSpread <= config.maxOvrSpreadTenths / 10);

    for (const clubRes of result.clubResults) {
      assert.equal(clubRes.players.length, 20);
      assert.deepEqual(clubRes.positionCounts, {
        GK: 2,
        DEF: 6,
        MID: 8,
        FWD: 4,
      });
      assert.equal(clubRes.allRulesSatisfied, true);
    }
  });

  it("never injects synthetic unpooled pre-allocations and flags failure in audit", () => {
    const setup = createSampleSetup({
      preAllocatedPlayers: [
        ...SAMPLE_PRE_ALLOCATIONS,
        {
          id: "alloc-ghost",
          playerId: "non-existent-999",
          name: "Ghost Player",
          positions: ["CF"],
          allocatedClubId: "che",
          allocatedAt: "Chelsea",
          overall: 99,
        },
      ],
    });
    const result = simulateBalancedDraft(
      setup,
      createInitialDraftConfig(SAMPLE_CLUB_IDS),
    );
    assert.equal(
      result.ruleAudits.find((a) => a.code === "PRE_ALLOCATIONS")?.status,
      "fail",
    );
    assert.equal(
      result.metrics.totalAssignedPlayers + result.metrics.surplusCount,
      setup.selectedPlayers.length,
    );
  });

  it("marks OVERALL_RULES as fail when no clubs are selected", () => {
    const setup = createSampleSetup({ selectedClubs: [] });
    const result = simulateBalancedDraft(setup, createInitialDraftConfig([]));
    assert.equal(
      result.ruleAudits.find((a) => a.code === "OVERALL_RULES")?.status,
      "fail",
    );
  });
});

describe("validateDraftConfig", () => {
  it("returns all violations individually including overall shortages, pre-allocations, and seed/timer bounds", () => {
    const setup = createSampleSetup({
      selectedClubs: SAMPLE_CLUBS.slice(0, 2),
      selectedPlayers: createSyntheticPool().slice(0, 12),
      overallRules: [
        { id: "r-inverted", range: { min: 92, max: 85 }, quantity: 1 },
        { id: "r-scarce", range: { min: 90, max: 99 }, quantity: 8 },
      ],
      preAllocatedPlayers: [
        {
          id: "p-dup-1",
          playerId: "23",
          name: "Nesta",
          positions: ["CB"],
          allocatedClubId: "rma",
          allocatedAt: "Real Madrid",
          overall: 94,
        },
        {
          id: "p-dup-2",
          playerId: "23",
          name: "Nesta",
          positions: ["CB"],
          allocatedClubId: "bar",
          allocatedAt: "Barcelona",
          overall: 94,
        },
        {
          id: "p-orphan",
          playerId: "5",
          name: "Zidane",
          positions: ["AMF"],
          allocatedClubId: "mil",
          allocatedAt: "AC Milan",
          overall: 95,
        },
      ],
      marketWindowRegime: "closed",
    });

    const config = {
      ...createInitialDraftConfig(["rma", "bar"]),
      draftMode: "snake" as const,
      executionTiming: "pre_deploy" as const,
      seed: "A".repeat(MAX_DRAFT_SEED_LENGTH + 1),
      pickTimerSeconds: 29,
      maxOvrSpreadTenths: 4,
      timeoutPolicy: "auto_pick_best_fit" as const,
      surplusPolicy: "admin_pool" as const,
    };

    const summary = validateDraftConfig({
      config,
      setup,
      simulation: null,
      isDrawLocked: false,
    });

    assert.equal(summary.isValid, false);
    const codes = new Set(summary.items.map((item) => item.code));
    assert.ok(codes.has("DRAFT_POOL_SHORTAGE"));
    assert.ok(codes.has("DRAFT_POSITION_SHORTAGE"));
    assert.ok(codes.has("DRAFT_OVERALL_RULE_INVALID"));
    assert.ok(codes.has("DRAFT_OVERALL_SHORTAGE"));
    assert.ok(codes.has("DRAFT_PREALLOC_DUPLICATE_PLAYER"));
    assert.ok(codes.has("DRAFT_PREALLOC_INACTIVE_CLUB"));
    assert.ok(codes.has("DRAFT_SEED_TOO_LONG"));
    assert.ok(codes.has("DRAFT_PICK_TIMER_RANGE"));
    assert.ok(codes.has("DRAFT_OVR_SPREAD_OUT_OF_RANGE"));
    assert.ok(codes.has("DRAFT_INTERACTIVE_REQUIRES_POST_DEPLOY"));
    assert.ok(codes.has("DRAFT_SURPLUS_MARKET_CLOSED"));

    // Cada violação possui messageKey e params estruturados
    for (const item of summary.items) {
      assert.ok(item.messageKey.length > 0);
      assert.equal(typeof item.params, "object");
    }
  });

  it("T01-01: bloqueia falha de simulação apenas em balanced_auto + pre_deploy (post_deploy usa solver 2D exato)", () => {
    const setup = createSampleSetup();
    const preDeployConfig = {
      ...createInitialDraftConfig(SAMPLE_CLUB_IDS),
      draftMode: "balanced_auto" as const,
      executionTiming: "pre_deploy" as const,
    };
    const postDeployConfig = {
      ...preDeployConfig,
      executionTiming: "post_deploy" as const,
    };
    const baseSim = simulateBalancedDraft(setup, preDeployConfig);
    const forcedFailedSim = {
      ...baseSim,
      hasHardRuleFailures: true,
      isFullyCompliant: false,
      ruleAudits: baseSim.ruleAudits.map((audit, idx) =>
        idx === 0 ? { ...audit, status: "fail" as const } : audit,
      ),
    };

    const preDeploySummary = validateDraftConfig({
      config: preDeployConfig,
      setup,
      simulation: forcedFailedSim,
      isDrawLocked: false,
    });
    assert.equal(preDeploySummary.isValid, false);
    assert.ok(
      preDeploySummary.items.some((item) =>
        item.code.startsWith("DRAFT_AUDIT_FAIL_"),
      ),
    );

    const postDeploySummary = validateDraftConfig({
      config: postDeployConfig,
      setup,
      simulation: forcedFailedSim,
      isDrawLocked: false,
    });
    assert.equal(postDeploySummary.isValid, true);
    assert.equal(
      postDeploySummary.items.some((item) =>
        item.code.startsWith("DRAFT_AUDIT_FAIL_"),
      ),
      false,
    );
  });

  it("DRF-CFG-01 / A11 Decisão #5a / A11-14: não emite warning DRAFT_DRAW_UNLOCKED e suprime DRAFT_OVR_SPREAD_EXCEEDED fora de balanced_auto", () => {
    const setup = createSampleSetup();
    const preDeployConfig = createInitialDraftConfig(SAMPLE_CLUB_IDS);
    const sim = simulateBalancedDraft(setup, preDeployConfig);

    const unlockedSummary = validateDraftConfig({
      config: preDeployConfig,
      setup,
      simulation: sim,
      isDrawLocked: false,
    });
    assert.equal(
      unlockedSummary.items.some((item) => item.code === "DRAFT_DRAW_UNLOCKED"),
      false,
    );

    const interactiveConfig = {
      ...preDeployConfig,
      draftMode: "snake" as const,
      executionTiming: "post_deploy" as const,
      balanceOvrEnabled: true,
      maxOvrSpreadTenths: 5,
    };
    const highSpreadSim = {
      ...sim,
      metrics: { ...sim.metrics, ovrSpread: 4.5 },
    };
    const interactiveSummary = validateDraftConfig({
      config: interactiveConfig,
      setup,
      simulation: highSpreadSim,
      isDrawLocked: false,
    });
    assert.equal(
      interactiveSummary.items.some(
        (item) => item.code === "DRAFT_OVR_SPREAD_EXCEEDED",
      ),
      false,
    );
  });

  it("DRF-CFG-01 / T01-10: exige maxPostDeployRerolls >= 1 quando allowPostDeployReroll está ativo", () => {
    const setup = createSampleSetup();
    const config = {
      ...createInitialDraftConfig(SAMPLE_CLUB_IDS),
      draftMode: "balanced_auto" as const,
      executionTiming: "post_deploy" as const,
      allowPostDeployReroll: true,
      maxPostDeployRerolls: 0,
    };
    const summary = validateDraftConfig({
      config,
      setup,
      simulation: null,
      isDrawLocked: false,
    });
    assert.equal(summary.isValid, false);
    assert.ok(
      summary.items.some(
        (item) => item.code === "DRAFT_POST_DEPLOY_REROLLS_RANGE",
      ),
    );
  });

  it("DRF-FIN-01 / FIN-VAL-01 (A11-02, A11-03): bloqueia opening_auction inviável clube a clube e % OVR com tabela OVR desligada", () => {
    const setup = createSampleSetup();
    const auctionConfig = {
      ...createInitialDraftConfig(SAMPLE_CLUB_IDS),
      draftMode: "opening_auction" as const,
      executionTiming: "post_deploy" as const,
      openingBidMode: "ovr_reference_pct" as const,
      openingBidByOvrReference: true,
      openingBidOvrPercent: 50,
      auctionLotTimerSeconds: 10, // abaixo do mínimo 15s
      minBidIncrement: 0, // inválido (< 1)
      auctionAntiSnipingWindowSec: 2, // abaixo do mínimo 5s
      auctionAntiSnipingExtensionSec: 15,
    };

    const disabledOvrSummary = validateDraftConfig({
      config: auctionConfig,
      setup,
      simulation: null,
      isDrawLocked: false,
      finances: {
        budgetMode: "single_value",
        singleBudget: 100_000_000,
        divisionBudgets: {},
        clubBudgets: {},
        ovrReferenceValueEnabled: false,
        ovrReferenceValueTiers: [],
        currencySymbol: "€",
      },
    });
    const codes = new Set(disabledOvrSummary.items.map((item) => item.code));
    assert.equal(disabledOvrSummary.isValid, false);
    assert.ok(codes.has("DRAFT_AUCTION_LOT_TIMER_RANGE"));
    assert.ok(codes.has("DRAFT_AUCTION_INCREMENT_INVALID"));
    assert.ok(codes.has("DRAFT_AUCTION_ANTI_SNIPING_RANGE"));
    assert.ok(codes.has("DRAFT_OPENING_BID_OVR_TABLE_DISABLED"));

    // Orçamento insuficiente para 20 vagas × 10M = 200M quando clube tem 50M
    const infeasibleSummary = validateDraftConfig({
      config: {
        ...createInitialDraftConfig(SAMPLE_CLUB_IDS),
        draftMode: "opening_auction" as const,
        executionTiming: "post_deploy" as const,
        openingBidMode: "fixed" as const,
        openingBidByOvrReference: false,
        fixedOpeningBid: 10_000_000,
        minBidIncrement: 500_000,
        auctionLotTimerSeconds: 45,
        auctionAntiSnipingWindowSec: 10,
        auctionAntiSnipingExtensionSec: 15,
      },
      setup,
      simulation: null,
      isDrawLocked: false,
      finances: {
        budgetMode: "single_value",
        singleBudget: 50_000_000,
        divisionBudgets: {},
        clubBudgets: {},
        ovrReferenceValueEnabled: false,
        ovrReferenceValueTiers: [],
        currencySymbol: "€",
      },
    });
    assert.equal(infeasibleSummary.isValid, false);
    assert.ok(
      infeasibleSummary.items.some(
        (item) => item.code === "DRAFT_OPENING_AUCTION_FINANCIALLY_INFEASIBLE",
      ),
    );
  });

  it("DRF-VIA-02 / T01-08: não dispara falso erro cascateado do solver 2D quando pré-alocação está fora da pool", () => {
    const setup = createSampleSetup({
      preAllocatedPlayers: [
        ...SAMPLE_PRE_ALLOCATIONS,
        {
          id: "alloc-outside",
          playerId: "outside-999",
          name: "Fora da Pool",
          positions: ["CF"],
          allocatedClubId: "che",
          allocatedAt: "Chelsea",
          overall: 92,
        },
      ],
    });
    const summary = validateDraftConfig({
      config: createInitialDraftConfig(SAMPLE_CLUB_IDS),
      setup,
      simulation: null,
      isDrawLocked: false,
    });
    const codes = new Set(summary.items.map((item) => item.code));
    assert.ok(codes.has("DRAFT_PREALLOC_OUTSIDE_POOL"));
    assert.equal(codes.has("DRAFT_POSITION_OVERALL_JOINT_INFEASIBLE"), false);
  });

  it("accepts exact valid boundary values for timer, spread, seed length, and surplus", () => {
    const setup = createSampleSetup();
    const config = {
      ...createInitialDraftConfig(SAMPLE_CLUB_IDS),
      draftMode: "snake" as const,
      executionTiming: "post_deploy" as const,
      seed: "S".repeat(MAX_DRAFT_SEED_LENGTH),
      pickTimerSeconds: 30,
      maxOvrSpreadTenths: 5,
    };
    const simulation = simulateBalancedDraft(setup, config);

    const summary = validateDraftConfig({
      config,
      setup,
      simulation,
      isDrawLocked: false,
    });
    assert.equal(summary.isValid, true);
    assert.equal(summary.errorCount, 0);
  });

  it("emits both DRAFT_SURPLUS_MARKET_CLOSED and DRAFT_SURPLUS_LOW when both apply", () => {
    const setup = createSampleSetup({
      selectedPlayers: createSyntheticPool().slice(0, 130),
      marketWindowRegime: "closed",
    });
    const config = {
      ...createInitialDraftConfig(SAMPLE_CLUB_IDS),
      surplusPolicy: "admin_pool" as const,
    };
    const summary = validateDraftConfig({
      config,
      setup,
      simulation: null,
      isDrawLocked: false,
    });
    const codes = new Set(summary.items.map((item) => item.code));
    assert.ok(codes.has("DRAFT_SURPLUS_MARKET_CLOSED"));
    assert.ok(codes.has("DRAFT_SURPLUS_LOW"));
  });

  it("blocks config when position quotas and overall bands are marginally covered but jointly infeasible", () => {
    // 2 clubes × (2 GK + 5 DEF + 2 MID + 2 FWD = 11), exigindo 10 jogadores 70–79 por clube (20 total).
    // Pool tem 4 GK (85..88, ZERO em 70–79), 12 DEF (70..79), 6 MID (70..79) e 6 FWD (70..79).
    // Marginalmente OK: 4/4 GK, 12/10 DEF, 6/4 MID, 6/4 FWD, 24/20 na faixa 70–79.
    // Conjuntamente IMPOSSÍVEL: cada clube só tem 9 vagas de linha para cumprir 10 cotas de 70–79!
    const impossiblePool: DraftPlayer[] = [
      { id: "gk-1", name: "GK 1", position: "GK", overall: 85, nationality: "BR", originalClub: "C" },
      { id: "gk-2", name: "GK 2", position: "GK", overall: 86, nationality: "BR", originalClub: "C" },
      { id: "gk-3", name: "GK 3", position: "GK", overall: 87, nationality: "BR", originalClub: "C" },
      { id: "gk-4", name: "GK 4", position: "GK", overall: 88, nationality: "BR", originalClub: "C" },
      ...Array.from({ length: 12 }, (_, i) => ({
        id: `def-${i + 1}`,
        name: `DEF ${i + 1}`,
        position: "CB",
        overall: 70 + (i % 10),
        nationality: "BR",
        originalClub: "C",
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `mid-${i + 1}`,
        name: `MID ${i + 1}`,
        position: "CMF",
        overall: 70 + (i % 10),
        nationality: "BR",
        originalClub: "C",
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `fwd-${i + 1}`,
        name: `FWD ${i + 1}`,
        position: "CF",
        overall: 70 + (i % 10),
        nationality: "BR",
        originalClub: "C",
      })),
    ];

    const setup = createSampleSetup({
      selectedClubs: createSampleSetup().selectedClubs.slice(0, 2),
      selectedPlayers: impossiblePool,
      positionCounts: { goalkeepers: 2, defenders: 5, midfielders: 2, forwards: 2 },
      overallRules: [{ id: "common", range: { min: 70, max: 79 }, quantity: 10 }],
      preAllocatedPlayers: [],
    });

    const config = {
      ...createInitialDraftConfig(["rma", "bar"]),
      draftMode: "snake" as const,
      executionTiming: "post_deploy" as const,
    };

    const summary = validateDraftConfig({
      config,
      setup,
      simulation: null,
      isDrawLocked: false,
    });

    assert.equal(summary.isValid, false);
    assert.ok(
      summary.items.some(
        (item) =>
          item.code === "DRAFT_POSITION_OVERALL_JOINT_INFEASIBLE" &&
          item.severity === "error",
      ),
    );
  });
});
