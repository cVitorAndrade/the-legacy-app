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

  it("FIN-FOL-COV-01: calcula cobertura da folha por clube sem mascarar clube de 20M com clube de 200M pela média", () => {
    const twoClubs: WizardClubContext[] = [
      { id: "rma", name: "Real Madrid", abbreviation: "RMA", logoUrl: "" },
      { id: "che", name: "Chelsea", abbreviation: "CHE", logoUrl: "" },
    ];
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      twoClubs,
      SAMPLE_CUPS,
    );

    const result = validateFinancesConfig({
      config: {
        ...base,
        budgetMode: "by_club",
        clubBudgets: {
          rma: 200_000_000,
          che: 20_000_000,
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: twoClubs,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: SAMPLE_POOL_OVERALLS,
      squadSize: 20,
    });

    // Média = 110M cobriria > 38 rodadas, mas Chelsea (20M) não cobre 1 temporada!
    assert.equal(result.budgetMetrics.averagePerClub, 110_000_000);
    assert.ok(
      result.projection.averagePayrollCoverageRounds !== null &&
        result.projection.averagePayrollCoverageRounds >=
          result.projection.seasonRounds,
    );
    assert.ok(
      result.projection.minPayrollCoverageRounds !== null &&
        result.projection.minPayrollCoverageRounds <
          result.projection.seasonRounds,
    );
    assert.ok(
      result.projection.maxPayrollCoverageRounds !== null &&
        result.projection.maxPayrollCoverageRounds >
          result.projection.seasonRounds,
    );
    assert.equal(
      result.projection.payrollCoverageRounds,
      result.projection.minPayrollCoverageRounds,
    );
    assert.equal(result.projection.uncoveredClubsCount, 1);
    assert.equal(result.projection.lowestCoverageLabel, "Chelsea");
    assert.equal(result.projection.lowestCoverageBudget, 20_000_000);

    const payrollWarning = result.items.find(
      (item) => item.id === "budget-below-season-payroll",
    );
    assert.ok(payrollWarning, "deve disparar aviso de folha para o clube de 20M");
    assert.equal(payrollWarning.severity, "warning");
    assert.match(payrollWarning.description, /1 de 2 clubes/i);
    assert.match(payrollWarning.description, /Chelsea/);
  });

  it("FIN-FOL-COV-02: calcula cobertura por divisão comparando cada divisão contra suas próprias rodadas (200M vs 20M)", () => {
    const mixedDivisions: WizardDivisionContext[] = [
      {
        id: "div-a",
        name: "Série A Elite",
        acronym: "SAE",
        divisionLevel: 1,
        clubsCount: 10,
        color: "#9cff93",
        roundsCount: 18,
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
    const base = createInitialFinancesConfig(
      mixedDivisions,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    const result = validateFinancesConfig({
      config: {
        ...base,
        budgetMode: "by_division",
        divisionBudgets: {
          "div-a": 200_000_000,
          "div-b": 20_000_000,
        },
      },
      divisions: mixedDivisions,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: SAMPLE_POOL_OVERALLS,
      squadSize: 20,
    });

    assert.equal(result.projection.uncoveredDivisionsCount, 1);
    assert.equal(result.projection.uncoveredClubsCount, 20);
    assert.equal(result.projection.lowestCoverageLabel, "Série B");
    assert.equal(result.projection.lowestCoverageRequiredRounds, 38);
    assert.ok(
      result.projection.minPayrollCoverageRounds !== null &&
        result.projection.minPayrollCoverageRounds < 38,
    );
    assert.ok(
      result.projection.maxPayrollCoverageRounds !== null &&
        result.projection.maxPayrollCoverageRounds > 38,
    );

    const payrollWarning = result.items.find(
      (item) => item.id === "budget-below-season-payroll",
    );
    assert.ok(
      payrollWarning,
      "deve disparar aviso de folha quando Série B (20M) não cobre suas 38 rodadas",
    );
    assert.match(payrollWarning.description, /1 de 2 divisões/i);
    assert.match(payrollWarning.description, /Série B/);
  });

  it("FIN-FOL-COV-03: em by_division com durações diferentes, prioriza divisão descoberta (30/38) sobre divisão coberta de menor caixa absoluto (25/18)", () => {
    const asymmetricDivisions: WizardDivisionContext[] = [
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
        clubsCount: 10,
        color: "#00e3fd",
        roundsCount: 18,
      },
    ];
    const base = createInitialFinancesConfig(
      asymmetricDivisions,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    // Folha fixa de 1M/rod. (20 atletas × 50K/rod.)
    const result = validateFinancesConfig({
      config: {
        ...base,
        budgetMode: "by_division",
        ovrSalaryTiers: [
          { id: "flat", minOverall: 60, maxOverall: 99, salaryPerRound: 50_000 },
        ],
        divisionBudgets: {
          "div-a": 30_000_000, // cobre 30 de 38 rodadas (DESCOBERTA!)
          "div-b": 25_000_000, // cobre 25 de 18 rodadas (COBERTA!)
        },
      },
      divisions: asymmetricDivisions,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: SAMPLE_POOL_OVERALLS,
      squadSize: 20,
    });

    assert.equal(result.projection.minPayrollCoverageRounds, 25);
    assert.equal(result.projection.maxPayrollCoverageRounds, 30);
    assert.equal(result.projection.worstCoverageRounds, 30);
    assert.equal(result.projection.lowestCoverageLabel, "Série A Elite");
    assert.equal(result.projection.lowestCoverageBudget, 30_000_000);
    assert.equal(result.projection.lowestCoverageRequiredRounds, 38);
    assert.equal(result.projection.uncoveredDivisionsCount, 1);

    const payrollWarning = result.items.find(
      (item) => item.id === "budget-below-season-payroll",
    );
    assert.ok(payrollWarning);
    assert.match(payrollWarning.description, /Série A Elite/);
    assert.match(payrollWarning.description, /30 de 38 rodadas/);
  });
});
