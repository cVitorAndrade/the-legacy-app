import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_PLATFORM_BUDGET,
  createInitialFinancesConfig,
  extractMatchBonusValues,
  type WizardClubContext,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";
import {
  computeCupPrizeTotal,
  findOvrCoverageGaps,
  findOverlappingOvrTierIds,
  findPoolOvrGaps,
  suggestNextOvrTierRange,
  suggestNextPositionPrizeRange,
  validateFinancesConfig,
} from "./finances-validation";

const SAMPLE_DIVISIONS: WizardDivisionContext[] = [
  {
    id: "div-a",
    name: "Série A Elite",
    acronym: "SAE",
    divisionLevel: 1,
    clubsCount: 20,
    color: "#9cff93",
    roundsCount: 38,
  },
  {
    id: "div-b",
    name: "Série B",
    acronym: "SRB",
    divisionLevel: 2,
    clubsCount: 20,
    color: "#00e3fd",
    roundsCount: 38,
  },
];

const SAMPLE_CUPS: WizardCupContext[] = [
  {
    id: "cup-nacional",
    name: "Copa Nacional",
    acronym: "CPN",
    category: "main",
    color: "#00e3fd",
    totalSlots: 16,
    cupFormat: "knockout",
  },
  {
    id: "cup-super",
    name: "Supercopa",
    acronym: "SUP",
    category: "supercup",
    color: "#bf5af2",
    totalSlots: 2,
    cupFormat: "knockout",
  },
];

const SAMPLE_CLUBS: WizardClubContext[] = [
  { id: "rma", name: "Real Madrid", abbreviation: "RMA", logoUrl: "" },
  { id: "bar", name: "Barcelona", abbreviation: "BAR", logoUrl: "" },
  { id: "mil", name: "AC Milan", abbreviation: "MIL", logoUrl: "" },
  { id: "juv", name: "Juventus", abbreviation: "JUV", logoUrl: "" },
  { id: "mun", name: "Manchester United", abbreviation: "MUN", logoUrl: "" },
  { id: "che", name: "Chelsea", abbreviation: "CHE", logoUrl: "" },
];

const SAMPLE_POOL_OVERALLS = [95, 91, 88, 86, 84, 82, 80, 78, 76, 72];

describe("validateFinancesConfig", () => {
  it("valida a configuração inicial padrão com projeção consistente e sem bloqueantes", () => {
    const config = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );
    const result = validateFinancesConfig({
      config,
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: true,
      poolOveralls: SAMPLE_POOL_OVERALLS,
      squadSize: 20,
    });

    assert.equal(config.reserveBalanceOnBid, true);
    assert.equal(config.playerReleaseRefundMode, "none");
    assert.equal(result.isValid, true);
    assert.equal(result.errorCount, 0);
    assert.equal(result.warningCount, 0);
    assert.equal(result.budgetMetrics.mode, "platform_default");
    assert.equal(result.budgetMetrics.averagePerClub, DEFAULT_PLATFORM_BUDGET);
    assert.equal(
      result.budgetMetrics.totalInjected,
      DEFAULT_PLATFORM_BUDGET * SAMPLE_CLUBS.length,
    );
    assert.ok(
      result.projection.payrollCoverageRounds !== null &&
        result.projection.payrollCoverageRounds >= result.projection.seasonRounds,
    );
    assert.equal(
      result.projection.projectedEndBalance,
      result.budgetMetrics.averagePerClub -
        result.projection.estimatedClubSeasonSalary +
        result.projection.totalExpectedBonusesAndIncome,
    );
  });

  it("aplica sobrescrita opcional de bônus por partida por competição na projeção e validação", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );
    const globalValues = extractMatchBonusValues(base);

    const disabledLeagues = validateFinancesConfig({
      config: {
        ...base,
        matchBonusOverridesByCompetition: {
          "div-a": { ...globalValues, mode: "disabled" },
          "div-b": { ...globalValues, mode: "disabled" },
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: true,
      poolOveralls: SAMPLE_POOL_OVERALLS,
    });

    assert.equal(disabledLeagues.isValid, true);
    assert.equal(disabledLeagues.projection.expectedMatchBonusesPerSeason, 0);

    const customZeroOverride = validateFinancesConfig({
      config: {
        ...base,
        matchBonusOverridesByCompetition: {
          "div-a": {
            ...globalValues,
            mode: "custom",
            winBonusEnabled: true,
            winBonusAmount: 0,
          },
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: true,
      poolOveralls: SAMPLE_POOL_OVERALLS,
    });

    assert.equal(customZeroOverride.isValid, false);
    assert.equal(
      customZeroOverride.items.some(
        (item) => item.id === "match-bonus-override-zero-div-a",
      ),
      true,
    );
  });

  it("calcula e valida premiações individualmente por copa", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    const nacionalTotal = computeCupPrizeTotal(SAMPLE_CUPS[0]!, {
      enabled: true,
      championAmount: 12_000_000,
      runnerUpAmount: 6_000_000,
      semifinalistAmount: 2_500_000,
    });
    assert.equal(nacionalTotal, 23_000_000);

    // Supercopa com 2 times ignora semifinalistAmount mesmo se preenchido
    const supercupTotal = computeCupPrizeTotal(SAMPLE_CUPS[1]!, {
      enabled: true,
      championAmount: 5_000_000,
      runnerUpAmount: null,
      semifinalistAmount: 1_000_000,
    });
    assert.equal(supercupTotal, 5_000_000);

    const invalidCupResult = validateFinancesConfig({
      config: {
        ...base,
        cupPrizesEnabled: true,
        cupPrizesByCup: {
          "cup-nacional": {
            enabled: true,
            championAmount: 0,
            runnerUpAmount: 5_000_000,
            semifinalistAmount: null,
          },
          "cup-super": {
            enabled: false,
            championAmount: 0,
            runnerUpAmount: null,
            semifinalistAmount: null,
          },
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: SAMPLE_POOL_OVERALLS,
    });

    const ids = new Set(invalidCupResult.items.map((item) => item.id));
    assert.equal(invalidCupResult.isValid, false);
    assert.equal(ids.has("cup-prize-champion-zero-cup-nacional"), true);
    assert.equal(ids.has("cup-prize-runnerup-high-cup-nacional"), true);
    // Copa desativada não dispara erro
    assert.equal(ids.has("cup-prize-champion-zero-cup-super"), false);
  });

  it("bloqueia buraco na tabela de salário frente ao OVR real do pool e sobreposição", () => {
    const tiersWithGapAndOverlap = [
      { id: "t1", minOverall: 85, maxOverall: 99, salaryPerRound: 200_000 },
      { id: "t2", minOverall: 80, maxOverall: 87, salaryPerRound: 100_000 },
      { id: "t3", minOverall: 60, maxOverall: 74, salaryPerRound: 20_000 },
    ];

    assert.deepEqual(
      [...findOverlappingOvrTierIds(tiersWithGapAndOverlap)].sort(),
      ["t1", "t2"],
    );
    assert.deepEqual(findOvrCoverageGaps(tiersWithGapAndOverlap), [
      { min: 75, max: 79 },
    ]);
    assert.deepEqual(suggestNextOvrTierRange(tiersWithGapAndOverlap), {
      minOverall: 75,
      maxOverall: 79,
    });

    const poolGaps = findPoolOvrGaps(tiersWithGapAndOverlap, [90, 78, 76, 70]);
    assert.equal(poolGaps.uncoveredPlayerCount, 2);

    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );
    const blocked = validateFinancesConfig({
      config: { ...base, ovrSalaryTiers: tiersWithGapAndOverlap },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: [90, 78, 76, 70],
    });

    const ids = new Set(blocked.items.map((item) => item.id));
    assert.equal(blocked.isValid, false);
    assert.equal(ids.has("ovr-table-overlap"), true);
    assert.equal(ids.has("ovr-pool-gap-blocking"), true);
  });

  it("bloqueia prêmio por posição acima do número de times da divisão e posições sobrepostas", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );
    const result = validateFinancesConfig({
      config: {
        ...base,
        positionPrizesEnabled: true,
        positionPrizesByDivision: {
          ...base.positionPrizesByDivision,
          "div-a": [
            { id: "p1", positionFrom: 1, positionTo: 4, amount: 5_000_000 },
            { id: "p2", positionFrom: 3, positionTo: 6, amount: 3_000_000 },
            { id: "p3", positionFrom: 18, positionTo: 24, amount: 1_000_000 },
          ],
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: true,
      poolOveralls: SAMPLE_POOL_OVERALLS,
    });

    const ids = new Set(result.items.map((item) => item.id));
    assert.equal(result.isValid, false);
    assert.equal(ids.has("position-prize-overflow-div-a"), true);
    assert.equal(ids.has("position-prize-overlap-div-a"), true);
    assert.deepEqual(
      suggestNextPositionPrizeRange(
        [{ id: "p1", positionFrom: 1, positionTo: 3, amount: 1_000_000 }],
        20,
      ),
      { positionFrom: 4, positionTo: 4 },
    );
  });

  it("emite avisos quando orçamento não cobre 1 temporada de folha e quando prêmios são muito altos", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );
    const result = validateFinancesConfig({
      config: {
        ...base,
        budgetMode: "single_value",
        singleBudget: 20_000_000,
        cupPrizesEnabled: true,
        cupPrizesByCup: {
          ...base.cupPrizesByCup,
          "cup-nacional": {
            enabled: true,
            championAmount: 60_000_000,
            runnerUpAmount: 30_000_000,
            semifinalistAmount: 10_000_000,
          },
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: SAMPLE_POOL_OVERALLS,
      squadSize: 20,
    });

    const ids = new Set(result.items.map((item) => item.id));
    assert.equal(result.isValid, true);
    assert.equal(ids.has("budget-below-season-payroll"), true);
    assert.equal(ids.has("prizes-high-vs-budget"), true);
  });
});
