import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cloneDefaultOvrSalaryTiers } from "../../../new/finances/_components/finances-types";
import {
  computeCashflowTimeline,
  computeCategoryBreakdown,
  computeFinanceHealthAlerts,
  computeSeasonProjection,
  exportLedgerToCsv,
  formatFinanceCompact,
  formatSignedFinanceCurrency,
  getLedgerCategoryMeta,
  simulateTransferImpact,
  type ClubPayrollSummary,
  type FederationFinancePolicy,
  type FinancialLedgerEntry,
  type LedgerBalanceSummary,
} from "./finance-engine";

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
    balanceCap: null,
    reserveBalanceOnBid: true,
    negativeBalanceMode: "block",
    negativeBalanceLimit: 0,
    negativeBalanceRoundFineEnabled: true,
    negativeBalanceRoundFineAmount: 1_000_000,
    salariesEnabled: true,
    salaryBillingCycle: "per_closed_round",
    loanSalaryPayer: "receiving_club",
    ovrSalaryTiers: cloneDefaultOvrSalaryTiers(),
    salaryCapEnabled: true,
    salaryCapAmount: 2_500_000,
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
    fixedRoundRevenueEnabled: true,
    fixedRoundRevenueAmount: 500_000,
    marketPurchaseTaxEnabled: true,
    marketPurchaseTaxPct: 5,
    playerReleaseRefundMode: "percentage",
    playerReleaseRefundPct: 50,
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
    totalOperationalCredits: 5_000_000,
    totalOperationalDebits: 85_000_000,
    netSeasonFlow: -80_000_000,
    entriesCount: 4,
    reversalsCount: 0,
    reversedEntryIds: new Set(),
    runningBalanceById: new Map(),
    integrityVerified: true,
    ledgerChecksum: "LGCY-1234ABCD",
    ...overrides,
  };
}

function makePayroll(
  overrides: Partial<ClubPayrollSummary> = {},
): ClubPayrollSummary {
  const players = [
    {
      playerId: "p-1",
      shirtNumber: 10,
      name: "Del Piero",
      position: "SS",
      positionCategory: "FWD" as const,
      overall: 92,
      age: 31,
      roundSalary: 250_000,
      seasonSalary: 3_500_000,
      remainingSeasonSalary: 3_000_000,
      payrollSharePercent: 62.5,
      marketValue: 25_000_000,
      contractOrigin: "draft" as const,
      isOnLoan: false,
      loanFromClubId: null,
      tierLabel: "OVR 90–99",
    },
    {
      playerId: "p-2",
      shirtNumber: 9,
      name: "Trezeguet",
      position: "CF",
      positionCategory: "FWD" as const,
      overall: 88,
      age: 29,
      roundSalary: 150_000,
      seasonSalary: 2_100_000,
      remainingSeasonSalary: 1_800_000,
      payrollSharePercent: 37.5,
      marketValue: 15_000_000,
      contractOrigin: "draft" as const,
      isOnLoan: false,
      loanFromClubId: null,
      tierLabel: "OVR 85–89",
    },
  ];
  return {
    players,
    totalPlayersCount: players.length,
    totalRoundSalary: 400_000,
    totalSeasonSalary: 5_600_000,
    remainingSeasonSalary: 4_800_000,
    salaryCapAmount: 2_500_000,
    salaryCapUsagePercent: 16,
    salaryCapHeadroom: 2_100_000,
    isOverSalaryCap: false,
    payrollCoverageRounds: 50,
    totalMarketValue: 40_000_000,
    sectorBreakdown: [],
    topEarners: players,
    ...overrides,
  };
}

describe("finance-engine (analytics, projection, simulator, CSV)", () => {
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
        runningBalance: 125_000_000, // veio de 120M acumulados da T1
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
        roundNumber: null, // deve herdar lastSeenRound = 2 e NÃO cair no bucket 0 ("Início")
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
  });

  it("simula impacto de transferência (taxa, reembolso de dispensa, empréstimo origin_club e bloqueio simultâneo de caixa e teto)", () => {
    const policy = makePolicy({
      salaryCapAmount: 500_000,
      salaryCapExceedAction: "block_signings",
      loanSalaryPayer: "origin_club",
    });

    const blocked = simulateTransferImpact({
      input: {
        purchasePrice: 25_000_000,
        targetOverall: 92, // +250k -> folha vai a 650k > 500k
        acquisitionType: "buy",
        departingPlayerIds: [],
        departureActionByPlayerId: {},
        customSalePriceByPlayerId: {},
      },
      balances: makeBalances({ availableBalance: 10_000_000 }),
      payroll: makePayroll(),
      policy,
      currentRoundNumber: 2,
    });
    assert.equal(blocked.verdict, "blocked");
    assert.equal(blocked.marketTaxAmount, 1_250_000);
    assert.equal(blocked.reasons.length >= 2, true);

    const freeLoan = simulateTransferImpact({
      input: {
        purchasePrice: 0,
        targetOverall: 92,
        acquisitionType: "loan_in",
        departingPlayerIds: ["p-2"],
        departureActionByPlayerId: { "p-2": "release" },
        customSalePriceByPlayerId: {},
      },
      balances: makeBalances(),
      payroll: makePayroll(),
      policy,
      currentRoundNumber: 2,
    });
    assert.equal(freeLoan.verdict, "viable");
    assert.equal(freeLoan.targetPlayerRoundSalary, 0);
    assert.equal(freeLoan.releaseRefundIncome, 7_500_000);
  });

  it("FIN-LED-03: arredonda taxa de mercado e reembolso de dispensa em BigInt half_up e protege valores não-finitos", () => {
    const halfUpPayroll = makePayroll();
    halfUpPayroll.players[1]!.marketValue = 105;
    const halfUpRes = simulateTransferImpact({
      input: {
        purchasePrice: 110,
        targetOverall: 80,
        acquisitionType: "buy",
        departingPlayerIds: ["p-2"],
        departureActionByPlayerId: { "p-2": "release" },
        customSalePriceByPlayerId: {},
      },
      balances: makeBalances(),
      payroll: halfUpPayroll,
      policy: makePolicy({
        marketPurchaseTaxEnabled: true,
        marketPurchaseTaxPct: 5,
        playerReleaseRefundMode: "percentage",
        playerReleaseRefundPct: 50,
      }),
      currentRoundNumber: 2,
    });
    // 5% de 110 = 5.5 -> 6 (half_up); 50% de 105 = 52.5 -> 53 (half_up)
    assert.equal(halfUpRes.marketTaxAmount, 6);
    assert.equal(halfUpRes.releaseRefundIncome, 53);

    // Valor não-finito em fixture não lança exceção durante renderização
    const nonFinitePayroll = makePayroll();
    nonFinitePayroll.players[1]!.marketValue = Number.NaN;
    const safeRes = simulateTransferImpact({
      input: {
        purchasePrice: 1000,
        targetOverall: 80,
        acquisitionType: "buy",
        departingPlayerIds: ["p-2"],
        departureActionByPlayerId: { "p-2": "release" },
        customSalePriceByPlayerId: {},
      },
      balances: makeBalances(),
      payroll: nonFinitePayroll,
      policy: makePolicy({
        playerReleaseRefundMode: "percentage",
        playerReleaseRefundPct: 50,
      }),
      currentRoundNumber: 2,
    });
    assert.equal(safeRes.releaseRefundIncome, 0);
  });

  it("FIN-MOE-01 / FIN-ROL-01: formata moeda compacta sem 1000K/1000M e reconhece balance_cap_adjustment", () => {
    assert.equal(formatFinanceCompact(999_500, "€"), "€ 1M");
    assert.equal(formatFinanceCompact(999_950_000, "€"), "€ 1B");
    assert.equal(formatSignedFinanceCurrency(1_500_000, "€"), "+€ 1.500.000");
    assert.equal(formatSignedFinanceCurrency(-250_000, "€"), "-€ 250.000");
    assert.equal(
      getLedgerCategoryMeta("balance_cap_adjustment").group,
      "adjustments_reversals",
    );
  });

  it("calcula projeção de temporada, alertas de integridade e exportação CSV com neutralização de fórmulas", () => {
    const policy = makePolicy();
    const balances = makeBalances({ integrityVerified: false });
    const payroll = makePayroll();

    const alerts = computeFinanceHealthAlerts({
      balances,
      payroll,
      policy,
      currentRoundNumber: 2,
      isEconomyFrozen: false,
    });
    assert.equal(
      alerts.some((a) => a.id === "integrity-mismatch" && a.severity === "error"),
      true,
    );

    const proj = computeSeasonProjection({
      balances: makeBalances(),
      payroll,
      policy,
      currentRoundNumber: 2,
      scenarioId: "title_contender",
      projectedFinalPosition: 1,
      projectedCupStage: "none",
    });
    assert.equal(proj.projectedPositionPrize, 15_000_000);
    assert.equal(proj.remainingRounds, 12);

    // Fallback seguro para categoria aditiva desconhecida
    assert.equal(getLedgerCategoryMeta("future_category").shortLabel, "Outro");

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
          description: "=SUM(A1:A2)",
          causeRef: "@cmd",
          counterpartyLabel: "Liga",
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
    assert.equal(csv.includes(",-1000000,"), true);
    assert.equal(csv.includes("'=SUM(A1:A2)"), true);
    assert.equal(csv.includes("'@cmd"), true);
  });
});
