import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { installTestDom } from "../../../../../../scripts/test-dom";
import type { UseFederationFinancesState } from "./use-federation-finances";

let mockHookState: UseFederationFinancesState;

mock.module("next/link", {
  defaultExport: function MockLink({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
});

mock.module("../../../../../../components/active-federation-provider", {
  namedExports: {
    useActiveFederation: () => ({
      isHydrated: true,
      memberships: [],
      membershipsError: null,
      activeMembership: null,
      selectFederation: () => {},
      refreshMemberships: async () => {},
      openJoinInviteModal: () => {},
    }),
  },
});

mock.module("./use-federation-finances", {
  namedExports: {
    useFederationFinances: () => mockHookState,
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let FinancesPageShell: typeof import("./finances-page-shell").FinancesPageShell;

function makeBaseHookState(
  overrides: Partial<UseFederationFinancesState> = {},
): UseFederationFinancesState {
  const policy: NonNullable<UseFederationFinancesState["policy"]> = {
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
    negativeBalanceRoundFineEnabled: false,
    negativeBalanceRoundFineAmount: 0,
    salariesEnabled: true,
    salaryBillingCycle: "per_closed_round",
    loanSalaryPayer: "receiving_club",
    ovrSalaryTiers: [],
    salaryCapEnabled: false,
    salaryCapAmount: 0,
    resolvedSalaryCapAmount: null,
    salaryCapExceedAction: "block_signings",
    salaryCapFineAmount: 0,
    salaryCapPointsDeduction: 3,
    winBonusEnabled: true,
    winBonusAmount: 500_000,
    drawBonusEnabled: false,
    drawBonusAmount: 0,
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
    fixedRoundRevenueEnabled: false,
    fixedRoundRevenueAmount: 0,
    marketPurchaseTaxEnabled: false,
    marketPurchaseTaxPercent: 0,
    marketPurchaseTaxPct: 0,
    playerReleaseRefundMode: "none",
    playerReleaseRefundPercent: 0,
    playerReleaseRefundPct: 0,
    ovrReferenceValueEnabled: false,
    ovrReferenceValueTiers: [],
    positionPrizesEnabled: false,
    divisionPositionPrizes: [],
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
    totalSeasonRounds: 30,
  };

  return {
    isLoadingOverview: false,
    isLoadingLedger: false,
    isLoadingMoreEntries: false,
    isExportingCsv: false,
    isMutating: false,
    overviewError: null,
    overviewErrorCode: null,
    ledgerError: null,
    ledgerErrorCode: null,
    ledgerFilterError: null,
    ledgerFilterErrorCode: null,
    overview: {
      federation: {
        id: "fed-1",
        name: "Liga Master PES 6",
        slug: "liga-master-pes-6",
        logoUrl: null,
        currencySymbol: "€",
        currencyPreset: "EUR",
        economyModel: "Ledger + Salários",
        patchUsed: "Original PES 6",
        organizerName: "Admin",
        timezone: "America/Sao_Paulo",
      },
      viewer: {
        role: "owner",
        clubId: "club-1",
        canWriteTreasury: true,
        canInspectAllClubs: true,
        defaultInspectClubId: "club-1",
      },
      activeSeason: {
        id: "season-1",
        number: 1,
        name: "Temporada 01",
        status: "active",
        isLiveDraftPending: false,
      },
      selectedSeason: {
        id: "season-1",
        number: 1,
        name: "Temporada 01",
        status: "active",
        isLiveDraftPending: false,
      },
      seasons: [],
      divisions: [],
      policy,
      clubs: [],
      recentAuditLogs: [],
    },
    federationTimezone: "America/Sao_Paulo",
    seasons: [],
    selectedSeasonId: null,
    selectedSeasonStatus: "active",
    isSeasonFinished: false,
    setSelectedSeasonId: () => {},
    activeDivision: null,
    inspectableClubs: [],
    selectedClubId: "club-1",
    setSelectedClubId: () => {},
    clearSelectedClub: () => {},
    activeClub: {
      id: "club-1",
      name: "Juventus",
      abbreviation: "JUV",
      logoUrl: "",
      divisionId: "div-a",
      divisionName: "Série A",
      divisionLevel: 1,
      isEconomyFrozen: false,
      managerName: "Alex",
      managerUsername: "alex",
    },
    isViewingOwnClub: true,
    isViewingOtherClub: false,
    isRosterMasked: false,
    participatedInSeason: true,
    policy,
    isDraftLocked: false,
    canWriteTreasury: true,
    canInspectAllClubs: true,
    isEconomyFrozen: false,
    viewerRole: "owner",
    viewerClubId: "club-1",
    financeState: {
      federationId: "fed-1",
      clubId: "club-1",
      clubName: "Juventus",
      currencySymbol: "€",
      currentRoundNumber: 0,
      entries: [
        {
          id: "entry-1",
          federationId: "fed-1",
          clubId: "club-1",
          seasonId: "season-1",
          sequence: 1,
          direction: "credit",
          amount: 100_000_000,
          signedAmount: 100_000_000,
          escrowDelta: 0,
          runningBalance: 100_000_000,
          category: "opening_balance",
          description: "Orçamento Inicial T1",
          causeRef: "opening:1",
          counterpartyLabel: "Federação",
          actorName: "Sistema",
          actorRole: "system",
          idempotencyKey: "k-1",
          reversedEntryId: null,
          isReversed: false,
          roundNumber: 0,
          createdAtIso: "2026-12-20T12:00:00.000Z",
          metadata: {},
        },
      ],
      auditLog: [],
      version: 1,
    },
    recentEntries: [
      {
        id: "entry-1",
        federationId: "fed-1",
        clubId: "club-1",
        seasonId: "season-1",
        sequence: 1,
        direction: "credit",
        amount: 100_000_000,
        signedAmount: 100_000_000,
        escrowDelta: 0,
        runningBalance: 100_000_000,
        category: "opening_balance",
        description: "Orçamento Inicial T1",
        causeRef: "opening:1",
        counterpartyLabel: "Federação",
        actorName: "Sistema",
        actorRole: "system",
        idempotencyKey: "k-1",
        reversedEntryId: null,
        isReversed: false,
        roundNumber: 0,
        createdAtIso: "2026-12-20T12:00:00.000Z",
        metadata: {},
      },
    ],
    balances: {
      availableBalance: 100_000_000,
      escrowReserved: 0,
      accountingBalance: 100_000_000,
      maxBidPower: 100_000_000,
      openingBalance: 100_000_000,
      carryOverBalance: 0,
      totalOperationalCredits: 0,
      totalOperationalDebits: 0,
      netSeasonFlow: 0,
      entriesCount: 1,
      reversalsCount: 0,
      reversedEntryIds: new Set(),
      runningBalanceById: new Map([["entry-1", 100_000_000]]),
      integrityVerified: true,
      ledgerChecksum: "LGCY-OPENING1234",
    },
    payroll: {
      players: [],
      totalPlayersCount: 0,
      totalRoundSalary: 0,
      totalSeasonSalary: 0,
      remainingSeasonSalary: 0,
      salaryCapAmount: 0,
      resolvedSalaryCapAmount: null,
      salaryCapUsagePercent: 0,
      salaryCapHeadroom: 0,
      resolvedSalaryCapHeadroom: null,
      isOverSalaryCap: false,
      payrollCoverageRounds: null,
      totalMarketValue: 0,
      resolvedTotalMarketValue: null,
      marketValueBasis: "disabled",
      sectorBreakdown: [],
      topEarners: [],
    },
    cashflowTimeline: [],
    categoryBreakdown: [],
    healthAlerts: [],
    leagueFinanceRows: [],
    lastReconciliation: null,
    activeTab: "overview",
    setActiveTab: () => {},
    ledgerSearch: "",
    setLedgerSearch: () => {},
    ledgerDirectionFilter: "all",
    setLedgerDirectionFilter: () => {},
    ledgerGroupFilter: "all",
    setLedgerGroupFilter: () => {},
    ledgerRoundFilter: "all",
    setLedgerRoundFilter: () => {},
    hasActiveLedgerFilters: false,
    resetLedgerFilters: () => {},
    availableLedgerRounds: [0],
    filteredLedgerEntries: [
      {
        id: "entry-1",
        federationId: "fed-1",
        clubId: "club-1",
        seasonId: "season-1",
        sequence: 1,
        direction: "credit",
        amount: 100_000_000,
        signedAmount: 100_000_000,
        escrowDelta: 0,
        runningBalance: 100_000_000,
        category: "opening_balance",
        description: "Orçamento Inicial T1",
        causeRef: "opening:1",
        counterpartyLabel: "Federação",
        actorName: "Sistema",
        actorRole: "system",
        idempotencyKey: "k-1",
        reversedEntryId: null,
        isReversed: false,
        roundNumber: 0,
        createdAtIso: "2026-12-20T12:00:00.000Z",
        metadata: {},
      },
    ],
    totalFilteredCount: 1,
    hasMoreEntries: false,
    handleLoadMoreEntries: async () => {},
    inspectedEntry: null,
    openEntryInspector: () => {},
    closeEntryInspector: () => {},
    projectionScenario: "current_pace",
    setProjectionScenario: () => {},
    projectedFinalPosition: 1,
    setProjectedFinalPosition: () => {},
    divisionClubsCount: 16,
    projectedCupStagesByCupId: {},
    setProjectedCupStageForCup: () => {},
    seasonProjection: null,
    simIncludeIncomingPlayer: true,
    setSimIncludeIncomingPlayer: () => {},
    simPurchasePrice: 0,
    setSimPurchasePrice: () => {},
    simTargetOverall: 85,
    setSimTargetOverall: () => {},
    simAcquisitionType: "buy",
    setSimAcquisitionType: () => {},
    simDepartingIds: [],
    simDepartureActionById: {},
    simCustomSalePriceById: {},
    toggleSimDepartingPlayer: () => {},
    setSimDepartureAction: () => {},
    setSimCustomSalePrice: () => {},
    resetTransferSimulator: () => {},
    transferSimulation: null,
    isAdjustmentDialogOpen: false,
    setAdjustmentDialogOpen: () => {},
    isPayrollDialogOpen: false,
    setPayrollDialogOpen: () => {},
    handlePostAdminAdjustment: async () => ({ ok: true, message: "" }),
    handleReverseEntry: async () => ({ ok: true, message: "" }),
    handleBillPayrollRound: async () => ({ ok: true, message: "" }),
    handleReconcileAccount: async () => {},
    handleReload: () => {},
    handleExportCsv: async () => {},
    feedback: null,
    dismissFeedback: () => {},
    ...overrides,
  };
}

describe("FinancesPageShell — Estados Assíncronos & Pré-Temporada", () => {
  before(async () => {
    installedDom = installTestDom(
      "https://thelegacy.local/app/federations/fed-1/finances",
    );
    const rtl = await import("@testing-library/react");
    cleanup = rtl.cleanup;
    render = rtl.render;
    fireEvent = rtl.fireEvent;
    screen = rtl.screen;
    FinancesPageShell = (await import("./finances-page-shell"))
      .FinancesPageShell;
  });

  afterEach(() => {
    cleanup();
  });

  after(async () => {
    await installedDom?.teardown();
  });

  it("estados-de-interface & A15-11: cobre loading, erro 404, economia desativada, pré-temporada com extrato #1 visível e sucesso", () => {
    // 1. Loading
    mockHookState = makeBaseHookState({
      isLoadingOverview: true,
      overview: null,
      policy: null,
    });
    const { rerender } = render(<FinancesPageShell federationId="fed-1" />);
    assert.ok(screen.getByLabelText(/Carregando Gestão Financeira/i));

    // 2. Erro 404 FEDERATION_NOT_FOUND
    mockHookState = makeBaseHookState({
      overview: null,
      policy: null,
      overviewError: "Federação não encontrada.",
      overviewErrorCode: "FEDERATION_NOT_FOUND",
    });
    rerender(<FinancesPageShell federationId="fed-1" />);
    assert.ok(screen.getByRole("alert"));
    assert.ok(screen.getByText(/Federação Indisponível/i));

    // 3. Estado vazio / economia desativada
    const base = makeBaseHookState();
    mockHookState = makeBaseHookState({
      policy: { ...base.policy!, economyEnabled: false },
    });
    rerender(<FinancesPageShell federationId="fed-1" />);
    assert.ok(
      screen.getByText(/Módulo Financeiro Desativado Nesta Federação/i),
    );

    // 4. Pré-temporada (isDraftLocked): exibe banner + extrato inicial #1 provisionado (A15-11)
    mockHookState = makeBaseHookState({ isDraftLocked: true });
    rerender(<FinancesPageShell federationId="fed-1" />);
    assert.ok(screen.getByText(/Tesouraria Completa Liberada Após o Draft/i));
    assert.ok(screen.getByText(/Orçamento Inicial T1/i));

    // 5. Sucesso completo com abas acessíveis e badge do Extrato alinhado
    mockHookState = makeBaseHookState({
      activeTab: "overview",
      hasActiveLedgerFilters: true,
      totalFilteredCount: 1,
    });
    rerender(<FinancesPageShell federationId="fed-1" />);
    assert.ok(screen.getByRole("tablist", { name: /Visões da Gestão Financeira/i }));
    assert.ok(screen.getByText("1/1"));
  });

  it("estados-de-interface & FIN-LED-02: trata FINANCE_SEASON_NOT_FOUND com recuperação, loading/erro no draft e bloqueia estorno de temporada finished sob Histórico Contínuo", () => {
    let resetSeasonValue: string | null | undefined;
    mockHookState = makeBaseHookState({
      overview: null,
      policy: null,
      selectedSeasonId: "season-invalid",
      overviewError: "Temporada não encontrada.",
      overviewErrorCode: "FINANCE_SEASON_NOT_FOUND",
      setSelectedSeasonId: (val) => {
        resetSeasonValue = val;
      },
    });
    const { rerender } = render(<FinancesPageShell federationId="fed-1" />);
    assert.ok(
      screen.getByRole("heading", { name: /Temporada Não Encontrada/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Voltar à Temporada Ativa/i }),
    );
    assert.equal(resetSeasonValue, null);

    // Pré-temporada carregando extrato -> exibe skeleton acessível
    mockHookState = makeBaseHookState({
      isDraftLocked: true,
      isLoadingLedger: true,
      financeState: null,
      balances: null,
    });
    rerender(<FinancesPageShell federationId="fed-1" />);
    assert.ok(
      screen.getByLabelText(/Carregando Extrato Inicial Provisionado/i),
    );

    // Pré-temporada com erro ao carregar extrato -> exibe alerta acessível
    mockHookState = makeBaseHookState({
      isDraftLocked: true,
      ledgerError: "Acesso negado ao extrato.",
      ledgerErrorCode: "FINANCE_VISIBILITY_RESTRICTED",
    });
    rerender(<FinancesPageShell federationId="fed-1" />);
    assert.ok(screen.getByRole("alert"));
    assert.ok(screen.getByText(/Acesso negado ao extrato/i));

    // Histórico Contínuo (selectedSeasonId = null, isSeasonFinished = false) inspecionando lançamento de temporada encerrada -> bloqueia estorno!
    mockHookState = makeBaseHookState({
      selectedSeasonId: null,
      isSeasonFinished: false,
      seasons: [
        {
          id: "season-0",
          number: 1,
          name: "Temporada 01",
          status: "finished",
          isLiveDraftPending: false,
        },
        {
          id: "season-1",
          number: 2,
          name: "Temporada 02",
          status: "active",
          isLiveDraftPending: false,
        },
      ],
      inspectedEntry: {
        id: "e-old-fine",
        federationId: "fed-1",
        clubId: "club-1",
        seasonId: "season-0",
        sequence: 3,
        direction: "debit",
        amount: 500_000,
        signedAmount: -500_000,
        escrowDelta: 0,
        runningBalance: 99_500_000,
        category: "fine",
        description: "Multa da T1 encerrada",
        causeRef: "fine:t1",
        counterpartyLabel: "Federação",
        actorName: "Admin",
        actorRole: "owner",
        idempotencyKey: "k-old",
        reversedEntryId: null,
        isReversed: false,
        roundNumber: 2,
        createdAtIso: "2025-12-20T12:00:00.000Z",
        metadata: {},
      },
    });
    rerender(<FinancesPageShell federationId="fed-1" />);
    assert.equal(
      screen.queryByRole("button", { name: /Revisar Estorno/i }),
      null,
    );
    assert.ok(screen.getByText(/temporadas encerradas/i));
  });
});
