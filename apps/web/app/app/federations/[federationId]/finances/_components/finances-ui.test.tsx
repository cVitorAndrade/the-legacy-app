import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { createContext, useContext, type ReactNode } from "react";
import { installTestDom } from "../../../../../../scripts/test-dom";
import type {
  ClubPayrollSummary,
  FederationFinancePolicy,
  FinancialLedgerEntry,
  LeagueClubFinanceRow,
  LedgerBalanceSummary,
} from "../../../../../../types/finances";
import type { FinanceDivisionApi } from "../../../../../../lib/finances.api";

mock.module("next/link", {
  defaultExport: function MockLink({
    href,
    children,
    className,
    "aria-label": ariaLabel,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
    "aria-label"?: string;
  }) {
    return (
      <a href={href} className={className} aria-label={ariaLabel}>
        {children}
      </a>
    );
  },
});

interface MockSelectCtx {
  value: string;
  onValueChange: (val: string) => void;
  disabled?: boolean;
}
const SelectContext = createContext<MockSelectCtx | null>(null);

mock.module("@repo/ui/components/ui/select", {
  namedExports: {
    Select: ({
      value,
      onValueChange,
      disabled,
      children,
    }: {
      value?: string;
      onValueChange?: (val: string) => void;
      disabled?: boolean;
      children: ReactNode;
    }) => (
      <SelectContext.Provider
        value={{
          value: value ?? "",
          onValueChange: onValueChange ?? (() => {}),
          disabled,
        }}
      >
        <div>{children}</div>
      </SelectContext.Provider>
    ),
    SelectTrigger: ({
      id,
      "aria-label": ariaLabel,
      children,
    }: {
      id?: string;
      "aria-label"?: string;
      children: ReactNode;
    }) => (
      <div id={id} aria-label={ariaLabel}>
        {children}
      </div>
    ),
    SelectValue: ({ placeholder }: { placeholder?: string }) => {
      const ctx = useContext(SelectContext);
      return <span>{ctx?.value || placeholder}</span>;
    },
    SelectContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SelectItem: ({
      value,
      children,
    }: {
      value: string;
      children: ReactNode;
    }) => {
      const ctx = useContext(SelectContext);
      return (
        <button
          type="button"
          data-select-item={value}
          disabled={ctx?.disabled}
          onClick={() => ctx?.onValueChange(value)}
        >
          {children}
        </button>
      );
    },
  },
});

mock.module("@repo/ui/components/ui/dialog", {
  namedExports: {
    Dialog: ({ open, children }: { open?: boolean; children: ReactNode }) =>
      open ? <div role="dialog">{children}</div> : null,
    DialogContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    DialogHeader: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
    DialogDescription: ({ children }: { children: ReactNode }) => (
      <p>{children}</p>
    ),
    DialogFooter: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
  },
});

mock.module("@repo/ui/components/ui/sheet", {
  namedExports: {
    Sheet: ({ open, children }: { open?: boolean; children: ReactNode }) =>
      open ? <div role="dialog">{children}</div> : null,
    SheetContent: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SheetHeader: ({ children }: { children: ReactNode }) => (
      <div>{children}</div>
    ),
    SheetTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
    SheetDescription: ({ children }: { children: ReactNode }) => (
      <p>{children}</p>
    ),
  },
});

mock.module("@repo/ui/components/ui/checkbox", {
  namedExports: {
    Checkbox: ({
      checked,
      disabled,
      onCheckedChange,
      "aria-label": ariaLabel,
    }: {
      checked?: boolean;
      disabled?: boolean;
      onCheckedChange?: (checked: boolean) => void;
      "aria-label"?: string;
    }) => (
      <input
        type="checkbox"
        checked={Boolean(checked)}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onCheckedChange?.(e.target.checked)}
      />
    ),
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;

let FinancesOverviewView: typeof import("./finances-overview-view").FinancesOverviewView;
let FinancesLedgerView: typeof import("./finances-ledger-view").FinancesLedgerView;
let FinancesPayrollView: typeof import("./finances-payroll-view").FinancesPayrollView;
let FinancesLeagueView: typeof import("./finances-league-view").FinancesLeagueView;
let FinancesSimulatorView: typeof import("./finances-simulator-view").FinancesSimulatorView;
let FinanceEntrySheet: typeof import("./finance-entry-sheet").FinanceEntrySheet;
let FinanceAdjustmentDialog: typeof import("./finance-treasury-dialogs").FinanceAdjustmentDialog;
let FinancePayrollBillingDialog: typeof import("./finance-treasury-dialogs").FinancePayrollBillingDialog;
let simulateTransferImpact: typeof import("./finance-engine").simulateTransferImpact;
let computeSeasonProjection: typeof import("./finance-engine").computeSeasonProjection;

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
    seasonInjection: 15_000_000,
    balanceCap: 250_000_000,
    divisionMovementAdjustmentEnabled: true,
    promotionBonus: 10_000_000,
    relegationPenalty: 5_000_000,
    reserveBalanceOnBid: true,
    negativeBalanceMode: "allow_up_to_limit",
    negativeBalanceLimit: 10_000_000,
    negativeBalanceRoundFineEnabled: true,
    negativeBalanceRoundFineAmount: 1_000_000,
    salariesEnabled: true,
    salaryBillingCycle: "per_closed_round",
    loanSalaryPayer: "origin_club",
    ovrSalaryTiers: [
      { id: "t1", minOverall: 1, maxOverall: 79, salaryPerRound: 50_000 },
      { id: "t2", minOverall: 80, maxOverall: 89, salaryPerRound: 150_000 },
      { id: "t3", minOverall: 90, maxOverall: 99, salaryPerRound: 250_000 },
    ],
    salaryCapEnabled: true,
    salaryCapAmount: 2_500_000,
    resolvedSalaryCapAmount: 2_500_000,
    salaryCapExceedAction: "points_deduction",
    salaryCapFineAmount: 750_000,
    salaryCapPointsDeduction: 4,
    winBonusEnabled: true,
    winBonusAmount: 500_000,
    drawBonusEnabled: true,
    drawBonusAmount: 200_000,
    goalScoredBonusEnabled: false,
    goalScoredBonusAmount: 0,
    cleanSheetBonusEnabled: false,
    cleanSheetBonusAmount: 0,
    lossPenaltyEnabled: true,
    lossPenaltyAmount: 300_000,
    matchBonusAppliesTo: { leagues: true, cups: false },
    matchBonusOverridesByCompetition: {},
    woFineEnabled: true,
    woFineAmount: 2_000_000,
    woFineLedgerCategory: "fine",
    loansEnabled: false,
    fixedRoundRevenueEnabled: true,
    fixedRoundRevenueAmount: 600_000,
    marketPurchaseTaxEnabled: true,
    marketPurchaseTaxPercent: 5,
    marketPurchaseTaxPct: 5,
    playerReleaseRefundMode: "percentage",
    playerReleaseRefundPercent: 50,
    playerReleaseRefundPct: 50,
    ovrReferenceValueEnabled: false,
    ovrReferenceValueTiers: [],
    positionPrizesEnabled: true,
    divisionPositionPrizes: [
      { id: "p1", positionFrom: 1, positionTo: 1, amount: 15_000_000 },
    ],
    cupPrizesEnabled: true,
    cupPrizes: [
      {
        cupId: "cup-1",
        cupName: "Copa Nacional",
        acronym: "CN",
        hasSemifinals: true,
        config: {
          enabled: true,
          championAmount: 10_000_000,
          runnerUpAmount: 4_000_000,
          semifinalistAmount: 2_000_000,
        },
      },
      {
        cupId: "cup-2",
        cupName: "Supercopa",
        acronym: "SC",
        hasSemifinals: false,
        config: {
          enabled: true,
          championAmount: 3_000_000,
          runnerUpAmount: 1_000_000,
          semifinalistAmount: null,
        },
      },
    ],
    topScorerPrizeEnabled: true,
    topScorerPrizeAmount: 3_000_000,
    bestGoalkeeperPrizeEnabled: true,
    bestGoalkeeperPrizeAmount: 2_500_000,
    fairPlayPrizeEnabled: true,
    fairPlayPrizeAmount: 2_000_000,
    topAssisterPrizeEnabled: true,
    topAssisterPrizeAmount: 2_200_000,
    mostMotmsPrizeEnabled: true,
    mostMotmsPrizeAmount: 1_800_000,
    highestAvgRatingPrizeEnabled: true,
    highestAvgRatingPrizeAmount: 2_800_000,
    individualPrizeOverridesByCompetition: {},
    prizePayoutTiming: "on_competition_end",
    balanceVisibility: "club_and_admins",
    manualAdminAdjustmentEnabled: true,
    unassignedClubBehavior: "frozen_economy",
    totalSeasonRounds: 30,
    ...overrides,
  };
}

function makeBalances(
  overrides: Partial<LedgerBalanceSummary> = {},
): LedgerBalanceSummary {
  return {
    availableBalance: 25_000_000,
    escrowReserved: 5_000_000,
    accountingBalance: 30_000_000,
    maxBidPower: 35_000_000,
    openingBalance: 100_000_000,
    carryOverBalance: 0,
    totalOperationalCredits: 10_000_000,
    totalOperationalDebits: 80_000_000,
    netSeasonFlow: -70_000_000,
    entriesCount: 12,
    reversalsCount: 1,
    reversedEntryIds: new Set(),
    runningBalanceById: new Map(),
    integrityVerified: true,
    ledgerChecksum: "LGCY-1234567890ABCDEF",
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
      roundSalary: 150_000,
      seasonSalary: 4_500_000,
      remainingSeasonSalary: 3_000_000,
      payrollSharePercent: 60,
      marketValue: 0,
      resolvedMarketValue: null,
      contractOrigin: "draft" as const,
      isOnLoan: false,
      isLoanedOut: false,
      loanFromClubId: null,
      tierLabel: "OVR 80–89",
      contractTierLabel: "OVR 80–89",
      projectedNextSeasonSalary: 250_000,
      projectedTierLabel: "OVR 90–99",
      hasRenewalSalaryChange: true,
    },
    {
      playerId: "p-2",
      shirtNumber: 9,
      name: "Adriano",
      position: "CF",
      positionCategory: "FWD" as const,
      overall: 88,
      age: 26,
      roundSalary: 100_000,
      seasonSalary: 3_000_000,
      remainingSeasonSalary: 2_000_000,
      payrollSharePercent: 40,
      marketValue: 0,
      resolvedMarketValue: null,
      contractOrigin: "loan" as const,
      isOnLoan: false,
      isLoanedOut: true,
      loanFromClubId: "club-1",
      tierLabel: "OVR 80–89",
      contractTierLabel: "OVR 80–89",
      projectedNextSeasonSalary: 100_000,
      projectedTierLabel: "OVR 80–89",
      hasRenewalSalaryChange: false,
    },
    {
      playerId: "p-3",
      shirtNumber: 7,
      name: "Emprestado Recebido",
      position: "WF",
      positionCategory: "FWD" as const,
      overall: 85,
      age: 24,
      roundSalary: 0,
      seasonSalary: 0,
      remainingSeasonSalary: 0,
      payrollSharePercent: 0,
      marketValue: 0,
      resolvedMarketValue: null,
      contractOrigin: "loan" as const,
      isOnLoan: true,
      isLoanedOut: false,
      loanFromClubId: "club-2",
      tierLabel: "OVR 80–89",
      contractTierLabel: "OVR 80–89",
      projectedNextSeasonSalary: 150_000,
      projectedTierLabel: "OVR 80–89",
      hasRenewalSalaryChange: false,
    },
  ];
  return {
    players,
    totalPlayersCount: 2,
    totalRoundSalary: 250_000,
    totalSeasonSalary: 7_500_000,
    remainingSeasonSalary: 5_000_000,
    salaryCapAmount: 2_500_000,
    resolvedSalaryCapAmount: 2_500_000,
    salaryCapUsagePercent: 10,
    salaryCapHeadroom: 2_250_000,
    resolvedSalaryCapHeadroom: 2_250_000,
    isOverSalaryCap: false,
    payrollCoverageRounds: 100,
    totalMarketValue: 0,
    resolvedTotalMarketValue: null,
    marketValueBasis: "disabled",
    sectorBreakdown: [],
    topEarners: players.slice(0, 2),
    ...overrides,
  };
}

function makeLedgerEntry(
  overrides: Partial<FinancialLedgerEntry> = {},
): FinancialLedgerEntry {
  return {
    id: "entry-1",
    federationId: "fed-1",
    clubId: "club-1",
    seasonId: "season-1",
    sequence: 5,
    direction: "debit",
    amount: 2_000_000,
    signedAmount: -2_000_000,
    escrowDelta: 0,
    runningBalance: 25_000_000,
    category: "fine",
    description: "Multa por atraso",
    causeRef: "fine:1",
    counterpartyLabel: "Federação",
    actorName: "Admin",
    actorRole: "owner",
    idempotencyKey: "k-entry-5",
    reversedEntryId: null,
    isReversed: false,
    roundNumber: 2,
    createdAtIso: "2026-12-31T23:30:00.000Z",
    metadata: {},
    ...overrides,
  };
}

describe("Finances UI Components (Bloco 5C)", () => {
  before(async () => {
    installedDom = installTestDom("https://thelegacy.local/app/federations/fed-1/finances");
    const rtl = await import("@testing-library/react");
    cleanup = rtl.cleanup;
    render = rtl.render;
    fireEvent = rtl.fireEvent;
    screen = rtl.screen;
    waitFor = rtl.waitFor;

    FinancesOverviewView = (await import("./finances-overview-view"))
      .FinancesOverviewView;
    FinancesLedgerView = (await import("./finances-ledger-view"))
      .FinancesLedgerView;
    FinancesPayrollView = (await import("./finances-payroll-view"))
      .FinancesPayrollView;
    FinancesLeagueView = (await import("./finances-league-view"))
      .FinancesLeagueView;
    FinancesSimulatorView = (await import("./finances-simulator-view"))
      .FinancesSimulatorView;
    FinanceEntrySheet = (await import("./finance-entry-sheet"))
      .FinanceEntrySheet;
    const dialogs = await import("./finance-treasury-dialogs");
    FinanceAdjustmentDialog = dialogs.FinanceAdjustmentDialog;
    FinancePayrollBillingDialog = dialogs.FinancePayrollBillingDialog;
    const engine = await import("./finance-engine");
    simulateTransferImpact = engine.simulateTransferImpact;
    computeSeasonProjection = engine.computeSeasonProjection;
  });

  afterEach(() => {
    cleanup();
  });

  after(async () => {
    await installedDom?.teardown();
  });

  it("A15-15 / A15-13 / A15-05: Overview exibe Escrow + Lance máx. simultaneamente no KPI 1, KPI 4 híbrido (OVR desligada) e gráfico proporcional em escala baixa", () => {
    const policy = makePolicy();
    const balances = makeBalances({
      availableBalance: 25_000_000,
      escrowReserved: 5_000_000,
      accountingBalance: 30_000_000,
      maxBidPower: 35_000_000,
    });

    render(
      <FinancesOverviewView
        financeState={{
          federationId: "fed-1",
          clubId: "club-1",
          clubName: "Juventus",
          currencySymbol: "€",
          currentRoundNumber: 2,
          entries: [makeLedgerEntry()],
          auditLog: [],
          version: 1,
        }}
        policy={policy}
        balances={balances}
        payroll={makePayroll({ marketValueBasis: "disabled" })}
        cashflowTimeline={[
          {
            roundNumber: 0,
            label: "Início",
            accountingBalance: 5_000,
            availableBalance: 5_000,
            runningEscrow: 0,
            credits: 0,
            debits: 0,
            netDelta: 0,
            isOffRound: false,
          },
          {
            roundNumber: 1,
            label: "R01",
            accountingBalance: 8_000,
            availableBalance: 6_500,
            runningEscrow: 1_500,
            credits: 3_000,
            debits: 0,
            netDelta: 3_000,
            isOffRound: false,
          },
        ]}
        categoryBreakdown={[]}
        healthAlerts={[]}
        seasonProjection={null}
        federationTimezone="Asia/Tokyo"
        onSelectTab={() => {}}
        onInspectEntry={() => {}}
      />,
    );

    // KPI 1 exibe Escrow e Lance máx. ao mesmo tempo
    assert.ok(screen.getByText(/Escrow:\s*€ 5M/i));
    assert.ok(screen.getByText(/Lance máx\.:/i));
    // KPI 4 exibe aviso de tabela OVR desativada
    assert.ok(screen.getByText(/Tabela OVR desativada/i));
    // Gráfico em baixa escala renderiza SVG com pontos acessíveis e Escrow na telemetria
    assert.ok(
      screen.getByRole("button", { name: /R01: saldo contábil € 8\.000/i }),
    );
    assert.ok(screen.getByText(/Escrow:\s*€ 1,5K/i));
    // Data no fuso Asia/Tokyo com ano (01/01/27 08:30)
    assert.ok(screen.getByText(/01\/01\/27 08:30/));
  });

  it("FIN-SAL-01 / FIN-VAL-01 / FIN-CAP-01 / A15-04 / A15-05 / A15-11 / T03-02: Folha exibe Teto da Federação, contrato vigente + projeção, badge Cedido, Valor Mercado Livre e link ?club=", () => {
    render(
      <FinancesPayrollView
        federationId="fed-1"
        clubId="club-99"
        policy={makePolicy()}
        payroll={makePayroll()}
        currentRoundNumber={2}
      />,
    );

    assert.ok(screen.getByText(/Teto Salarial da Federação/i));
    assert.ok(screen.getByText(/Tabela OVR desativada/i));
    assert.ok(screen.getByText(/Próx\. temp\.: OVR 90–99/i));
    assert.ok(screen.getByText(/Cedido • Salário pago pela origem/i));
    assert.equal(screen.getAllByText("Livre").length >= 1, true);

    const manageLink = screen.getByRole("link", {
      name: /Gerir Del Piero no elenco/i,
    });
    assert.equal(
      manageLink.getAttribute("href"),
      "/app/federations/fed-1/squad?tab=roster&club=club-99",
    );
  });

  it("FIN-AUT-01 / T03-08 / A15-11 / A15-15: Liga corrige copy de privacidade, exibe Escrow na tabela, exibe regulamento completo e mostra card verde após repaired=true", () => {
    const divisions: FinanceDivisionApi[] = [
      {
        id: "div-a",
        name: "Série A",
        acronym: "SRA",
        divisionLevel: 1,
        color: "#9cff93",
        clubsCount: 16,
        totalSeasonRounds: 30,
        lastBilledRoundNumber: 2,
      },
    ];
    const rows: LeagueClubFinanceRow[] = [
      {
        clubId: "club-1",
        clubName: "Juventus",
        abbreviation: "JUV",
        logoUrl: "",
        divisionId: "div-a",
        divisionName: "Série A",
        divisionLevel: 1,
        managerName: "Alex",
        isCurrentUserClub: true,
        isEconomyFrozen: false,
        isMasked: false,
        isRosterMasked: false,
        canInspect: true,
        accountingBalance: 30_000_000,
        availableBalance: 25_000_000,
        escrowReserved: 5_000_000,
        estimatedRoundPayroll: 250_000,
        transferMargin: 35_000_000,
        salaryCapUsagePercent: 10,
        averageOvr: 85.4,
        squadCount: 18,
        standingPosition: null,
      },
    ];

    render(
      <FinancesLeagueView
        divisions={divisions}
        leagueRows={rows}
        policy={makePolicy()}
        financeState={{
          federationId: "fed-1",
          clubId: "club-1",
          clubName: "Juventus",
          currencySymbol: "€",
          currentRoundNumber: 2,
          entries: [],
          auditLog: [],
          version: 1,
        }}
        recentAuditLogs={[]}
        federationTimezone="America/Sao_Paulo"
        selectedClubId="club-1"
        isDraftLocked={false}
        canWriteTreasury={true}
        isEconomyFrozen={false}
        isMutating={false}
        lastReconciliation={{
          repaired: true,
          diff: {
            isConsistent: false,
            expectedAvailableBalance: 25_000_000,
            expectedEscrowReserved: 5_000_000,
            expectedAccountingBalance: 30_000_000,
            expectedLastSequence: 12,
            actualAvailableBalance: 24_000_000,
            actualEscrowReserved: 5_000_000,
            actualAccountingBalance: 29_000_000,
            actualLastSequence: 11,
            availableBalanceDiff: 1_000_000,
            escrowReservedDiff: 0,
            accountingBalanceDiff: 1_000_000,
            sequenceDiff: 1,
          },
          account: {
            id: "acc-1",
            federationId: "fed-1",
            clubId: "club-1",
            accountingBalance: 30_000_000,
            availableBalance: 25_000_000,
            escrowReserved: 5_000_000,
            maxBidPower: 35_000_000,
            lastSequence: 12,
            currentRoundNumber: 2,
            version: 3,
            updatedAtIso: "2026-12-20T12:00:00.000Z",
          },
        }}
        onInspectClub={() => {}}
        onOpenAdjustmentDialog={() => {}}
        onOpenPayrollDialog={() => {}}
        onReconcileAccount={async () => {}}
      />,
    );

    // FIN-AUT-01 copy: sem afirmar que comissários veem rivais
    assert.ok(
      screen.getByText(/apenas a administração \(owner\/admin\) visualiza/i),
    );
    // Escrow visível na tabela da Liga
    assert.ok(screen.getByText(/Escrow € 5M • Livre € 25M/i));
    // T03-08: regras anteriormente omitidas no Regulamento Econômico Ativo
    assert.ok(screen.getByText(/Teto de Acúmulo \(Virada\)/i));
    assert.ok(screen.getByText(/Clube de origem paga/i));
    assert.ok(screen.getByText(/Dedução de 4 ponto\(s\)/i));
    assert.ok(screen.getByText(/Multa por W\.O\./i));
    assert.ok(screen.getByText(/Injeção de Nova Temporada/i));
    // A15-11: após repaired=true, exibe card verde e esconde botão Reparar Projeção
    assert.ok(
      screen.getByText(/Projeção Reparada e Sincronizada com o Ledger/i),
    );
    assert.equal(
      screen.queryByRole("button", { name: /Reparar Projeção/i }),
      null,
    );
  });

  it("FIN-LED-02 (A15-02): FinanceEntrySheet permite estorno em categoria unilateral e bloqueia salary_payroll / escrow_hold / temporada encerrada", async () => {
    const policy = makePolicy();
    const balances = makeBalances();

    // 1. Categoria acoplada (salary_payroll): não renderiza formulário de estorno e orienta uso de Ajuste Administrativo
    const { rerender } = render(
      <FinanceEntrySheet
        entry={makeLedgerEntry({
          id: "e-pay",
          category: "salary_payroll",
          description: "Folha R01",
        })}
        policy={policy}
        balances={balances}
        federationTimezone="America/Sao_Paulo"
        canWriteTreasury={true}
        canReverse={true}
        isEconomyFrozen={false}
        isSeasonFinished={false}
        isSubmitting={false}
        onClose={() => {}}
        onReverseEntry={async () => ({ ok: true, message: "ok" })}
      />,
    );

    assert.equal(
      screen.queryByRole("button", { name: /Revisar Estorno/i }),
      null,
    );
    assert.ok(screen.getByText(/Ajuste Administrativo auditado/i));

    // 2. Categoria unilateral (fine) em temporada ativa e clube ativo: libera fluxo de estorno em 2 etapas + mapeia erros por code
    let reverseAttempt = 0;
    rerender(
      <FinanceEntrySheet
        entry={makeLedgerEntry({ id: "e-fine", category: "fine" })}
        policy={policy}
        balances={balances}
        federationTimezone="America/Sao_Paulo"
        canWriteTreasury={true}
        canReverse={true}
        isEconomyFrozen={false}
        isSeasonFinished={false}
        isSubmitting={false}
        onClose={() => {}}
        onReverseEntry={async () => {
          reverseAttempt += 1;
          if (reverseAttempt === 1) {
            return {
              ok: false,
              code: "INVALID_REASON",
              message: "Informe uma justificativa válida.",
            };
          }
          return {
            ok: false,
            code: "ALREADY_REVERSED",
            message: "Este lançamento já possui um estorno registrado.",
          };
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText(/Justificativa Obrigatória/i), {
      target: { value: "Correção aprovada em ata" },
    });
    // Etapa 1: revisar
    fireEvent.click(screen.getByRole("button", { name: /Revisar Estorno/i }));
    await waitFor(() => {
      assert.ok(
        screen.getByRole("button", { name: /Confirmar Estorno Irreversível/i }),
      );
    });
    // Etapa 2: confirmar -> INVALID_REASON mapeia erro no campo e volta etapa
    fireEvent.click(
      screen.getByRole("button", { name: /Confirmar Estorno Irreversível/i }),
    );
    await waitFor(() => {
      assert.ok(screen.getByText(/Informe uma justificativa válida/i));
    });

    // Repete 2 etapas -> ALREADY_REVERSED exibe serverError inline
    fireEvent.click(screen.getByRole("button", { name: /Revisar Estorno/i }));
    await waitFor(() => {
      assert.ok(
        screen.getByRole("button", { name: /Confirmar Estorno Irreversível/i }),
      );
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Confirmar Estorno Irreversível/i }),
    );
    await waitFor(() => {
      assert.ok(screen.getByText(/já possui um estorno registrado/i));
    });

    // 3. Mesmo sendo categoria unilateral, bloqueia quando temporada está encerrada
    rerender(
      <FinanceEntrySheet
        entry={makeLedgerEntry({ id: "e-fine", category: "fine" })}
        policy={policy}
        balances={balances}
        federationTimezone="America/Sao_Paulo"
        canWriteTreasury={true}
        canReverse={false}
        isEconomyFrozen={false}
        isSeasonFinished={true}
        isSubmitting={false}
        onClose={() => {}}
        onReverseEntry={async () => ({ ok: true, message: "ok" })}
      />,
    );
    assert.equal(
      screen.queryByRole("button", { name: /Revisar Estorno/i }),
      null,
    );
    assert.ok(screen.getByText(/temporadas encerradas/i));
  });

  it("FIN-LED-03 / FIN-CAP-01 (A15-06): FinanceAdjustmentDialog trava direções coerentes por categoria e envia débito compulsório", async () => {
    const submitted: Array<Record<string, unknown>> = [];

    render(
      <FinanceAdjustmentDialog
        open={true}
        onOpenChange={() => {}}
        clubId="club-1"
        clubName="Juventus"
        policy={makePolicy()}
        isSubmitting={false}
        onSubmitAdjustment={async (payload) => {
          submitted.push(payload);
          return { ok: true, message: "ok" };
        }}
      />,
    );

    // Seleciona 'fine' -> deve forçar direção para 'debit' e desabilitar '+ Crédito'
    fireEvent.click(screen.getByRole("button", { name: /Multa Disciplinar/i }));
    const creditBtn = screen.getByRole("button", { name: "+ Crédito" });
    const debitBtn = screen.getByRole("button", { name: "- Débito" });
    assert.equal((creditBtn as HTMLButtonElement).disabled, true);
    assert.equal(debitBtn.getAttribute("aria-pressed"), "true");
    assert.ok(screen.getByText(/compulsórios/i));

    // Preenche justificativa e envia
    fireEvent.change(
      screen.getByLabelText(/Justificativa \/ Descrição/i),
      { target: { value: "Multa por atraso de rodada" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /Gravar no Ledger/i }));

    await waitFor(() => {
      assert.equal(submitted.length, 1);
    });
    assert.equal(submitted[0]?.category, "fine");
    assert.equal(submitted[0]?.direction, "debit");
    assert.equal(typeof submitted[0]?.idempotencyKey, "string");

    // Erro NEGATIVE_LIMIT_EXCEEDED mapeia diretamente no campo amount
    cleanup();
    render(
      <FinanceAdjustmentDialog
        open={true}
        onOpenChange={() => {}}
        clubId="club-1"
        clubName="Juventus"
        policy={makePolicy()}
        isSubmitting={false}
        onSubmitAdjustment={async () => ({
          ok: false,
          code: "NEGATIVE_LIMIT_EXCEEDED",
          message: "Piso de saldo negativo ultrapassado.",
        })}
      />,
    );
    fireEvent.change(screen.getByLabelText(/Justificativa \/ Descrição/i), {
      target: { value: "Débito de teste" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Gravar no Ledger/i }));
    await waitFor(() => {
      assert.ok(screen.getByText(/Piso de saldo negativo ultrapassado/i));
    });
  });

  it("FIN-SAL-01 / FIN-CAP-01 (A15-04): FinancePayrollBillingDialog oferece escopo por divisão e avalia multa negativa somente em accountingBalance < 0", async () => {
    const billed: Array<Record<string, unknown>> = [];
    const divisions: FinanceDivisionApi[] = [
      {
        id: "div-a",
        name: "Série A",
        acronym: "SRA",
        divisionLevel: 1,
        color: "#9cff93",
        clubsCount: 16,
        totalSeasonRounds: 30,
        lastBilledRoundNumber: 2,
      },
      {
        id: "div-b",
        name: "Série B",
        acronym: "SRB",
        divisionLevel: 2,
        color: "#00e3fd",
        clubsCount: 8,
        totalSeasonRounds: 14,
        lastBilledRoundNumber: 2,
      },
    ];

    render(
      <FinancePayrollBillingDialog
        open={true}
        onOpenChange={() => {}}
        clubName="Juventus"
        divisions={divisions}
        activeDivisionId="div-a"
        isCurrentClubFrozen={false}
        activeUnfrozenClubsCount={24}
        currentRoundNumber={2}
        accountingBalance={15_000_000}
        availableBalance={-1_000_000} // negativo apenas por escrow!
        payroll={makePayroll({ totalRoundSalary: 250_000 })}
        policy={makePolicy({
          fixedRoundRevenueEnabled: false,
          negativeBalanceRoundFineEnabled: true,
          negativeBalanceRoundFineAmount: 1_000_000,
        })}
        isSubmitting={false}
        onConfirmBillPayroll={async (payload) => {
          billed.push(payload);
          return { ok: true, message: "ok" };
        }}
      />,
    );

    // Muda para escopo "Clube" para checar a prévia: como accountingBalance (+15M - 250k) > 0, NÃO deve prever multa negativa e conta apenas os 2 atletas com salário > 0
    fireEvent.click(screen.getByRole("button", { name: "Clube" }));
    assert.equal(
      screen.queryByText(/Multa automática por saldo contábil negativo/i),
      null,
    );
    assert.ok(screen.getByText(/Folha salarial da Rodada 3 \(2 atletas\)/i));

    // Volta para escopo "Divisão" e confirma cobrança na Rodada 3 da Série A
    fireEvent.click(screen.getByRole("button", { name: "Divisão" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Confirmar Cobrança/i }),
    );

    await waitFor(() => {
      assert.equal(billed.length, 1);
    });
    assert.equal(billed[0]?.scope, "division");
    assert.equal(billed[0]?.divisionCompetitionId, "div-a");
    assert.equal(billed[0]?.roundNumber, 3);

    // Erro PAYROLL_ALREADY_BILLED mapeia no campo roundNumber
    cleanup();
    render(
      <FinancePayrollBillingDialog
        open={true}
        onOpenChange={() => {}}
        clubName="Juventus"
        divisions={divisions}
        activeDivisionId="div-a"
        isCurrentClubFrozen={false}
        activeUnfrozenClubsCount={24}
        currentRoundNumber={2}
        accountingBalance={15_000_000}
        availableBalance={15_000_000}
        payroll={makePayroll()}
        policy={makePolicy()}
        isSubmitting={false}
        onConfirmBillPayroll={async () => ({
          ok: false,
          code: "PAYROLL_ALREADY_BILLED",
          message: "A folha salarial desta rodada já foi cobrada anteriormente.",
        })}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Confirmar Cobrança/i }),
    );
    await waitFor(() => {
      assert.ok(
        screen.getByText(
          /A folha salarial desta rodada já foi cobrada anteriormente/i,
        ),
      );
    });
  });

  it("A15-05 / A15-10 / T04-02: Simulator renderiza OVR 1..99, bloqueia empréstimos quando loansEnabled=false, desabilita isOnLoan/isLoanedOut e exibe todas as copas + 6 prêmios individuais + lossPenalty", () => {
    const policy = makePolicy({ loansEnabled: false });
    const balances = makeBalances();
    const payroll = makePayroll();
    const seasonProjection = computeSeasonProjection({
      balances,
      payroll,
      policy,
      currentRoundNumber: 2,
      scenarioId: "current_pace",
      projectedFinalPosition: 1,
      activeDivisionId: "div-a",
      projectedCupStagesByCupId: {},
    });
    const transferSimulation = simulateTransferImpact({
      input: {
        includeIncomingPlayer: true,
        purchasePrice: 0,
        targetOverall: 45,
        acquisitionType: "buy",
        departingPlayerIds: [],
        departureActionByPlayerId: {},
        customSalePriceByPlayerId: {},
      },
      balances,
      payroll,
      policy,
      currentRoundNumber: 2,
    });

    render(
      <FinancesSimulatorView
        policy={policy}
        balances={balances}
        payroll={payroll}
        activeDivisionId="div-a"
        divisionClubsCount={16}
        projectionScenario="current_pace"
        onProjectionScenarioChange={() => {}}
        projectedFinalPosition={1}
        onProjectedFinalPositionChange={() => {}}
        projectedCupStagesByCupId={{}}
        onProjectedCupStageForCupChange={() => {}}
        seasonProjection={seasonProjection}
        simIncludeIncomingPlayer={true}
        onSimIncludeIncomingPlayerChange={() => {}}
        simPurchasePrice={0}
        onSimPurchasePriceChange={() => {}}
        simTargetOverall={45}
        onSimTargetOverallChange={() => {}}
        simAcquisitionType="buy"
        onSimAcquisitionTypeChange={() => {}}
        simDepartingIds={[]}
        simDepartureActionById={{}}
        simCustomSalePriceById={{}}
        onToggleSimDepartingPlayer={() => {}}
        onSetSimDepartureAction={() => {}}
        onSetSimCustomSalePrice={() => {}}
        onResetSimulator={() => {}}
        transferSimulation={transferSimulation}
      />,
    );

    const ovrSlider = screen.getByLabelText(/Overall \(OVR\) do Alvo PES 6/i);
    assert.equal(ovrSlider.getAttribute("min"), "1");
    assert.equal(ovrSlider.getAttribute("max"), "99");

    // Empréstimos desabilitados
    assert.ok(screen.getByText(/Empréstimos desativados na federação/i));

    // Atletas isOnLoan e isLoanedOut têm checkboxes desabilitados
    const loanedInCheckbox = screen.getByRole("checkbox", {
      name: /Simular saída de Emprestado Recebido/i,
    }) as HTMLInputElement;
    const loanedOutCheckbox = screen.getByRole("checkbox", {
      name: /Simular saída de Adriano/i,
    }) as HTMLInputElement;
    assert.equal(loanedInCheckbox.disabled, true);
    assert.equal(loanedOutCheckbox.disabled, true);

    // Cartilha completa: lossPenalty, woFine, fases das 2 copas e os 6 prêmios individuais
    assert.ok(screen.getByText(/Penalidade por Derrota/i));
    assert.ok(screen.getByText(/Multa por W\.O\./i));
    assert.ok(screen.getByText(/Semifinalista Copa Nacional/i));
    assert.equal(screen.queryByText(/Semifinalista Supercopa/i), null);
    assert.ok(screen.getByText(/Líder de Assistências/i));
    assert.ok(screen.getByText(/Mais MOTMs/i));
    assert.ok(screen.getByText(/Maior Nota Média/i));

    // Override de prêmios individuais desativado + sem bônus/penalidade/cota/WO ativos exibe estados vazios claros
    cleanup();
    const quietPolicy = makePolicy({
      winBonusEnabled: false,
      drawBonusEnabled: false,
      lossPenaltyEnabled: false,
      woFineEnabled: false,
      fixedRoundRevenueEnabled: false,
      cupPrizesEnabled: false,
      individualPrizeOverridesByCompetition: {
        "div-a": {
          mode: "disabled",
          topScorerPrizeEnabled: true,
          topScorerPrizeAmount: 9_000_000,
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
    });
    render(
      <FinancesSimulatorView
        policy={quietPolicy}
        balances={balances}
        payroll={payroll}
        activeDivisionId="div-a"
        divisionClubsCount={16}
        projectionScenario="current_pace"
        onProjectionScenarioChange={() => {}}
        projectedFinalPosition={1}
        onProjectedFinalPositionChange={() => {}}
        projectedCupStagesByCupId={{}}
        onProjectedCupStageForCupChange={() => {}}
        seasonProjection={computeSeasonProjection({
          balances,
          payroll,
          policy: quietPolicy,
          currentRoundNumber: 2,
          scenarioId: "current_pace",
          projectedFinalPosition: 1,
          activeDivisionId: "div-a",
          projectedCupStagesByCupId: {},
        })}
        simIncludeIncomingPlayer={true}
        onSimIncludeIncomingPlayerChange={() => {}}
        simPurchasePrice={0}
        onSimPurchasePriceChange={() => {}}
        simTargetOverall={45}
        onSimTargetOverallChange={() => {}}
        simAcquisitionType="buy"
        onSimAcquisitionTypeChange={() => {}}
        simDepartingIds={[]}
        simDepartureActionById={{}}
        simCustomSalePriceById={{}}
        onToggleSimDepartingPlayer={() => {}}
        onSetSimDepartureAction={() => {}}
        onSetSimCustomSalePrice={() => {}}
        onResetSimulator={() => {}}
        transferSimulation={transferSimulation}
      />,
    );
    assert.ok(
      screen.getByText(/Prêmios individuais desativados nesta divisão/i),
    );
    assert.equal(screen.queryByText(/Artilheiro da Temporada/i), null);
    assert.ok(
      screen.getByText(/Nenhum bônus, penalidade ou cota fixa por partida ativo/i),
    );
  });

  it("estados-de-interface: FinancesLedgerView exibe filterError inline, estado vazio com Limpar Filtros e maxLength 100", () => {
    let resetCalls = 0;
    let retryCalls = 0;

    render(
      <FinancesLedgerView
        policy={makePolicy()}
        balances={makeBalances()}
        entries={[]}
        federationTimezone="America/Sao_Paulo"
        search="consulta"
        onSearchChange={() => {}}
        directionFilter="debit"
        onDirectionFilterChange={() => {}}
        groupFilter="all"
        onGroupFilterChange={() => {}}
        roundFilter="all"
        onRoundFilterChange={() => {}}
        availableRounds={[0, 1]}
        totalFilteredCount={0}
        hasActiveFilters={true}
        hasMoreEntries={false}
        isLoadingEntries={false}
        isLoadingMoreEntries={false}
        isExportingCsv={false}
        filterError="Verifique os campos informados antes de enviar a operação."
        onRetry={() => {
          retryCalls += 1;
        }}
        onLoadMoreEntries={async () => {}}
        onResetFilters={() => {
          resetCalls += 1;
        }}
        onInspectEntry={() => {}}
        onExportCsv={() => {}}
      />,
    );

    const searchInput = screen.getByLabelText(
      /Filtrar lançamentos do ledger/i,
    ) as HTMLInputElement;
    assert.equal(searchInput.maxLength, 100);
    assert.ok(screen.getByRole("alert"));
    assert.ok(screen.getByText(/Verifique os campos informados/i));

    fireEvent.click(screen.getByRole("button", { name: /Tentar Novamente/i }));
    assert.equal(retryCalls, 1);

    const clearButtons = screen.getAllByRole("button", {
      name: /Limpar Filtros/i,
    });
    assert.equal(clearButtons.length >= 2, true);
    fireEvent.click(clearButtons[0]!);
    assert.equal(resetCalls, 1);
  });

  it("estados-de-interface: FinancesLeagueView volta automaticamente para 'Todas' quando selectedDivisionId não existe na nova temporada", () => {
    const season1Divs: FinanceDivisionApi[] = [
      {
        id: "div-t1-a",
        name: "Série A T1",
        acronym: "SRA1",
        divisionLevel: 1,
        color: "#9cff93",
        clubsCount: 8,
        totalSeasonRounds: 14,
        lastBilledRoundNumber: 2,
      },
      {
        id: "div-t1-b",
        name: "Série B T1",
        acronym: "SRB1",
        divisionLevel: 2,
        color: "#00e3fd",
        clubsCount: 8,
        totalSeasonRounds: 14,
        lastBilledRoundNumber: 2,
      },
    ];
    const season2Divs: FinanceDivisionApi[] = [
      {
        id: "div-t2-a",
        name: "Série A T2",
        acronym: "SRA2",
        divisionLevel: 1,
        color: "#9cff93",
        clubsCount: 8,
        totalSeasonRounds: 14,
        lastBilledRoundNumber: 1,
      },
    ];
    const makeRow = (clubId: string, clubName: string, divisionId: string): LeagueClubFinanceRow => ({
      clubId,
      clubName,
      abbreviation: clubName.slice(0, 3).toUpperCase(),
      logoUrl: "",
      divisionId,
      divisionName: divisionId,
      divisionLevel: 1,
      managerName: "Alex",
      isCurrentUserClub: false,
      isEconomyFrozen: false,
      isMasked: false,
      isRosterMasked: false,
      canInspect: true,
      accountingBalance: 10_000_000,
      availableBalance: 10_000_000,
      escrowReserved: 0,
      estimatedRoundPayroll: 100_000,
      transferMargin: 10_000_000,
      salaryCapUsagePercent: 10,
      averageOvr: 80,
      squadCount: 18,
      standingPosition: null,
    });

    const { rerender } = render(
      <FinancesLeagueView
        divisions={season1Divs}
        leagueRows={[
          makeRow("c1", "Juventus", "div-t1-a"),
          makeRow("c2", "Milan", "div-t1-b"),
        ]}
        policy={makePolicy()}
        financeState={null}
        recentAuditLogs={[]}
        federationTimezone="America/Sao_Paulo"
        selectedClubId={null}
        isDraftLocked={false}
        canWriteTreasury={false}
        isEconomyFrozen={false}
        isMutating={false}
        lastReconciliation={null}
        onInspectClub={() => {}}
        onOpenAdjustmentDialog={() => {}}
        onOpenPayrollDialog={() => {}}
        onReconcileAccount={async () => {}}
      />,
    );

    // Filtra para Série B da T1
    fireEvent.click(screen.getByRole("button", { name: "SRB1" }));
    assert.ok(screen.getByText("Milan"));
    assert.equal(screen.queryByText("Juventus"), null);

    // Troca para Temporada 2 (com novas divisões) -> não deixa tabela vazia!
    rerender(
      <FinancesLeagueView
        divisions={season2Divs}
        leagueRows={[makeRow("c3", "Inter", "div-t2-a")]}
        policy={makePolicy()}
        financeState={null}
        recentAuditLogs={[]}
        federationTimezone="America/Sao_Paulo"
        selectedClubId={null}
        isDraftLocked={false}
        canWriteTreasury={false}
        isEconomyFrozen={false}
        isMutating={false}
        lastReconciliation={null}
        onInspectClub={() => {}}
        onOpenAdjustmentDialog={() => {}}
        onOpenPayrollDialog={() => {}}
        onReconcileAccount={async () => {}}
      />,
    );

    assert.ok(screen.getByText("Inter"));
  });
});
