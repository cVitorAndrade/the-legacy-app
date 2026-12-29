import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MANUALLY_REVERSIBLE_LEDGER_CATEGORIES,
  type OvrSalaryTier,
} from "@repo/contracts";
import {
  computeCashflowTimeline,
  computeCategoryBreakdown,
  computeFinanceHealthAlerts,
  computeSeasonProjection,
  exportLedgerToCsv,
  formatFinanceCompact,
  formatLedgerTimestampBr,
  formatSignedFinanceCurrency,
  getLedgerCategoryMeta,
  isAllowedAdminAdjustmentDirection,
  isManuallyReversibleLedgerCategory,
  resolveEffectiveDivisionIndividualPrizes,
  resolveEffectiveDivisionMatchBonuses,
  resolvePlayerRoundSalary,
  simulateTransferImpact,
  type ClubPayrollSummary,
  type FederationFinancePolicy,
  type FinancialLedgerEntry,
  type LedgerBalanceSummary,
  type PayrollPlayerRow,
} from "./finance-engine";

// Regra: A15-17 — fixture local pura (sem importar de app/app/federations/new/finances/_components)
const DEFAULT_SALARY_TIERS: OvrSalaryTier[] = [
  { id: "t-1", minOverall: 1, maxOverall: 74, salaryPerRound: 20_000 },
  { id: "t-2", minOverall: 75, maxOverall: 79, salaryPerRound: 50_000 },
  { id: "t-3", minOverall: 80, maxOverall: 84, salaryPerRound: 100_000 },
  { id: "t-4", minOverall: 85, maxOverall: 89, salaryPerRound: 150_000 },
  { id: "t-5", minOverall: 90, maxOverall: 99, salaryPerRound: 250_000 },
];

function makePolicy(
  overrides: Partial<FederationFinancePolicy> = {},
): FederationFinancePolicy {
  return {
    federationId: "fed-1",
    economyEnabled: true,
    disabledReason: null,
    economyModelLabel: "Ledger + Salários",
    currencySymbol: "€",
    budgetMode: "single_value",
    initialClubBudget: 100_000_000,
    seasonRolloverMode: "accumulate",
    seasonInjection: null,
    balanceCap: null,
    divisionMovementAdjustmentEnabled: false,
    promotionBonus: 0,
    relegationPenalty: 0,
    reserveBalanceOnBid: true,
    negativeBalanceMode: "block",
    negativeBalanceLimit: 0,
    negativeBalanceRoundFineEnabled: true,
    negativeBalanceRoundFineAmount: 1_000_000,
    salariesEnabled: true,
    salaryBillingCycle: "per_closed_round",
    loanSalaryPayer: "receiving_club",
    ovrSalaryTiers: DEFAULT_SALARY_TIERS,
    salaryCapEnabled: true,
    salaryCapAmount: 2_500_000,
    resolvedSalaryCapAmount: 2_500_000,
    salaryCapExceedAction: "block_signings",
    salaryCapFineAmount: 500_000,
    salaryCapPointsDeduction: 3,
    winBonusEnabled: true,
    winBonusAmount: 500_000,
    drawBonusEnabled: true,
    drawBonusAmount: 200_000,
    goalScoredBonusEnabled: false,
    goalScoredBonusAmount: 0,
    cleanSheetBonusEnabled: false,
    cleanSheetBonusAmount: 0,
    lossPenaltyEnabled: false,
    lossPenaltyAmount: 0,
    matchBonusAppliesTo: { leagues: true, cups: false },
    matchBonusOverridesByCompetition: {},
    woFineEnabled: false,
    woFineAmount: 0,
    woFineLedgerCategory: "fine",
    loansEnabled: true,
    fixedRoundRevenueEnabled: true,
    fixedRoundRevenueAmount: 500_000,
    marketPurchaseTaxEnabled: true,
    marketPurchaseTaxPercent: 5,
    marketPurchaseTaxPct: 5,
    playerReleaseRefundMode: "percentage",
    playerReleaseRefundPercent: 50,
    playerReleaseRefundPct: 50,
    ovrReferenceValueEnabled: true,
    ovrReferenceValueTiers: [
      { id: "r-1", minOverall: 1, maxOverall: 99, referenceValue: 5_000_000 },
    ],
    positionPrizesEnabled: true,
    divisionPositionPrizes: [
      { id: "p1", positionFrom: 1, positionTo: 1, amount: 15_000_000 },
    ],
    cupPrizesEnabled: false,
    cupPrizes: [],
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
    individualPrizeOverridesByCompetition: {},
    prizePayoutTiming: "on_season_close",
    balanceVisibility: "public",
    manualAdminAdjustmentEnabled: true,
    unassignedClubBehavior: "frozen_economy",
    totalSeasonRounds: 14,
    ...overrides,
  };
}

function makeBalances(
  overrides: Partial<LedgerBalanceSummary> = {},
): LedgerBalanceSummary {
  return {
    availableBalance: 20_000_000,
    escrowReserved: 0,
    accountingBalance: 20_000_000,
    maxBidPower: 20_000_000,
    openingBalance: 100_000_000,
    carryOverBalance: 0,
    totalOperationalCredits: 5_000_000,
    totalOperationalDebits: 85_000_000,
    netSeasonFlow: -80_000_000,
    entriesCount: 4,
    reversalsCount: 0,
    reversedEntryIds: new Set(),
    runningBalanceById: new Map(),
    integrityVerified: true,
    ledgerChecksum: "LGCY-1234ABCD5678EF90",
    ...overrides,
  };
}

function makePlayerRow(
  overrides: Partial<PayrollPlayerRow> = {},
): PayrollPlayerRow {
  return {
    playerId: "p-1",
    shirtNumber: 10,
    name: "Del Piero",
    position: "SS",
    positionCategory: "FWD",
    overall: 92,
    age: 31,
    roundSalary: 250_000,
    seasonSalary: 3_500_000,
    remainingSeasonSalary: 3_000_000,
    payrollSharePercent: 62.5,
    marketValue: 25_000_000,
    resolvedMarketValue: 25_000_000,
    contractOrigin: "draft",
    isOnLoan: false,
    isLoanedOut: false,
    loanFromClubId: null,
    tierLabel: "OVR 90–99",
    contractTierLabel: "OVR 90–99",
    projectedNextSeasonSalary: 250_000,
    projectedTierLabel: "OVR 90–99",
    hasRenewalSalaryChange: false,
    ...overrides,
  };
}

function makePayroll(
  overrides: Partial<ClubPayrollSummary> = {},
): ClubPayrollSummary {
  const players = [
    makePlayerRow(),
    makePlayerRow({
      playerId: "p-2",
      shirtNumber: 9,
      name: "Trezeguet",
      position: "CF",
      overall: 88,
      age: 29,
      roundSalary: 150_000,
      seasonSalary: 2_100_000,
      remainingSeasonSalary: 1_800_000,
      payrollSharePercent: 37.5,
      marketValue: 15_000_000,
      resolvedMarketValue: 15_000_000,
      tierLabel: "OVR 85–89",
      contractTierLabel: "OVR 85–89",
      projectedNextSeasonSalary: 150_000,
      projectedTierLabel: "OVR 85–89",
    }),
  ];
  return {
    players,
    totalPlayersCount: players.length,
    totalRoundSalary: 400_000,
    totalSeasonSalary: 5_600_000,
    remainingSeasonSalary: 4_800_000,
    salaryCapAmount: 2_500_000,
    resolvedSalaryCapAmount: 2_500_000,
    salaryCapUsagePercent: 16,
    salaryCapHeadroom: 2_100_000,
    resolvedSalaryCapHeadroom: 2_100_000,
    isOverSalaryCap: false,
    payrollCoverageRounds: 50,
    totalMarketValue: 40_000_000,
    resolvedTotalMarketValue: 40_000_000,
    marketValueBasis: "ovr_reference",
    sectorBreakdown: [],
    topEarners: players,
    ...overrides,
  };
}

describe("finance-engine (analytics, projection, simulator, CSV, policies)", () => {
  it("FIN-LED-02 (A15-02): permite estorno manual apenas nas 10 categorias unilaterais e bloqueia as 10 acopladas", () => {
    assert.equal(MANUALLY_REVERSIBLE_LEDGER_CATEGORIES.length, 10);
    for (const cat of MANUALLY_REVERSIBLE_LEDGER_CATEGORIES) {
      assert.equal(isManuallyReversibleLedgerCategory(cat), true);
    }

    const blocked = [
      "opening_balance",
      "reversal",
      "escrow_hold",
      "escrow_release",
      "auction_win",
      "transfer_in",
      "transfer_out",
      "market_tax",
      "release_refund",
      "salary_payroll",
    ] as const;
    for (const cat of blocked) {
      assert.equal(isManuallyReversibleLedgerCategory(cat), false);
    }
  });

  it("FIN-LED-03 (A15-06): valida direções estritamente coerentes por categoria em lançamentos manuais", () => {
    assert.equal(
      isAllowedAdminAdjustmentDirection("admin_adjustment", "credit"),
      true,
    );
    assert.equal(
      isAllowedAdminAdjustmentDirection("admin_adjustment", "debit"),
      true,
    );
    assert.equal(isAllowedAdminAdjustmentDirection("fine", "debit"), true);
    assert.equal(isAllowedAdminAdjustmentDirection("fine", "credit"), false);
    assert.equal(
      isAllowedAdminAdjustmentDirection("match_bonus", "credit"),
      true,
    );
    assert.equal(
      isAllowedAdminAdjustmentDirection("match_bonus", "debit"),
      false,
    );
    assert.equal(
      isAllowedAdminAdjustmentDirection("season_prize", "debit"),
      false,
    );
    assert.equal(
      isAllowedAdminAdjustmentDirection("cup_prize", "debit"),
      false,
    );
  });

  it("PLT-TIM-01 (A15-11): formatLedgerTimestampBr aplica Federation.timezone com ano (dd/MM/yy HH:mm) e fallback seguro", () => {
    const iso = "2026-12-31T23:30:00.000Z";
    assert.equal(
      formatLedgerTimestampBr(iso, "America/Sao_Paulo"),
      "31/12/26 20:30",
    );
    assert.equal(
      formatLedgerTimestampBr(iso, "Asia/Tokyo"),
      "01/01/27 08:30",
    );
    // Timezone inválido cai no fallback padrão sem lançar exceção
    assert.equal(
      formatLedgerTimestampBr(iso, "Invalid/Timezone"),
      "31/12/26 20:30",
    );
    assert.equal(formatLedgerTimestampBr("invalid-date"), "—");
  });

  it("FIN-ROL-01: computeCashflowTimeline preserva saldo acumulado contínuo em janelas filtradas por Temporada 2+ usando runningBalance do servidor", () => {
    const season2Entries: FinancialLedgerEntry[] = [
      {
        id: "e-10",
        federationId: "fed-1",
        clubId: "club-1",
        seasonId: "season-2",
        sequence: 10,
        direction: "credit",
        amount: 5_000_000,
        signedAmount: 5_000_000,
        escrowDelta: 0,
        runningBalance: 125_000_000,
        category: "fixed_revenue",
        description: "Cota R1 T2",
        causeRef: "payroll:r1",
        counterpartyLabel: "Liga",
        actorName: "Owner",
        actorRole: "owner",
        idempotencyKey: "k-10",
        reversedEntryId: null,
        roundNumber: 1,
        createdAtIso: "2026-12-14T10:00:00.000Z",
        metadata: {},
      },
      {
        id: "e-11",
        federationId: "fed-1",
        clubId: "club-1",
        seasonId: "season-2",
        sequence: 11,
        direction: "debit",
        amount: 2_000_000,
        signedAmount: -2_000_000,
        escrowDelta: 0,
        runningBalance: 123_000_000,
        category: "salary_payroll",
        description: "Folha R2 T2",
        causeRef: "payroll:r2",
        counterpartyLabel: "Elenco",
        actorName: "Owner",
        actorRole: "owner",
        idempotencyKey: "k-11",
        reversedEntryId: null,
        roundNumber: 2,
        createdAtIso: "2026-12-14T11:00:00.000Z",
        metadata: {},
      },
      {
        id: "e-12",
        federationId: "fed-1",
        clubId: "club-1",
        seasonId: "season-2",
        sequence: 12,
        direction: "credit",
        amount: 3_000_000,
        signedAmount: 3_000_000,
        escrowDelta: 0,
        runningBalance: 126_000_000,
        category: "admin_adjustment",
        description: "Ajuste manual pós-R2",
        causeRef: "manual:r2",
        counterpartyLabel: "Admin",
        actorName: "Owner",
        actorRole: "owner",
        idempotencyKey: "k-12",
        reversedEntryId: null,
        roundNumber: null,
        createdAtIso: "2026-12-14T12:00:00.000Z",
        metadata: {},
      },
    ];

    const timeline = computeCashflowTimeline(season2Entries, 0);
    assert.equal(timeline.length, 2);
    assert.equal(timeline[0]?.roundNumber, 1);
    assert.equal(timeline[0]?.availableBalance, 125_000_000);
    assert.equal(timeline[1]?.roundNumber, 2);
    assert.equal(timeline[1]?.availableBalance, 126_000_000);

    const breakdown = computeCategoryBreakdown(season2Entries);
    assert.equal(breakdown.length, 3);

    // Pares (original + estorno) dentro da mesma janela são descontados no fallback offline
    const withCanceledPair: FinancialLedgerEntry[] = [
      ...season2Entries,
      {
        id: "e-13",
        federationId: "fed-1",
        clubId: "club-1",
        seasonId: "season-2",
        sequence: 13,
        direction: "debit",
        amount: 3_000_000,
        signedAmount: -3_000_000,
        escrowDelta: 0,
        runningBalance: 123_000_000,
        category: "reversal",
        description: "Estorno ajuste pós-R2",
        causeRef: "reversal:e-12",
        counterpartyLabel: "Admin",
        actorName: "Owner",
        actorRole: "owner",
        idempotencyKey: "k-13",
        reversedEntryId: "e-12",
        roundNumber: 2,
        createdAtIso: "2026-12-14T12:10:00.000Z",
        metadata: {},
      },
    ];
    const canceledBreakdown = computeCategoryBreakdown(withCanceledPair);
    assert.equal(
      canceledBreakdown.some((item) => item.group === "adjustments_reversals"),
      false,
    );
  });

  it("T04-02 & A15-10 & FIN-CAP-01: projeção de temporada respeita overrides da divisão, lossPenalty, múltiplas copas com hasSemifinals e multa rodada a rodada em accountingBalance < 0", () => {
    const policy = makePolicy({
      totalSeasonRounds: 10,
      winBonusEnabled: true,
      winBonusAmount: 1_000_000,
      lossPenaltyEnabled: true,
      lossPenaltyAmount: 300_000,
      fixedRoundRevenueEnabled: false,
      matchBonusOverridesByCompetition: {
        "div-disabled": {
          mode: "disabled",
          winBonusEnabled: false,
          winBonusAmount: 0,
          drawBonusEnabled: false,
          drawBonusAmount: 0,
          goalScoredBonusEnabled: false,
          goalScoredBonusAmount: 0,
          cleanSheetBonusEnabled: false,
          cleanSheetBonusAmount: 0,
          lossPenaltyEnabled: false,
          lossPenaltyAmount: 0,
        },
        "div-custom": {
          mode: "custom",
          winBonusEnabled: true,
          winBonusAmount: 200_000,
          drawBonusEnabled: false,
          drawBonusAmount: 0,
          goalScoredBonusEnabled: false,
          goalScoredBonusAmount: 0,
          cleanSheetBonusEnabled: false,
          cleanSheetBonusAmount: 0,
          lossPenaltyEnabled: true,
          lossPenaltyAmount: 500_000,
        },
      },
      cupPrizesEnabled: true,
      cupPrizes: [
        {
          cupId: "cup-main",
          cupName: "Copa Nacional",
          acronym: "CN",
          hasSemifinals: true,
          config: {
            enabled: true,
            championAmount: 10_000_000,
            runnerUpAmount: 5_000_000,
            semifinalistAmount: 2_000_000,
          },
        },
        {
          cupId: "cup-super",
          cupName: "Supercopa",
          acronym: "SC",
          hasSemifinals: false,
          config: {
            enabled: true,
            championAmount: 3_000_000,
            runnerUpAmount: 1_000_000,
            semifinalistAmount: 500_000, // ignorado porque hasSemifinals === false
          },
        },
      ],
      negativeBalanceRoundFineEnabled: true,
      negativeBalanceRoundFineAmount: 1_000_000,
    });

    const disabledBonuses = resolveEffectiveDivisionMatchBonuses(
      policy,
      "div-disabled",
    );
    assert.equal(disabledBonuses.winBonusEnabled, false);
    assert.equal(disabledBonuses.winBonusAmount, 0);

    // Clube já começa com saldo contábil negativo (-2M) nas 4 rodadas restantes:
    // mesmo fechando positivo após prêmios finais (+15M liga + 2M Copa Nacional + 3M Supercopa),
    // sofre multa em cada rodada que encerrar com accountingBalance < 0!
    const proj = computeSeasonProjection({
      balances: makeBalances({
        availableBalance: -2_000_000,
        accountingBalance: -2_000_000,
      }),
      payroll: makePayroll({ totalRoundSalary: 500_000 }),
      policy,
      currentRoundNumber: 6, // 4 rodadas restantes
      scenarioId: "conservative",
      projectedFinalPosition: 1,
      activeDivisionId: "div-disabled", // sem bônus de jogo -> saldo contábil cai todo turno
      projectedCupStagesByCupId: {
        "cup-main": "semifinalist", // +2M
        "cup-super": "champion", // +3M
      },
    });

    assert.equal(proj.remainingRounds, 4);
    assert.equal(proj.projectedMatchBonuses, 0);
    assert.equal(proj.projectedCupPrize, 5_000_000);
    assert.equal(proj.projectedNegativeFines, 4_000_000); // 4 rodadas negativas × 1M
    assert.equal(proj.projectedEndBalance > 0, true);

    // Supercopa sem semifinais nunca paga semifinalistAmount mesmo se forçado
    const superSemi = computeSeasonProjection({
      balances: makeBalances(),
      payroll: makePayroll(),
      policy,
      currentRoundNumber: 9,
      scenarioId: "current_pace",
      projectedFinalPosition: 1,
      activeDivisionId: "div-custom",
      projectedCupStagesByCupId: {
        "cup-super": "semifinalist",
      },
    });
    assert.equal(superSemi.projectedCupPrize, 0);

    // FIN-PRZ-01: resolveEffectiveDivisionIndividualPrizes respeita inherit / custom / disabled e protege contra chaves de protótipo
    const prizePolicy = makePolicy({
      topScorerPrizeEnabled: true,
      topScorerPrizeAmount: 4_000_000,
      individualPrizeOverridesByCompetition: {
        "div-disabled": {
          mode: "disabled",
          topScorerPrizeEnabled: true,
          topScorerPrizeAmount: 9_999_999,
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
        "div-custom": {
          mode: "custom",
          topScorerPrizeEnabled: true,
          topScorerPrizeAmount: 1_250_000,
          bestGoalkeeperPrizeEnabled: true,
          bestGoalkeeperPrizeAmount: 800_000,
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
    });
    assert.equal(
      resolveEffectiveDivisionIndividualPrizes(prizePolicy, "div-inherit")
        .topScorerPrizeAmount,
      4_000_000,
    );
    assert.equal(
      resolveEffectiveDivisionIndividualPrizes(prizePolicy, "div-disabled")
        .topScorerPrizeEnabled,
      false,
    );
    assert.equal(
      resolveEffectiveDivisionIndividualPrizes(prizePolicy, "div-custom")
        .topScorerPrizeAmount,
      1_250_000,
    );
    assert.equal(
      resolveEffectiveDivisionIndividualPrizes(prizePolicy, "toString")
        .topScorerPrizeAmount,
      4_000_000,
    );

    // FIN-CAP-01: projeção inclui multa recorrente por excesso de teto salarial (salaryCapExceedAction: 'fine')
    const capFineProj = computeSeasonProjection({
      balances: makeBalances({
        availableBalance: 2_000_000,
        accountingBalance: 2_000_000,
      }),
      payroll: makePayroll({
        totalRoundSalary: 3_000_000,
        isOverSalaryCap: true,
      }),
      policy: makePolicy({
        totalSeasonRounds: 10,
        winBonusEnabled: false,
        drawBonusEnabled: false,
        fixedRoundRevenueEnabled: false,
        positionPrizesEnabled: false,
        salaryCapEnabled: true,
        salaryCapAmount: 2_500_000,
        resolvedSalaryCapAmount: 2_500_000,
        salaryCapExceedAction: "fine",
        salaryCapFineAmount: 500_000,
        negativeBalanceRoundFineEnabled: true,
        negativeBalanceRoundFineAmount: 200_000,
      }),
      currentRoundNumber: 8, // 2 rodadas restantes
      scenarioId: "conservative",
      projectedFinalPosition: 5,
    });
    assert.equal(capFineProj.projectedSalaryCapFines, 1_000_000); // 2 × 500k
    assert.equal(capFineProj.projectedNegativeFines, 400_000); // 2 × 200k
    assert.equal(
      capFineProj.projectedEndBalance,
      2_000_000 - 6_000_000 - 1_000_000 - 400_000,
    );
  });

  it("FIN-VAL-01 / MKT-LOA-01 / SQD-ELE-01 / A15-10 / FIN-ROL-01: simulador suporta agente livre 0, respeita loansEnabled, bloqueia venda de isOnLoan/isLoanedOut, valida 11..32 e esclarece balanceCap na virada", () => {
    const loanedInPlayer = makePlayerRow({
      playerId: "p-loan-in",
      name: "Emprestado",
      isOnLoan: true,
      isLoanedOut: false,
      roundSalary: 100_000,
    });
    const loanedOutPlayer = makePlayerRow({
      playerId: "p-loan-out",
      name: "Cedido",
      isOnLoan: false,
      isLoanedOut: true,
      roundSalary: 80_000,
    });
    const freeAcquiredPlayer = makePlayerRow({
      playerId: "p-free",
      name: "Livre OVR",
      marketValue: 0,
      resolvedMarketValue: null,
      roundSalary: 50_000,
    });

    // 1. Agente livre (purchasePrice = 0, includeIncomingPlayer = true) cobra salário do OVR 25 (escala 1..99)
    const freeAgentRes = simulateTransferImpact({
      input: {
        includeIncomingPlayer: true,
        purchasePrice: 0,
        targetOverall: 25,
        acquisitionType: "buy",
        departingPlayerIds: ["p-loan-in", "p-loan-out", "p-free"],
        departureActionByPlayerId: {
          "p-loan-in": "sell",
          "p-loan-out": "release",
          "p-free": "release",
        },
        customSalePriceByPlayerId: {
          "p-loan-in": 99_000_000,
        },
      },
      balances: makeBalances({ availableBalance: 60_000_000 }),
      payroll: makePayroll({
        players: [loanedInPlayer, loanedOutPlayer, freeAcquiredPlayer],
        totalPlayersCount: 2,
        totalRoundSalary: 230_000,
        resolvedTotalMarketValue: null,
        marketValueBasis: "disabled",
      }),
      policy: makePolicy({
        ovrReferenceValueEnabled: false,
        balanceCap: 50_000_000,
      }),
      currentRoundNumber: 2,
    });

    assert.equal(freeAgentRes.targetPlayerRoundSalary, 20_000); // OVR 25 na faixa 1..74
    assert.equal(freeAgentRes.saleIncome, 0); // p-loan-in ignorado!
    assert.equal(freeAgentRes.releaseRefundIncome, 0); // p-loan-out ignorado e p-free tem resolvedMarketValue = null!
    assert.equal(freeAgentRes.releasedRoundSalary, 50_000); // apenas p-free saiu
    assert.equal(freeAgentRes.projectedSquadCount, 2); // 2 no elenco (excl. cedido) - 1 (p-free) + 1 (agente livre) = 2
    assert.equal(
      freeAgentRes.reasons.some((r) => r.includes("virada de temporada")),
      true,
    );

    // 2. loansEnabled = false bloqueia modalidade loan_in
    const blockedLoan = simulateTransferImpact({
      input: {
        includeIncomingPlayer: true,
        purchasePrice: 0,
        targetOverall: 88,
        acquisitionType: "loan_in",
        departingPlayerIds: [],
        departureActionByPlayerId: {},
        customSalePriceByPlayerId: {},
      },
      balances: makeBalances(),
      payroll: makePayroll(),
      policy: makePolicy({ loansEnabled: false }),
      currentRoundNumber: 2,
    });
    assert.equal(blockedLoan.verdict, "blocked");
    assert.equal(
      blockedLoan.reasons.some((r) => r.includes("Empréstimos estão desativados")),
      true,
    );

    // 3. Elenco com 32 atletas + 1 entrada => 33 bloqueado (SQD-ELE-01)
    const fullSquadPlayers = Array.from({ length: 32 }, (_, idx) =>
      makePlayerRow({ playerId: `p-${idx + 1}`, shirtNumber: idx + 1 }),
    );
    const squadOverflow = simulateTransferImpact({
      input: {
        includeIncomingPlayer: true,
        purchasePrice: 0,
        targetOverall: 75,
        acquisitionType: "buy",
        departingPlayerIds: [],
        departureActionByPlayerId: {},
        customSalePriceByPlayerId: {},
      },
      balances: makeBalances(),
      payroll: makePayroll({
        players: fullSquadPlayers,
        totalPlayersCount: 32,
      }),
      policy: makePolicy(),
      currentRoundNumber: 2,
    });
    assert.equal(squadOverflow.projectedSquadCount, 33);
    assert.equal(squadOverflow.verdict, "blocked");
    assert.equal(
      squadOverflow.reasons.some((r) => r.includes("32")),
      true,
    );

    // 4. FIN-CAP-01: venda/dispensa pura (includeIncomingPlayer = false) sob saldo negativo ou teto block_signings NUNCA é 'blocked'
    const pureSaleRecovery = simulateTransferImpact({
      input: {
        includeIncomingPlayer: false,
        purchasePrice: 0,
        targetOverall: 85,
        acquisitionType: "buy",
        departingPlayerIds: ["p-2"],
        departureActionByPlayerId: { "p-2": "sell" },
        customSalePriceByPlayerId: { "p-2": 500_000 },
      },
      balances: makeBalances({ availableBalance: -2_000_000 }),
      payroll: makePayroll({
        totalRoundSalary: 3_000_000,
        isOverSalaryCap: true,
      }),
      policy: makePolicy({
        negativeBalanceMode: "block",
        negativeBalanceLimit: 0,
        salaryCapEnabled: true,
        salaryCapAmount: 2_500_000,
        resolvedSalaryCapAmount: 2_500_000,
        salaryCapExceedAction: "block_signings",
      }),
      currentRoundNumber: 2,
    });
    assert.equal(pureSaleRecovery.verdict, "caution");
    assert.equal(pureSaleRecovery.projectedAvailableBalance, -1_500_000);
    assert.equal(pureSaleRecovery.projectedRoundSalary, 2_850_000);
    assert.equal(pureSaleRecovery.projectedSalaryCapUsagePercent, 114);
  });

  it("FIN-LED-03 (T03-05): arredonda taxa/reembolso/uso do teto em BigInt half_up, limita cobertura a 999 e protege NaN em purchasePrice/overall", () => {
    const halfUpPayroll = makePayroll();
    halfUpPayroll.players[1]!.marketValue = 105;
    halfUpPayroll.players[1]!.resolvedMarketValue = 105;
    const halfUpRes = simulateTransferImpact({
      input: {
        includeIncomingPlayer: true,
        purchasePrice: 110,
        targetOverall: 80,
        acquisitionType: "buy",
        departingPlayerIds: ["p-2"],
        departureActionByPlayerId: { "p-2": "release" },
        customSalePriceByPlayerId: {},
      },
      balances: makeBalances({ availableBalance: 900_000_000 }),
      payroll: halfUpPayroll,
      policy: makePolicy({
        salaryCapEnabled: true,
        salaryCapAmount: 300_000,
        resolvedSalaryCapAmount: 300_000,
        salaryCapExceedAction: "fine",
        marketPurchaseTaxEnabled: true,
        marketPurchaseTaxPercent: 5,
        marketPurchaseTaxPct: 5,
        playerReleaseRefundMode: "percentage",
        playerReleaseRefundPercent: 50,
        playerReleaseRefundPct: 50,
      }),
      currentRoundNumber: 2,
    });
    // 5% de 110 = 5.5 -> 6 (half_up); 50% de 105 = 52.5 -> 53 (half_up)
    assert.equal(halfUpRes.marketTaxAmount, 6);
    assert.equal(halfUpRes.releaseRefundIncome, 53);
    // projectedRoundSalary = 400k + 100k - 150k = 350k; 350k / 300k = 116.666...% -> 116.7% (half_up 1 casa)
    assert.equal(halfUpRes.projectedSalaryCapUsagePercent, 116.7);
    // 900M / 350k = 2571 -> limitado ao teto 999 espelhando backend
    assert.equal(halfUpRes.projectedPayrollCoverageRounds, 999);

    const nonFinitePayroll = makePayroll();
    nonFinitePayroll.players[1]!.marketValue = Number.NaN;
    nonFinitePayroll.players[1]!.resolvedMarketValue = Number.NaN;
    const safeRes = simulateTransferImpact({
      input: {
        includeIncomingPlayer: true,
        purchasePrice: Number.NaN,
        targetOverall: Number.NaN,
        acquisitionType: "buy",
        departingPlayerIds: ["p-2"],
        departureActionByPlayerId: { "p-2": "release" },
        customSalePriceByPlayerId: {},
      },
      balances: makeBalances(),
      payroll: nonFinitePayroll,
      policy: makePolicy({
        playerReleaseRefundMode: "percentage",
        playerReleaseRefundPercent: 50,
        playerReleaseRefundPct: 50,
      }),
      currentRoundNumber: 2,
    });
    assert.equal(safeRes.purchasePrice, 0);
    assert.equal(Number.isFinite(safeRes.projectedAvailableBalance), true);
    assert.equal(safeRes.releaseRefundIncome, 0);
    assert.equal(
      resolvePlayerRoundSalary(Number.NaN, DEFAULT_SALARY_TIERS).salaryPerRound,
      20_000,
    );
  });

  it("FIN-MOE-01 / FIN-ROL-01 / FIN-CAP-01 / A15-17: formata moeda compacta, diferencia escrow negativo de dívida contábil nos alertas e exporta CSV com BOM UTF-8", () => {
    assert.equal(formatFinanceCompact(999_500, "€"), "€ 1M");
    assert.equal(formatFinanceCompact(999_950_000, "€"), "€ 1B");
    assert.equal(formatSignedFinanceCurrency(1_500_000, "€"), "+€ 1.500.000");
    assert.equal(formatSignedFinanceCurrency(-250_000, "€"), "-€ 250.000");
    assert.equal(
      getLedgerCategoryMeta("balance_cap_adjustment").group,
      "adjustments_reversals",
    );
    assert.equal(getLedgerCategoryMeta("future_category").shortLabel, "Outro");

    // Caixa livre negativo por escrow com saldo contábil positivo NÃO aciona alerta de multa de saldo negativo
    const escrowAlerts = computeFinanceHealthAlerts({
      balances: makeBalances({
        accountingBalance: 5_000_000,
        escrowReserved: 6_000_000,
        availableBalance: -1_000_000,
      }),
      payroll: makePayroll(),
      policy: makePolicy(),
      currentRoundNumber: 2,
      isEconomyFrozen: false,
    });
    assert.equal(
      escrowAlerts.some((a) => a.id === "negative-available-escrow"),
      true,
    );
    assert.equal(
      escrowAlerts.some((a) => a.id === "negative-balance"),
      false,
    );

    const csv = exportLedgerToCsv({
      entries: [
        {
          id: "e-csv",
          federationId: "fed-1",
          clubId: "club-1",
          sequence: 1,
          direction: "debit",
          amount: 1_000_000,
          signedAmount: -1_000_000,
          escrowDelta: 0,
          runningBalance: 19_000_000,
          category: "fine",
          description: " =HYPERLINK(\"http://evil\")",
          causeRef: "\n=1+1",
          counterpartyLabel: "@cmd",
          actorName: "Owner",
          actorRole: "owner",
          idempotencyKey: "k-csv-1",
          reversedEntryId: null,
          roundNumber: 1,
          createdAtIso: "2026-12-14T10:00:00.000Z",
          metadata: {},
        },
      ],
      runningBalanceById: new Map(),
      currencySymbol: "€",
    });
    assert.equal(csv.startsWith("\uFEFF"), true);
    assert.equal(csv.includes(",-1000000,"), true);
    assert.equal(csv.includes("\"' =HYPERLINK(\"\"http://evil\"\")\""), true);
    assert.equal(csv.includes("\"'\n=1+1\""), true);
    assert.equal(csv.includes("'@cmd"), true);
  });
});
