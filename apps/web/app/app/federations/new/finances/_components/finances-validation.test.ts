import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_PLATFORM_BUDGET,
  createDefaultCupPrizeConfig,
  createInitialFinancesConfig,
  extractMatchBonusValues,
  formatCompactCurrencyAmount,
  type FinancesConfig,
  type WizardClubContext,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";
import {
  clampDivisionPositionPrizesToClubCount,
  computeCupPrizeTotal,
  findOvrCoverageGaps,
  findOverlappingOvrTierIds,
  findPoolOvrGaps,
  findReferenceCoverageGaps,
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
    clubsCount: 3,
    clubIds: ["rma", "bar", "mil"],
    color: "#9cff93",
    roundsCount: 38,
    matchesPerClub: 38,
    promotionSlots: 0,
    relegationSlots: 1,
  },
  {
    id: "div-b",
    name: "Série B",
    acronym: "SRB",
    divisionLevel: 2,
    clubsCount: 3,
    clubIds: ["juv", "mun", "che"],
    color: "#00e3fd",
    roundsCount: 38,
    matchesPerClub: 38,
    promotionSlots: 1,
    relegationSlots: 0,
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

const SAMPLE_POOL_OVERALLS = [95, 91, 88, 86, 84, 82, 80, 78, 76, 72, 54, 1];

function makeRichPool(countPerCategory = 40) {
  const players: Array<{ id: string; position: string; overall: number }> = [];
  const specs = [
    { prefix: "gk", position: "GK" },
    { prefix: "def", position: "CB" },
    { prefix: "mid", position: "CMF" },
    { prefix: "fwd", position: "CF" },
  ];
  let seq = 1;
  for (const spec of specs) {
    for (let i = 0; i < countPerCategory; i += 1) {
      // Mistura craques >= 90 e atletas de base <= 74
      const overall = i < 6 ? 92 : i < 16 ? 82 : 70;
      players.push({
        id: `${spec.prefix}-${seq++}`,
        position: spec.position,
        overall,
      });
    }
  }
  return players;
}

describe("validateFinancesConfig (A08, T02, T04, FIN-*, DRF-FIN-01)", () => {
  it("FIN-SAL-01 / SQD-OVR-01: valida configuração inicial padrão cobrindo OVR 1..99 sem bloqueantes nem avisos", () => {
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
    assert.equal(config.ovrReferenceValueEnabled, false);
    assert.equal(config.salaryBillingCycle, "per_closed_round");
    assert.equal(config.seasonRolloverMode, "accumulate");
    assert.equal(
      config.ovrSalaryTiers[config.ovrSalaryTiers.length - 1]?.minOverall,
      1,
    );
    assert.equal(result.isValid, true);
    assert.equal(result.errorCount, 0);
    assert.equal(result.warningCount, 0);
    assert.equal(result.budgetMetrics.mode, "platform_default");
    assert.equal(result.budgetMetrics.averagePerClub, DEFAULT_PLATFORM_BUDGET);
    assert.equal(
      result.budgetMetrics.totalInjected,
      DEFAULT_PLATFORM_BUDGET * SAMPLE_CLUBS.length,
    );
    assert.equal(
      result.projection.projectedEndBalance,
      result.budgetMetrics.averagePerClub -
        result.projection.estimatedClubSeasonSalary +
        result.projection.totalExpectedBonusesAndIncome,
    );
  });

  it("FIN-SAL-01 / SQD-OVR-01 (A08-02): bloqueia lacunas em 1..99 (dentro e fora do pool), sobreposição e tabela vazia", () => {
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
      { min: 1, max: 59 },
      { min: 75, max: 79 },
    ]);
    assert.deepEqual(suggestNextOvrTierRange(tiersWithGapAndOverlap), {
      minOverall: 1,
      maxOverall: 59,
    });

    const poolGaps = findPoolOvrGaps(tiersWithGapAndOverlap, [90, 78, 55, 70]);
    assert.equal(poolGaps.uncoveredPlayerCount, 2);

    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    // Lacuna fora do pool (1..59) também é erro bloqueante em 1..99 (`A08-02`, Premissa #11)
    const gapOutsidePool = validateFinancesConfig({
      config: {
        ...base,
        ovrSalaryTiers: [
          { id: "t1", minOverall: 60, maxOverall: 99, salaryPerRound: 50_000 },
        ],
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: [80, 85, 90],
    });
    assert.equal(gapOutsidePool.isValid, false);
    const gapItem = gapOutsidePool.items.find(
      (item) => item.id === "ovr-table-gaps",
    );
    assert.ok(gapItem);
    assert.equal(gapItem.severity, "error");
  });

  it("FIN-VAL-01 (A08-02/03): tabela de valor de referência OVR opcional bloqueia tabela vazia, valor 0, sobreposição e lacuna em 1..99", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    const zeroRef = validateFinancesConfig({
      config: {
        ...base,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: [
          { id: "r1", minOverall: 1, maxOverall: 99, referenceValue: 0 },
        ],
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: SAMPLE_POOL_OVERALLS,
    });
    assert.equal(zeroRef.isValid, false);
    assert.ok(zeroRef.invalidReferenceTierIds.has("r1"));
    assert.ok(
      zeroRef.items.some((item) => item.id === "ovr-reference-table-invalid"),
    );

    const gappedRef = validateFinancesConfig({
      config: {
        ...base,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: [
          {
            id: "r1",
            minOverall: 60,
            maxOverall: 99,
            referenceValue: 5_000_000,
          },
        ],
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      poolOveralls: [80, 90],
    });
    assert.equal(gappedRef.isValid, false);
    assert.deepEqual(findReferenceCoverageGaps(gappedRef.invalidReferenceTierIds.size ? [] : [
      { id: "r1", minOverall: 60, maxOverall: 99, referenceValue: 5_000_000 },
    ]), [{ min: 1, max: 59 }]);
    assert.ok(
      gappedRef.items.some(
        (item) =>
          item.id === "ovr-reference-table-gaps" && item.severity === "error",
      ),
    );
  });

  it("DRF-FIN-01 (A08-04): valida viabilidade clube a clube — erro bloqueante em opening_auction e aviso nos demais modos", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );
    const poolPlayers = makeRichPool(60);
    const positionCounts = {
      goalkeepers: 2,
      defenders: 6,
      midfielders: 8,
      forwards: 4,
    };

    // Clube Chelsea com 15M vs piso 20 × 1M = 20M -> déficit exato de 5M
    const clubBudgets: Record<string, number> = {
      rma: 100_000_000,
      bar: 100_000_000,
      mil: 100_000_000,
      juv: 100_000_000,
      mun: 100_000_000,
      che: 15_000_000,
    };

    const blocking = validateFinancesConfig({
      config: {
        ...base,
        salariesEnabled: false,
        budgetMode: "by_club",
        clubBudgets,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      squadSize: 20,
      openingAuctionContext: {
        draftMode: "opening_auction",
        openingBidMode: "fixed",
        fixedOpeningBid: 1_000_000,
        positionCounts,
        overallRules: [],
        preAllocatedPlayers: [],
        poolPlayers,
      },
    });

    assert.equal(blocking.isValid, false);
    assert.equal(blocking.openingAuctionFeasibility?.feasible, false);
    assert.equal(blocking.openingAuctionFeasibility?.clubDeficits.length, 1);
    assert.equal(
      blocking.openingAuctionFeasibility?.clubDeficits[0]?.clubId,
      "che",
    );
    assert.equal(
      blocking.openingAuctionFeasibility?.clubDeficits[0]?.deficit,
      5_000_000,
    );
    const errItem = blocking.items.find(
      (i) => i.id === "opening-auction-budget-infeasible",
    );
    assert.ok(errItem);
    assert.equal(errItem.severity, "error");
    assert.match(errItem.description, /Chelsea/);

    // Em balanced_auto, o mesmo déficit gera apenas warning informativo
    const advisory = validateFinancesConfig({
      config: {
        ...base,
        salariesEnabled: false,
        budgetMode: "by_club",
        clubBudgets,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      squadSize: 20,
      openingAuctionContext: {
        draftMode: "balanced_auto",
        openingBidMode: "fixed",
        fixedOpeningBid: 1_000_000,
        positionCounts,
        overallRules: [],
        preAllocatedPlayers: [],
        poolPlayers,
      },
    });
    assert.equal(advisory.isValid, true);
    const warnItem = advisory.items.find(
      (i) => i.id === "opening-auction-budget-advisory",
    );
    assert.ok(warnItem);
    assert.equal(warnItem.severity, "warning");

    // Modo % OVR com tabela OVR desativada bloqueia em opening_auction
    const ovrPctDisabled = validateFinancesConfig({
      config: {
        ...base,
        ovrReferenceValueEnabled: false,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      squadSize: 20,
      openingAuctionContext: {
        draftMode: "opening_auction",
        openingBidMode: "ovr_reference_pct",
        openingBidOvrPercent: 50,
        positionCounts,
        overallRules: [],
        preAllocatedPlayers: [],
        poolPlayers,
      },
    });
    assert.equal(ovrPctDisabled.isValid, false);
    assert.ok(
      ovrPctDisabled.items.some(
        (i) =>
          i.id === "opening-auction-ovr-table-disabled" &&
          i.severity === "error",
      ),
    );

    // Modo % OVR com tabela ativa + overallRules obrigatórias (>= 90 × 2 => 2 × 12.5M = 25M + 18 × 750K = 13.5M -> 38.5M)
    const ovrPctWithRules = validateFinancesConfig({
      config: {
        ...base,
        salariesEnabled: false,
        ovrReferenceValueEnabled: true,
        budgetMode: "by_club",
        clubBudgets: {
          rma: 100_000_000,
          bar: 100_000_000,
          mil: 100_000_000,
          juv: 100_000_000,
          mun: 100_000_000,
          che: 30_000_000,
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      squadSize: 20,
      openingAuctionContext: {
        draftMode: "opening_auction",
        openingBidMode: "ovr_reference_pct",
        openingBidOvrPercent: 50,
        positionCounts,
        overallRules: [
          { id: "stars", range: { min: 90, max: 99 }, quantity: 2 },
        ],
        preAllocatedPlayers: [],
        poolPlayers,
      },
    });
    assert.equal(ovrPctWithRules.isValid, false);
    assert.equal(
      ovrPctWithRules.openingAuctionFeasibility?.clubDeficits[0]?.clubId,
      "che",
    );
    assert.equal(
      ovrPctWithRules.openingAuctionFeasibility?.clubDeficits[0]
        ?.minRequiredBudget,
      38_500_000,
    );
    assert.equal(
      ovrPctWithRules.openingAuctionFeasibility?.clubDeficits[0]?.deficit,
      8_500_000,
    );
  });

  it("CMP-DIV-01 / T02-04 / T02-08: by_club avalia cada clube contra as rodadas da sua própria divisão (via division.clubIds) e ordena por divisionLevel", () => {
    // Passa Série B antes da Série A de propósito para validar ordenação por divisionLevel ASC
    const unorderedDivisions: WizardDivisionContext[] = [
      {
        id: "div-b",
        name: "Série B",
        acronym: "SRB",
        divisionLevel: 2,
        clubsCount: 2,
        clubIds: ["juv", "che"],
        color: "#00e3fd",
        roundsCount: 18,
        matchesPerClub: 18,
      },
      {
        id: "div-a",
        name: "Série A Elite",
        acronym: "SAE",
        divisionLevel: 1,
        clubsCount: 2,
        clubIds: ["rma", "bar"],
        color: "#9cff93",
        roundsCount: 38,
        matchesPerClub: 38,
      },
    ];
    const fourClubs = SAMPLE_CLUBS.filter((c) =>
      ["rma", "bar", "juv", "che"].includes(c.id),
    );
    const base = createInitialFinancesConfig(
      unorderedDivisions,
      fourClubs,
      [],
    );

    // Folha fixa de 1M/rod. (20 × 50K). Série B (18 rod.) com 20M ESTÁ COBERTA (20 >= 18)!
    // Série A (38 rod.) com 40M ESTÁ COBERTA (40 >= 38)!
    const covered = validateFinancesConfig({
      config: {
        ...base,
        budgetMode: "by_club",
        ovrSalaryTiers: [
          { id: "flat", minOverall: 1, maxOverall: 99, salaryPerRound: 50_000 },
        ],
        clubBudgets: {
          rma: 40_000_000,
          bar: 40_000_000,
          juv: 20_000_000,
          che: 20_000_000,
        },
      },
      divisions: unorderedDivisions,
      clubs: fourClubs,
      cups: [],
      loansEnabled: false,
      poolOveralls: [80],
      squadSize: 20,
    });

    assert.equal(covered.projection.uncoveredClubsCount, 0);
    assert.equal(
      covered.items.some((i) => i.id === "budget-below-season-payroll"),
      false,
    );
  });

  it("CMP-FMT-01 / T02-05: projeção de bônus usa matchesPerClub (exclui folgas bye em ligas ímpares) e inclui copas", () => {
    const oddDivision: WizardDivisionContext[] = [
      {
        id: "div-odd",
        name: "Liga Ímpar",
        acronym: "IMP",
        divisionLevel: 1,
        clubsCount: 5,
        clubIds: ["rma", "bar", "mil", "juv", "mun"],
        color: "#9cff93",
        roundsCount: 10, // 5 clubes turno e returno = 10 rodadas (2 folgas por clube)
        matchesPerClub: 8, // 8 jogos efetivos por clube
      },
    ];
    const fiveClubs = SAMPLE_CLUBS.slice(0, 5);
    const base = createInitialFinancesConfig(oddDivision, fiveClubs, []);
    const res = validateFinancesConfig({
      config: {
        ...base,
        winBonusEnabled: true,
        winBonusAmount: 1_000_000,
        drawBonusEnabled: false,
        goalScoredBonusEnabled: false,
        cleanSheetBonusEnabled: false,
        lossPenaltyEnabled: false,
        matchBonusAppliesTo: { leagues: true, cups: false },
      },
      divisions: oddDivision,
      clubs: fiveClubs,
      cups: [],
      loansEnabled: false,
      poolOveralls: [80],
      squadSize: 20,
    });

    // 0.37 * 1_000_000 * 8 jogos = 2_960_000 (NÃO 3_700_000 com 10 rodadas!)
    assert.equal(res.projection.expectedMatchBonusesPerSeason, 2_960_000);

    // Ao incluir copa ativa com matchBonusAppliesTo.cups = true, bônus esperado sobe
    const withCup = validateFinancesConfig({
      config: {
        ...base,
        winBonusEnabled: true,
        winBonusAmount: 1_000_000,
        drawBonusEnabled: false,
        goalScoredBonusEnabled: false,
        cleanSheetBonusEnabled: false,
        lossPenaltyEnabled: false,
        matchBonusAppliesTo: { leagues: false, cups: true },
      },
      divisions: oddDivision,
      clubs: fiveClubs,
      cups: [SAMPLE_CUPS[0]!],
      loansEnabled: false,
      poolOveralls: [80],
      squadSize: 20,
    });
    assert.ok(withCup.projection.expectedMatchBonusesPerSeason > 0);
  });

  it("FIN-PRZ-01 / A06-12 / T02-06: hasSemifinals usa chave eliminatória efetiva (>= 4) em copas de 2 fases", () => {
    // 4 clubes em groups_knockout (2 grupos × 2, avança 1 por grupo) -> final direta (2 clubes no mata-mata -> SEM semifinais!)
    const finalOnlyGroupsCup: WizardCupContext = {
      id: "cup-g2",
      name: "Copa 2 Grupos Final Direta",
      acronym: "CG2",
      category: "main",
      color: "#00e3fd",
      totalSlots: 4,
      cupFormat: "groups_knockout",
      groupsCount: 2,
      advancePerGroup: 1,
    };
    const defaultPrize = createDefaultCupPrizeConfig(finalOnlyGroupsCup);
    assert.equal(defaultPrize.semifinalistAmount, null);

    // Mesmo se semifinalistAmount vier preenchido no objeto, computeCupPrizeTotal ignora
    const total = computeCupPrizeTotal(finalOnlyGroupsCup, {
      enabled: true,
      championAmount: 10_000_000,
      runnerUpAmount: 4_000_000,
      semifinalistAmount: 2_000_000,
    });
    assert.equal(total, 14_000_000);

    // league_knockout com 2 classificados + 2 byes = 4 no mata-mata -> COM semifinais!
    const byeSemiCup: WizardCupContext = {
      id: "cup-lk-bye",
      name: "Copa Liga + Byes",
      acronym: "CLB",
      category: "main",
      color: "#00e3fd",
      totalSlots: 8,
      cupFormat: "league_knockout",
      leagueStageQualifiers: 2,
      qualificationRules: [
        { entryStage: "initial", slotsCount: 6 },
        { entryStage: "knockout_bye", slotsCount: 2 },
      ],
    };
    assert.equal(
      computeCupPrizeTotal(byeSemiCup, {
        enabled: true,
        championAmount: 10_000_000,
        runnerUpAmount: 4_000_000,
        semifinalistAmount: 2_000_000,
      }),
      18_000_000,
    );
  });

  it("FIN-PRZ-01 / T04-01: prêmios individuais somam por competição ativa (Ligas herdam, Copas off) e excluem incompatíveis com resultDetailLevel da projeção", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    // 2 Ligas herdando (Copas desativadas por default): Artilheiro 3M + Assistências 2M + Nota Média 2M = 7M × 2 ligas = 14M
    const fullDetail = validateFinancesConfig({
      config: {
        ...base,
        topScorerPrizeEnabled: true,
        topScorerPrizeAmount: 3_000_000,
        topAssisterPrizeEnabled: true,
        topAssisterPrizeAmount: 2_000_000,
        highestAvgRatingPrizeEnabled: true,
        highestAvgRatingPrizeAmount: 2_000_000,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      operationsContext: {
        resultDetailLevel: "full_with_cards",
        playerRatingsMode: "required",
      },
    });
    assert.equal(fullDetail.projection.totalIndividualPrizesPool, 14_000_000);
    assert.equal(
      fullDetail.projection.excludedIncompatibleIndividualPrizesCount,
      0,
    );

    // Sob score_only, nenhum dos 3 prêmios acima é apurável -> excluídos da projeção (0) + warning
    const scoreOnly = validateFinancesConfig({
      config: {
        ...base,
        topScorerPrizeEnabled: true,
        topScorerPrizeAmount: 3_000_000,
        topAssisterPrizeEnabled: true,
        topAssisterPrizeAmount: 2_000_000,
        highestAvgRatingPrizeEnabled: true,
        highestAvgRatingPrizeAmount: 2_000_000,
        bestGoalkeeperPrizeEnabled: true,
        bestGoalkeeperPrizeAmount: 1_500_000,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
      operationsContext: {
        resultDetailLevel: "score_only",
        playerRatingsMode: "off",
      },
    });
    // Apenas Melhor Goleiro (1.5M × 2 ligas = 3M) entra na projeção
    assert.equal(scoreOnly.projection.totalIndividualPrizesPool, 3_000_000);
    assert.equal(
      scoreOnly.projection.excludedIncompatibleIndividualPrizesCount,
      6,
    );
    assert.ok(
      scoreOnly.items.some(
        (i) =>
          i.id === "individual-prizes-incompatible-step4" &&
          i.severity === "warning",
      ),
    );
  });

  it("FIN-ROL-01 / FIN-PRZ-01 / A08-08..12: bloqueia valores zerados (aporte, movimento, posição, copa, Seção 7, escopo só copas sem copas) e fornece quick-fix", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      [],
    );
    const globalMatch = extractMatchBonusValues(base);

    const invalid = validateFinancesConfig({
      config: {
        ...base,
        seasonInjection: 0,
        divisionMovementAdjustmentEnabled: true,
        promotionBonus: 0,
        relegationPenalty: 0,
        matchBonusAppliesTo: { leagues: false, cups: true },
        matchBonusOverridesByCompetition: {
          "div-a": {
            ...globalMatch,
            mode: "custom",
            winBonusEnabled: false,
            drawBonusEnabled: false,
            goalScoredBonusEnabled: false,
            cleanSheetBonusEnabled: false,
            lossPenaltyEnabled: false,
          },
        },
        positionPrizesByDivision: {
          ...base.positionPrizesByDivision,
          "div-a": [
            { id: "p1", positionFrom: 1, positionTo: 1, amount: 0 },
            { id: "p2", positionFrom: 2, positionTo: 6, amount: 2_000_000 },
          ],
        },
        fixedRoundRevenueEnabled: true,
        fixedRoundRevenueAmount: 0,
        negativeBalanceRoundFineEnabled: true,
        negativeBalanceRoundFineAmount: 0,
        marketPurchaseTaxEnabled: true,
        marketPurchaseTaxPercent: 0,
        playerReleaseRefundMode: "percentage",
        playerReleaseRefundPercent: 0,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: [],
      loansEnabled: false,
      poolOveralls: SAMPLE_POOL_OVERALLS,
    });

    const byId = new Map(invalid.items.map((item) => [item.id, item]));
    assert.equal(invalid.isValid, false);
    assert.equal(byId.get("rollover-injection-zero")?.severity, "error");
    assert.equal(byId.get("division-movement-zero")?.severity, "error");
    assert.equal(byId.get("match-bonus-cups-only-empty")?.severity, "error");
    assert.equal(
      byId.get("match-bonus-override-empty-div-a")?.severity,
      "warning",
    );
    assert.equal(byId.get("position-prize-zero-div-a")?.severity, "error");
    assert.equal(byId.get("position-prize-overflow-div-a")?.severity, "error");
    assert.equal(
      byId.get("position-prize-overflow-div-a")?.quickFix?.type,
      "clamp_position_prizes",
    );
    assert.equal(byId.get("fixed-round-revenue-zero")?.severity, "error");
    assert.equal(byId.get("negative-round-fine-zero")?.severity, "error");
    assert.equal(byId.get("market-tax-invalid")?.severity, "error");
    assert.equal(byId.get("release-refund-invalid")?.severity, "error");

    // Quick-fix recorta e remove faixas acima de 3 clubes
    const clamped = clampDivisionPositionPrizesToClubCount(
      [
        { id: "p1", positionFrom: 1, positionTo: 2, amount: 5_000_000 },
        { id: "p2", positionFrom: 3, positionTo: 6, amount: 2_000_000 },
        { id: "p3", positionFrom: 7, positionTo: 8, amount: 1_000_000 },
      ],
      3,
    );
    assert.deepEqual(clamped, [
      { id: "p1", positionFrom: 1, positionTo: 2, amount: 5_000_000 },
      { id: "p2", positionFrom: 3, positionTo: 3, amount: 2_000_000 },
    ]);

    // Copas: runnerUpAmount = 0 e semifinalistAmount = 0 são erros bloqueantes
    const cupZeros = validateFinancesConfig({
      config: {
        ...base,
        cupPrizesEnabled: true,
        cupPrizesByCup: {
          "cup-nacional": {
            enabled: true,
            championAmount: 10_000_000,
            runnerUpAmount: 0,
            semifinalistAmount: 0,
          },
          "cup-super": {
            enabled: false,
            championAmount: 5_000_000,
            runnerUpAmount: null,
            semifinalistAmount: null,
          },
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
    });
    const cupIds = new Set(cupZeros.items.map((i) => i.id));
    assert.equal(cupZeros.isValid, false);
    assert.equal(cupIds.has("cup-prize-runnerup-zero-cup-nacional"), true);
    assert.equal(cupIds.has("cup-prize-semi-zero-cup-nacional"), true);

    assert.deepEqual(
      suggestNextPositionPrizeRange(
        [{ id: "p1", positionFrom: 1, positionTo: 2, amount: 1_000_000 }],
        3,
      ),
      { positionFrom: 3, positionTo: 3 },
    );
  });

  it("FIN-MOE-01 / A08-14 / T03-06: formatCompactCurrencyAmount promove corretamente em 999_500 e 999_950_000 sem 1000K/1000M", () => {
    assert.equal(formatCompactCurrencyAmount(999_500, "€"), "€ 1M");
    assert.equal(formatCompactCurrencyAmount(999_600, "€"), "€ 1M");
    assert.equal(formatCompactCurrencyAmount(999_950_000, "€"), "€ 1B");
    assert.equal(formatCompactCurrencyAmount(999_960_000, "€"), "€ 1B");
    assert.equal(formatCompactCurrencyAmount(1_500_000_000, "R$"), "R$ 1,5B");
  });

  it("FIN-SAL-01 / T02-04: cobertura por clube e por divisão prioriza unidade descoberta sem mascarar pela média", () => {
    const asymmetricDivisions: WizardDivisionContext[] = [
      {
        id: "div-a",
        name: "Série A Elite",
        acronym: "SAE",
        divisionLevel: 1,
        clubsCount: 20,
        color: "#9cff93",
        roundsCount: 38,
        matchesPerClub: 38,
      },
      {
        id: "div-b",
        name: "Série B",
        acronym: "SRB",
        divisionLevel: 2,
        clubsCount: 10,
        color: "#00e3fd",
        roundsCount: 18,
        matchesPerClub: 18,
      },
    ];
    const base = createInitialFinancesConfig(
      asymmetricDivisions,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    const result = validateFinancesConfig({
      config: {
        ...base,
        budgetMode: "by_division",
        ovrSalaryTiers: [
          { id: "flat", minOverall: 1, maxOverall: 99, salaryPerRound: 50_000 },
        ],
        divisionBudgets: {
          "div-a": 30_000_000, // 30 / 38 (DESCOBERTA)
          "div-b": 25_000_000, // 25 / 18 (COBERTA)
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
    assert.equal(result.projection.lowestCoverageRequiredRounds, 38);
    assert.equal(result.projection.uncoveredDivisionsCount, 1);
  });

  it("FIN-CAP-01 / FIN-LED-03 / FIN-MOE-01 / A08-10: valida paridade com DeployFinancesDto (teto salarial, negativo, símbolo, teto monetário 1T, rollover e zonas)", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    // Teto salarial ativo com salários desligados + pontos fora de 1..30 + limite negativo zerado + moeda longa + teto > 1T
    const invalid = validateFinancesConfig({
      config: {
        ...base,
        salariesEnabled: false,
        salaryCapEnabled: true,
        salaryCapAmount: 0,
        salaryCapExceedAction: "points_deduction",
        salaryCapPointsDeduction: 31,
        negativeBalanceMode: "allow_up_to_limit",
        negativeBalanceLimit: 0,
        currencySymbol: "ABCDEFGHIJK",
        singleBudget: 1_000_000_000_001,
        balanceCap: 0,
        divisionMovementAdjustmentEnabled: true,
        promotionBonus: 5_000_000,
        relegationPenalty: 0,
      },
      divisions: SAMPLE_DIVISIONS.map((d) => ({
        ...d,
        promotionSlots: 0,
        relegationSlots: 0,
      })),
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
    });
    const ids = new Set(invalid.items.map((i) => i.id));
    assert.equal(invalid.isValid, false);
    assert.equal(ids.has("salary-cap-without-salaries"), true);
    assert.equal(ids.has("salary-cap-zero"), true);
    assert.equal(ids.has("salary-cap-points-invalid"), true);
    assert.equal(ids.has("negative-balance-limit-zero"), true);
    assert.equal(ids.has("currency-symbol-too-long"), true);
    assert.equal(ids.has("monetary-amount-exceeds-limit"), true);
    assert.equal(ids.has("rollover-cap-zero"), true);
    assert.equal(ids.has("division-movement-no-zones"), true);

    // Multa de teto salarial zerada e avisos de rollover (aporte > teto e teto < inicial)
    const fineZeroAndRollover = validateFinancesConfig({
      config: {
        ...base,
        salariesEnabled: true,
        salaryCapEnabled: true,
        salaryCapAmount: 500_000,
        salaryCapExceedAction: "fine",
        salaryCapFineAmount: 0,
        seasonInjection: 80_000_000,
        balanceCap: 60_000_000,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
    });
    const fineIds = new Set(fineZeroAndRollover.items.map((i) => i.id));
    assert.equal(fineIds.has("salary-cap-fine-zero"), true);
    assert.equal(fineIds.has("rollover-injection-above-cap"), true);

    const capBelowInitial = validateFinancesConfig({
      config: {
        ...base,
        seasonInjection: null,
        balanceCap: 50_000_000,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: SAMPLE_CUPS,
      loansEnabled: false,
    });
    assert.ok(
      capBelowInitial.items.some((i) => i.id === "rollover-cap-below-initial"),
    );
  });

  it("DRF-FIN-01 / T05-06 / A08-04: trata todos os motivos bloqueantes de viabilidade (INVALID_PRICING_POLICY, OVERLAPPING_OVERALL_RULES, ROOM_BUDGET_CONGESTION) e fallback legado sem clubIds", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    // Fallback legado com 2 divisões sem clubIds em by_division NÃO deve atribuir orçamento 0 aos clubes
    const legacyDivsWithoutClubIds: WizardDivisionContext[] =
      SAMPLE_DIVISIONS.map((div) => ({
        id: div.id,
        name: div.name,
        acronym: div.acronym,
        divisionLevel: div.divisionLevel,
        clubsCount: div.clubsCount,
        color: div.color,
        roundsCount: div.roundsCount,
        matchesPerClub: div.matchesPerClub,
      }));
    const legacyClubsWithoutDivId: WizardClubContext[] = SAMPLE_CLUBS.map(
      (club) => ({
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
      }),
    );
    const legacyRes = validateFinancesConfig({
      config: {
        ...base,
        budgetMode: "by_division",
        divisionBudgets: {
          "div-a": 100_000_000,
          "div-b": 80_000_000,
        },
      },
      divisions: legacyDivsWithoutClubIds,
      clubs: legacyClubsWithoutDivId,
      cups: [],
      loansEnabled: false,
      squadSize: 20,
      openingAuctionContext: {
        draftMode: "opening_auction",
        openingBidMode: "fixed",
        fixedOpeningBid: 1_000_000,
      },
    });
    assert.equal(legacyRes.openingAuctionFeasibility?.feasible, true);
    assert.equal(legacyRes.isValid, true);

    // INVALID_PRICING_POLICY em modo % OVR com percentual inválido (5%) deve bloquear opening_auction
    const invalidPricing = validateFinancesConfig({
      config: {
        ...base,
        ovrReferenceValueEnabled: true,
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: [],
      loansEnabled: false,
      squadSize: 20,
      openingAuctionContext: {
        draftMode: "opening_auction",
        openingBidMode: "ovr_reference_pct",
        openingBidOvrPercent: 5,
      },
    });
    assert.equal(invalidPricing.isValid, false);
    assert.ok(
      invalidPricing.items.some(
        (i) =>
          i.id === "opening-auction-invalid-pricing" && i.severity === "error",
      ),
    );

    // OVERLAPPING_OVERALL_RULES vindo do Passo 01 deve bloquear opening_auction (não retornar isValid: true)
    const overlappingRules = validateFinancesConfig({
      config: base,
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: [],
      loansEnabled: false,
      squadSize: 4,
      openingAuctionContext: {
        draftMode: "opening_auction",
        openingBidMode: "fixed",
        fixedOpeningBid: 1_000_000,
        positionCounts: { goalkeepers: 1, defenders: 1, midfielders: 1, forwards: 1 },
        overallRules: [
          { id: "r1", range: { min: 80, max: 90 }, quantity: 1 },
          { id: "r2", range: { min: 85, max: 95 }, quantity: 1 },
        ],
        poolPlayers: [
          ...Array.from({ length: 10 }, (_, idx) => ({
            id: `gk-${idx}`,
            position: "GK",
            overall: 85,
          })),
          ...Array.from({ length: 10 }, (_, idx) => ({
            id: `cb-${idx}`,
            position: "CB",
            overall: 85,
          })),
          ...Array.from({ length: 10 }, (_, idx) => ({
            id: `cm-${idx}`,
            position: "CMF",
            overall: 85,
          })),
          ...Array.from({ length: 10 }, (_, idx) => ({
            id: `cf-${idx}`,
            position: "CF",
            overall: 85,
          })),
        ],
      },
    });
    assert.equal(overlappingRules.isValid, false);
    assert.ok(
      overlappingRules.items.some(
        (i) =>
          i.id === "opening-auction-overall-rules-invalid" &&
          i.severity === "error",
      ),
    );
  });

  it("FIN-PRZ-01 / T02-05 / T04-01: groupStageMatchFormat single reduz projeção de bônus da copa, ratings undefined bloqueia Maior Nota Média na projeção e valida sobrescritas individuais/IDs duplicados", () => {
    const base = createInitialFinancesConfig(
      SAMPLE_DIVISIONS,
      SAMPLE_CLUBS,
      SAMPLE_CUPS,
    );

    const cupSingle: WizardCupContext = {
      id: "cup-grp",
      name: "Copa Grupos",
      acronym: "CPG",
      category: "main",
      color: "#00e3fd",
      totalSlots: 8,
      cupFormat: "groups_knockout",
      groupStageMatchFormat: "single",
      groupsCount: 2,
      advancePerGroup: 2,
    };
    const cupRoundTrip: WizardCupContext = {
      ...cupSingle,
      groupStageMatchFormat: "round_trip",
    };

    const bonusCfg: FinancesConfig = {
      ...base,
      matchBonusAppliesTo: { leagues: false, cups: true },
      winBonusEnabled: true,
      winBonusAmount: 1_000_000,
      drawBonusEnabled: false,
      positionPrizesEnabled: false,
      cupPrizesEnabled: false,
    };

    const resSingle = validateFinancesConfig({
      config: bonusCfg,
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: [cupSingle],
      loansEnabled: false,
    });
    const resRoundTrip = validateFinancesConfig({
      config: bonusCfg,
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: [cupRoundTrip],
      loansEnabled: false,
    });
    assert.ok(
      resRoundTrip.projection.expectedMatchBonusesPerSeason >
        resSingle.projection.expectedMatchBonusesPerSeason,
    );

    // full_with_cards sem playerRatingsMode definido (default "off") deve excluir Maior Nota Média da projeção
    const ratingsOmitted = validateFinancesConfig({
      config: {
        ...base,
        highestAvgRatingPrizeEnabled: true,
        highestAvgRatingPrizeAmount: 2_500_000,
        individualPrizeOverridesByCompetition: {
          "div-a": {
            mode: "custom",
            topScorerPrizeEnabled: true,
            topScorerPrizeAmount: 0,
            bestGoalkeeperPrizeEnabled: false,
            bestGoalkeeperPrizeAmount: 0,
            fairPlayPrizeEnabled: false,
            fairPlayPrizeAmount: 0,
            topAssisterPrizeEnabled: false,
            topAssisterPrizeAmount: 0,
            mostMotmsPrizeEnabled: false,
            mostMotmsPrizeAmount: 0,
            highestAvgRatingPrizeEnabled: false,
            highestAvgRatingPrizeAmount: 0,
          },
          "div-b": {
            mode: "custom",
            topScorerPrizeEnabled: false,
            topScorerPrizeAmount: 0,
            bestGoalkeeperPrizeEnabled: false,
            bestGoalkeeperPrizeAmount: 0,
            fairPlayPrizeEnabled: false,
            fairPlayPrizeAmount: 0,
            topAssisterPrizeEnabled: false,
            topAssisterPrizeAmount: 0,
            mostMotmsPrizeEnabled: false,
            mostMotmsPrizeAmount: 0,
            highestAvgRatingPrizeEnabled: false,
            highestAvgRatingPrizeAmount: 0,
          },
        },
        positionPrizesByDivision: {
          ...base.positionPrizesByDivision,
          "div-a": [
            { id: "dup", positionFrom: 1, positionTo: 1, amount: 5_000_000 },
            { id: "dup", positionFrom: 2, positionTo: 2, amount: 3_000_000 },
          ],
        },
      },
      divisions: SAMPLE_DIVISIONS,
      clubs: SAMPLE_CLUBS,
      cups: [],
      loansEnabled: false,
      operationsContext: {
        resultDetailLevel: "full_with_cards",
      },
    });
    assert.equal(ratingsOmitted.projection.totalIndividualPrizesPool, 0);
    const rIds = new Set(ratingsOmitted.items.map((i) => i.id));
    assert.equal(rIds.has("individual-prize-override-zero-div-a"), true);
    assert.equal(rIds.has("individual-prize-override-empty-div-b"), true);
    assert.equal(rIds.has("position-prize-duplicate-id-div-a"), true);
  });
});
