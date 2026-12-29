import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import type {
  ClubFinanceLedgerApiResponse,
  FederationFinancesOverviewApiResponse,
} from "../../../../../../lib/finances.api";
import { useAuthStore } from "../../../../../../store/auth.store";

let currentSearchParams = new URLSearchParams();
let replacedUrls: string[] = [];
let refreshMembershipsCalls = 0;

mock.module("next/navigation", {
  namedExports: {
    usePathname: () => "/app/federations/fed-1/finances",
    useRouter: () => ({
      push: (url: string) => {
        replacedUrls.push(url);
      },
      replace: (url: string) => {
        replacedUrls.push(url);
        const queryIdx = url.indexOf("?");
        currentSearchParams = new URLSearchParams(
          queryIdx >= 0 ? url.slice(queryIdx + 1) : "",
        );
      },
      refresh: () => {},
    }),
    useSearchParams: () => currentSearchParams,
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
      refreshMemberships: async () => {
        refreshMembershipsCalls += 1;
      },
      openJoinInviteModal: () => {},
    }),
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let renderHook: typeof import("@testing-library/react").renderHook;
let act: typeof import("@testing-library/react").act;
let waitFor: typeof import("@testing-library/react").waitFor;
let useFederationFinances: typeof import("./use-federation-finances").useFederationFinances;

function makeOverviewFixture(
  overrides: Partial<FederationFinancesOverviewApiResponse> = {},
): FederationFinancesOverviewApiResponse {
  return {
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
      timezone: "Europe/Lisbon",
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
    seasons: [
      {
        id: "season-1",
        number: 1,
        name: "Temporada 01",
        status: "active",
        isLiveDraftPending: false,
      },
    ],
    divisions: [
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
    ],
    policy: {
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
      ovrSalaryTiers: [
        { id: "t1", minOverall: 1, maxOverall: 99, salaryPerRound: 100_000 },
      ],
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
      fixedRoundRevenueEnabled: true,
      fixedRoundRevenueAmount: 500_000,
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
    },
    clubs: [
      {
        clubId: "club-1",
        clubName: "Juventus",
        abbreviation: "JUV",
        logoUrl: "",
        divisionId: "div-a",
        divisionName: "Série A",
        divisionLevel: 1,
        managerName: "Alex",
        managerUsername: "alex",
        isCurrentUserClub: true,
        isEconomyFrozen: false,
        isMasked: false,
        isRosterMasked: false,
        canInspect: true,
        accountingBalance: 98_000_000,
        availableBalance: 98_000_000,
        escrowReserved: 0,
        estimatedRoundPayroll: 200_000,
        transferMargin: 98_000_000,
        salaryCapUsagePercent: 0,
        averageOvr: 84.5,
        squadCount: 18,
        currentRoundNumber: 2,
        standingPosition: null,
      },
      {
        clubId: "club-2",
        clubName: "Milan",
        abbreviation: "MIL",
        logoUrl: "",
        divisionId: "div-b",
        divisionName: "Série B",
        divisionLevel: 2,
        managerName: "Carlo",
        managerUsername: "carlo",
        isCurrentUserClub: false,
        isEconomyFrozen: false,
        isMasked: false,
        isRosterMasked: false,
        canInspect: true,
        accountingBalance: 90_000_000,
        availableBalance: 90_000_000,
        escrowReserved: 0,
        estimatedRoundPayroll: 180_000,
        transferMargin: 90_000_000,
        salaryCapUsagePercent: 0,
        averageOvr: 82.0,
        squadCount: 18,
        currentRoundNumber: 2,
        standingPosition: null,
      },
    ],
    recentAuditLogs: [],
    ...overrides,
  };
}

function makeLedgerFixture(
  clubId = "club-1",
  overrides: Partial<ClubFinanceLedgerApiResponse> = {},
): ClubFinanceLedgerApiResponse {
  const overview = makeOverviewFixture();
  return {
    club: {
      id: clubId,
      name: clubId === "club-1" ? "Juventus" : "Milan",
      abbreviation: clubId === "club-1" ? "JUV" : "MIL",
      logoUrl: "",
      divisionId: clubId === "club-1" ? "div-a" : "div-b",
      divisionName: clubId === "club-1" ? "Série A" : "Série B",
      divisionLevel: clubId === "club-1" ? 1 : 2,
      isEconomyFrozen: false,
      managerName: "Alex",
      managerUsername: "alex",
    },
    isRosterMasked: false,
    participatedInSeason: true,
    seasonRoundNumber: 2,
    policy: overview.policy,
    account: {
      id: `acc-${clubId}`,
      federationId: "fed-1",
      clubId,
      accountingBalance: 98_000_000,
      availableBalance: 98_000_000,
      escrowReserved: 0,
      maxBidPower: 98_000_000,
      lastSequence: 2,
      currentRoundNumber: 2,
      version: 2,
      updatedAtIso: "2026-12-20T12:00:00.000Z",
    },
    summary: {
      availableBalance: 98_000_000,
      escrowReserved: 0,
      accountingBalance: 98_000_000,
      maxBidPower: 98_000_000,
      openingBalance: 100_000_000,
      carryOverBalance: 0,
      totalOperationalCredits: 0,
      totalOperationalDebits: 2_000_000,
      netSeasonFlow: -2_000_000,
      entriesCount: 2,
      reversalsCount: 0,
      integrityVerified: true,
      ledgerChecksum: "LGCY-SERVERCHECKSUM",
    },
    entries: [
      {
        id: `e-2-${clubId}`,
        federationId: "fed-1",
        clubId,
        seasonId: "season-1",
        sequence: 2,
        direction: "debit",
        amount: 2_000_000,
        signedAmount: -2_000_000,
        escrowDelta: 0,
        runningBalance: 98_000_000,
        category: "fine",
        description: "Multa disciplinar",
        causeRef: "fine:1",
        counterpartyLabel: "Federação",
        actorUserId: "u-1",
        actorName: "Admin",
        actorRole: "owner",
        idempotencyKey: "k-2",
        reversedEntryId: null,
        isReversed: false,
        roundNumber: 2,
        createdAtIso: "2026-12-20T12:00:00.000Z",
        metadata: {},
      },
    ],
    totalFilteredCount: 2,
    nextCursorSequence: 1,
    categoryBreakdown: [
      {
        group: "taxes_fines",
        label: "Taxas & Multas",
        credits: 0,
        debits: 2_000_000,
        net: -2_000_000,
        entriesCount: 1,
      },
    ],
    cashflowTimeline: [
      {
        roundNumber: 0,
        label: "Início",
        accountingBalance: 100_000_000,
        availableBalance: 100_000_000,
        runningEscrow: 0,
        credits: 0,
        debits: 0,
        netDelta: 0,
        isOffRound: false,
      },
      {
        roundNumber: 2,
        label: "R02",
        accountingBalance: 98_000_000,
        availableBalance: 98_000_000,
        runningEscrow: 0,
        credits: 0,
        debits: 2_000_000,
        netDelta: -2_000_000,
        isOffRound: false,
      },
    ],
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
    auditLogs: [],
    ...overrides,
  };
}

describe("useFederationFinances", () => {
  const originalGet = api.get.bind(api);
  const originalPost = api.post.bind(api);

  before(async () => {
    installedDom = installTestDom("https://thelegacy.local/app/federations/fed-1/finances");
    const rtl = await import("@testing-library/react");
    cleanup = rtl.cleanup;
    renderHook = rtl.renderHook;
    act = rtl.act;
    waitFor = rtl.waitFor;
    const mod = await import("./use-federation-finances");
    useFederationFinances = mod.useFederationFinances;
    useAuthStore.setState({
      isHydrated: true,
      accessToken: "token-valid",
      user: null,
    });
  });

  afterEach(() => {
    cleanup();
    currentSearchParams = new URLSearchParams();
    replacedUrls = [];
    refreshMembershipsCalls = 0;
    (api as unknown as { get: typeof api.get }).get = originalGet;
    (api as unknown as { post: typeof api.post }).post = originalPost;
    useAuthStore.setState({
      isHydrated: true,
      accessToken: "token-valid",
      user: null,
    });
  });

  after(async () => {
    await installedDom?.teardown();
  });

  it("A15-07 / A15-13 / A15-14 / A15-17: envia filtros server-side com paginação consistente, usa analytics do servidor e exporta CSV via endpoint /export.csv", async () => {
    const ledgerCalls: Array<{ url: string; params?: Record<string, unknown> }> =
      [];
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    let capturedBlob: Blob | null = null;
    URL.createObjectURL = ((blob: Blob) => {
      capturedBlob = blob;
      return "blob:mock-csv";
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = () => {};

    (api as unknown as { get: typeof api.get }).get = (async (
      url: string,
      config?: { params?: Record<string, unknown> },
    ) => {
      if (url === "/federations/fed-1/finances") {
        return { data: makeOverviewFixture() };
      }
      if (url.endsWith("/export.csv")) {
        ledgerCalls.push({ url, params: config?.params });
        return {
          data: "Sequencia,Valor\n2,-2000000",
          headers: {
            "content-disposition": 'attachment; filename="juventus-filtrado.csv"',
            "x-export-truncated": "true",
          },
        };
      }
      ledgerCalls.push({ url, params: config?.params });
      if (config?.params?.cursorSequence === 1) {
        return {
          data: makeLedgerFixture("club-1", {
            entries: [
              {
                id: "e-1-club-1",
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
                description: "Orçamento inicial",
                causeRef: "opening:1",
                counterpartyLabel: "Federação",
                actorUserId: null,
                actorName: "Sistema",
                actorRole: "system",
                idempotencyKey: "k-1",
                reversedEntryId: null,
                isReversed: false,
                roundNumber: 0,
                createdAtIso: "2026-12-19T10:00:00.000Z",
                metadata: {},
              },
            ],
            nextCursorSequence: null,
            totalFilteredCount: 2,
          }),
        };
      }
      return { data: makeLedgerFixture("club-1") };
    }) as typeof api.get;

    try {
      const { result } = renderHook(() =>
        useFederationFinances({ federationId: "fed-1" }),
      );

      await waitFor(() => {
        assert.equal(result.current.isLoadingOverview, false);
        assert.equal(result.current.isLoadingLedger, false);
        assert.equal(result.current.financeState?.clubId, "club-1");
      });

      // Analytics vêm diretamente do servidor (A15-13 / A15-14)
      assert.equal(result.current.federationTimezone, "Europe/Lisbon");
      assert.equal(result.current.categoryBreakdown.length, 1);
      assert.equal(result.current.cashflowTimeline.length, 2);

      // Aplicar filtro server-side de direção + grupo + rodada
      act(() => {
        result.current.setLedgerDirectionFilter("debit");
        result.current.setLedgerGroupFilter("taxes_fines");
        result.current.setLedgerRoundFilter("2");
      });

      await waitFor(() => {
        const lastCall = ledgerCalls[ledgerCalls.length - 1];
        assert.equal(lastCall?.params?.direction, "debit");
        assert.equal(lastCall?.params?.group, "taxes_fines");
        assert.equal(lastCall?.params?.roundNumber, 2);
      });

      // Paginação por cursor preserva exatamente os mesmos filtros
      await act(async () => {
        await result.current.handleLoadMoreEntries();
      });

      const cursorCall = ledgerCalls.find(
        (call) => call.params?.cursorSequence === 1,
      );
      assert.equal(cursorCall?.params?.direction, "debit");
      assert.equal(cursorCall?.params?.group, "taxes_fines");
      assert.equal(cursorCall?.params?.roundNumber, 2);
      assert.equal(result.current.filteredLedgerEntries.length, 2);

      // Exportação CSV usa o endpoint /export.csv com os filtros ativos e aviso de truncamento
      await act(async () => {
        await result.current.handleExportCsv();
      });

      const exportCall = ledgerCalls.find((c) => c.url.endsWith("/export.csv"));
      assert.equal(exportCall?.params?.direction, "debit");
      assert.equal(exportCall?.params?.group, "taxes_fines");
      assert.equal(exportCall?.params?.roundNumber, 2);
      assert.match(result.current.feedback?.message ?? "", /10\.000/);

      assert.notEqual(capturedBlob, null);
      const bytes = new Uint8Array(await (capturedBlob as unknown as Blob).arrayBuffer());
      // Prova binária do BOM UTF-8 (EF BB BF) preservado no Blob exportado
      assert.deepEqual(Array.from(bytes.slice(0, 3)), [0xef, 0xbb, 0xbf]);
    } finally {
      URL.createObjectURL = origCreateObjectUrl;
      URL.revokeObjectURL = origRevokeObjectUrl;
    }
  });

  it("A15-11 / A15-04: reseta filtros/simulador ao trocar de clube e envia divisionCompetitionId na cobrança de folha", async () => {
    const postCalls: Array<{ url: string; body?: Record<string, unknown> }> =
      [];

    (api as unknown as { get: typeof api.get }).get = (async (url: string) => {
      if (url === "/federations/fed-1/finances") {
        return { data: makeOverviewFixture() };
      }
      if (url.includes("/clubs/club-2")) {
        return { data: makeLedgerFixture("club-2") };
      }
      return { data: makeLedgerFixture("club-1") };
    }) as typeof api.get;

    (api as unknown as { post: typeof api.post }).post = (async (
      url: string,
      body?: Record<string, unknown>,
    ) => {
      postCalls.push({ url, body });
      return {
        data: {
          idempotentHit: false,
          seasonId: "season-1",
          roundNumber: 3,
          divisionCompetitionId: "div-a",
          billedDivisionIds: ["div-a"],
          skippedOutOfRangeDivisionsCount: 1,
          billedClubsCount: 16,
          alreadyBilledClubsCount: 0,
          skippedFrozenClubsCount: 0,
          totalEntriesPosted: 32,
          clubs: [],
        },
      };
    }) as typeof api.post;

    const { result } = renderHook(() =>
      useFederationFinances({ federationId: "fed-1" }),
    );

    await waitFor(() => {
      assert.equal(result.current.activeClub?.id, "club-1");
    });

    // Suja filtros, recibo aberto e simulador no clube 1
    act(() => {
      result.current.setLedgerSearch("multa");
      result.current.setLedgerDirectionFilter("debit");
      result.current.openEntryInspector("e-2-club-1");
      result.current.toggleSimDepartingPlayer("p-1");
      result.current.setProjectedCupStageForCup("cup-1", "champion");
    });

    assert.equal(result.current.ledgerSearch, "multa");
    assert.equal(result.current.simDepartingIds.length, 1);

    // Troca para clube 2 -> limpa 100% do estado local do clube anterior
    act(() => {
      result.current.setSelectedClubId("club-2");
    });

    assert.equal(result.current.ledgerSearch, "");
    assert.equal(result.current.ledgerDirectionFilter, "all");
    assert.equal(result.current.inspectedEntry, null);
    assert.deepEqual(result.current.simDepartingIds, []);
    assert.deepEqual(result.current.projectedCupStagesByCupId, {});
    assert.equal(replacedUrls.some((u) => u.includes("club=club-2")), true);

    // Cobrança de folha por divisão envia divisionCompetitionId e informa divisões ignoradas
    await act(async () => {
      const outcome = await result.current.handleBillPayrollRound({
        roundNumber: 3,
        scope: "division",
        divisionCompetitionId: "div-a",
        idempotencyKey: "payroll-div-a-r3",
      });
      assert.equal(outcome.ok, true);
    });

    assert.equal(postCalls[0]?.body?.divisionCompetitionId, "div-a");
    assert.equal(postCalls[0]?.body?.clubId, undefined);
    assert.match(result.current.feedback?.message ?? "", /ignorada/);
    assert.equal(refreshMembershipsCalls >= 1, true);
  });

  it("A15-15 & FIN-AUT-01: paraleliza carga inicial quando ?club= está na URL e mapeia 403 FINANCE_VISIBILITY_RESTRICTED", async () => {
    currentSearchParams = new URLSearchParams("club=club-2");
    const startedUrls: string[] = [];

    (api as unknown as { get: typeof api.get }).get = (async (url: string) => {
      startedUrls.push(url);
      if (url === "/federations/fed-1/finances") {
        return { data: makeOverviewFixture() };
      }
      throw new AxiosError(
        "Forbidden",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        {
          status: 403,
          statusText: "Forbidden",
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: { code: "FINANCE_VISIBILITY_RESTRICTED" },
        },
      );
    }) as typeof api.get;

    const { result } = renderHook(() =>
      useFederationFinances({ federationId: "fed-1" }),
    );

    await waitFor(() => {
      assert.equal(result.current.isLoadingOverview, false);
      assert.equal(result.current.isLoadingLedger, false);
    });

    assert.equal(
      startedUrls.includes("/federations/fed-1/finances"),
      true,
    );
    assert.equal(
      startedUrls.includes("/federations/fed-1/finances/clubs/club-2"),
      true,
    );
    assert.equal(
      result.current.ledgerErrorCode,
      "FINANCE_VISIBILITY_RESTRICTED",
    );
    assert.match(result.current.ledgerError ?? "", /owner\/admin/i);
  });

  it("estados-de-interface: navegação Back/Forward não fica presa em pendingTab/pendingClub, recentEntries fica isolado dos filtros, busca trunca em 100 chars e erro de filtro preserva clubLedger", async () => {
    let failFilteredRequest = false;
    (api as unknown as { get: typeof api.get }).get = (async (
      url: string,
      config?: { params?: Record<string, unknown> },
    ) => {
      if (url === "/federations/fed-1/finances") {
        return { data: makeOverviewFixture() };
      }
      if (failFilteredRequest && config?.params?.direction === "credit") {
        throw new AxiosError(
          "Bad Request",
          "ERR_BAD_REQUEST",
          undefined,
          undefined,
          {
            status: 400,
            statusText: "Bad Request",
            headers: new AxiosHeaders(),
            config: { headers: new AxiosHeaders() },
            data: { code: "VALIDATION_ERROR" },
          },
        );
      }
      if (config?.params?.direction === "debit") {
        return {
          data: makeLedgerFixture("club-1", {
            entries: [],
            totalFilteredCount: 0,
            nextCursorSequence: null,
          }),
        };
      }
      return { data: makeLedgerFixture("club-1") };
    }) as typeof api.get;

    const { result, rerender } = renderHook(() =>
      useFederationFinances({ federationId: "fed-1" }),
    );

    await waitFor(() => {
      assert.equal(result.current.isLoadingLedger, false);
      assert.equal(result.current.recentEntries.length, 1);
    });

    // 1. Troca para aba 'ledger' e simula URL voltando para limpa (<Link href="/finances"> ou Back)
    act(() => {
      result.current.setActiveTab("ledger");
    });
    assert.equal(result.current.activeTab, "ledger");
    assert.equal(currentSearchParams.get("tab"), "ledger");

    rerender(); // searchParams mudou para ?tab=ledger -> limpa pendingTab
    assert.equal(result.current.activeTab, "ledger");

    currentSearchParams = new URLSearchParams(); // simula clique em <Link href="/finances"> ou Voltar
    rerender();
    assert.equal(result.current.activeTab, "overview");

    // 2. Filtro de busca trunca em 100 chars (FINANCE_MAX_LEDGER_SEARCH_LENGTH)
    act(() => {
      result.current.setLedgerSearch("a".repeat(140));
    });
    assert.equal(result.current.ledgerSearch.length, 100);
    act(() => {
      result.current.setLedgerSearch("");
    });

    // 3. Filtro restritivo no Extrato que retorna 0 linhas NÃO contamina `recentEntries` da Visão Geral e sincroniza URL
    act(() => {
      result.current.setLedgerDirectionFilter("debit");
    });
    assert.equal(currentSearchParams.get("dir"), "debit");
    await waitFor(() => {
      assert.equal(result.current.filteredLedgerEntries.length, 0);
    });
    assert.equal(result.current.recentEntries.length, 1);
    assert.equal(result.current.recentEntries[0]?.id, "e-2-club-1");

    // 4. Erro de filtro subsequente preserva clubLedger e popula ledgerFilterError inline
    failFilteredRequest = true;
    act(() => {
      result.current.setLedgerDirectionFilter("credit");
    });
    await waitFor(() => {
      assert.equal(result.current.ledgerFilterErrorCode, "VALIDATION_ERROR");
    });
    assert.equal(result.current.ledgerError, null);
    assert.notEqual(result.current.financeState, null);

    // 5. Reset limpa erro de filtro e parâmetros na URL
    failFilteredRequest = false;
    act(() => {
      result.current.resetLedgerFilters();
    });
    assert.equal(result.current.ledgerFilterError, null);
    assert.equal(currentSearchParams.get("dir"), null);
    await waitFor(() => {
      assert.equal(result.current.isLoadingLedger, false);
      assert.equal(result.current.filteredLedgerEntries.length, 1);
    });
  });
});
