import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { api } from "./api";
import {
  billPayrollRoundClient,
  exportClubFinanceLedgerCsvClient,
  extractFinanceApiError,
  getClubFinanceLedgerClient,
  getFederationFinancesOverviewClient,
  mapApiLedgerToBalanceSummary,
  mapApiLedgerToClubFinanceState,
  mapApiOverviewClubsToLeagueRows,
  mapApiPayrollToClubPayrollSummary,
  mapFinanceApiErrorMessage,
  postAdminAdjustmentClient,
  reconcileClubAccountClient,
  reverseLedgerEntryClient,
  type ClubFinanceLedgerApiResponse,
} from "./finances.api";

function makeAxiosError(status: number, data: Record<string, unknown> | string) {
  return new AxiosError(
    "Request failed",
    "ERR_BAD_REQUEST",
    undefined,
    undefined,
    {
      status,
      statusText: "Error",
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
      data,
    },
  );
}

describe("finances.api", () => {
  it("FIN-AUT-01 & contratos-de-api: mapeia códigos estáveis em pt-BR (incluindo 5B) e nunca vaza message cru em erros 5xx ou desconhecidos", () => {
    const cases: Array<[string, number, string]> = [
      ["FINANCE_ACCOUNT_NOT_FOUND", 404, "Conta financeira"],
      ["FINANCE_SEASON_NOT_FOUND", 404, "temporada"],
      ["FINANCE_SEASON_NOT_ACTIVE", 422, "temporada esteja em andamento"],
      ["ECONOMY_DISABLED", 422, "economia desta federação está desativada"],
      ["ECONOMY_FROZEN", 422, "congelada"],
      ["MANUAL_ADJUSTMENT_DISABLED", 422, "desabilitados"],
      ["NEGATIVE_LIMIT_EXCEEDED", 422, "piso de saldo negativo"],
      ["INSUFFICIENT_AVAILABLE_BALANCE", 422, "Saldo disponível insuficiente"],
      ["INSUFFICIENT_ESCROW_RESERVED", 422, "escrow insuficiente"],
      ["MONETARY_RANGE_OVERFLOW", 422, "limite monetário seguro"],
      ["ENTRY_NOT_FOUND", 404, "não encontrado"],
      ["ENTRY_NOT_REVERSIBLE", 422, "não permite estorno manual"],
      ["ALREADY_REVERSED", 409, "já possui um estorno"],
      ["IDEMPOTENCY_KEY_CONFLICT", 409, "chave de idempotência"],
      ["LEDGER_SEQUENCE_CONFLICT", 409, "Conflito concorrente"],
      ["ACCOUNT_VERSION_CONFLICT", 409, "atualizada concorrentemente"],
      ["FINANCE_VISIBILITY_RESTRICTED", 403, "owner/admin"],
      ["PAYROLL_ALREADY_BILLED", 409, "já foi cobrada"],
      ["SALARIES_DISABLED", 422, "desativados"],
      ["INVALID_DIRECTION", 422, "direção selecionada"],
      ["INVALID_DIVISION_SCOPE", 422, "Divisão inválida"],
      ["INVALID_TRANSFER_CLUBS", 422, "distintos"],
      ["VALIDATION_ERROR", 400, "Verifique os campos"],
      ["RATE_LIMIT_EXCEEDED", 429, "Muitas requisições"],
      ["INSUFFICIENT_FEDERATION_ROLE", 403, "owner/admin"],
    ];

    for (const [code, status, expectedSubstring] of cases) {
      const err = extractFinanceApiError(
        makeAxiosError(status, { code, message: "raw backend stack" }),
        "Erro padrão",
      );
      assert.equal(err.statusCode, status);
      assert.equal(err.code, code);
      assert.match(
        err.message.toLowerCase(),
        new RegExp(expectedSubstring.toLowerCase()),
      );
    }

    // Resposta JSON serializada como string (caso do export.csv com responseType: 'text')
    const stringified403 = extractFinanceApiError(
      makeAxiosError(
        403,
        JSON.stringify({
          code: "FINANCE_VISIBILITY_RESTRICTED",
          message: "raw message",
        }),
      ),
      "Erro padrão",
    );
    assert.equal(stringified403.statusCode, 403);
    assert.equal(stringified403.code, "FINANCE_VISIBILITY_RESTRICTED");
    assert.match(stringified403.message, /owner\/admin/i);

    const malformedString400 = extractFinanceApiError(
      makeAxiosError(400, "not-json-payload"),
      "Erro amigável fallback",
    );
    assert.equal(malformedString400.code, null);
    assert.equal(malformedString400.message, "Erro amigável fallback");

    // Erro 500 ou código desconhecido nunca vaza payload.message cru
    const server500 = extractFinanceApiError(
      makeAxiosError(500, {
        code: "INTERNAL_SERVER_ERROR",
        message: "PG relation error leaked",
      }),
      "Erro genérico amigável",
    );
    assert.equal(server500.statusCode, 500);
    assert.equal(server500.code, null);
    assert.equal(server500.message, "Erro genérico amigável");

    const unknown400 = extractFinanceApiError(
      makeAxiosError(400, {
        message: "amount must be an integer number",
      }),
      "Erro genérico amigável",
    );
    assert.equal(unknown400.code, null);
    assert.equal(unknown400.message, "Erro genérico amigável");

    assert.equal(
      mapFinanceApiErrorMessage("UNKNOWN_CODE", "Erro padrão"),
      "Erro padrão",
    );
  });

  it("A15-07 / A15-17 / FIN-SAL-01: encaminha rotas codificadas, filtros server-side, divisionCompetitionId, export.csv com BOM e Idempotency-Key nos 7 clientes HTTP", async () => {
    const calls: Array<{
      method: "get" | "post";
      url: string;
      body?: unknown;
      config?: unknown;
    }> = [];
    const origGet = api.get.bind(api);
    const origPost = api.post.bind(api);

    (api as unknown as { get: typeof api.get }).get = (async (
      url: string,
      config?: unknown,
    ) => {
      calls.push({ method: "get", url, config });
      if (url.endsWith("/export.csv")) {
        return {
          data: "Sequencia,Valor\n1,100",
          headers: {
            "content-disposition": 'attachment; filename="ledger-juventus.csv"',
            "x-export-truncated": "true",
          },
        };
      }
      return { data: { ok: true } };
    }) as typeof api.get;
    (api as unknown as { post: typeof api.post }).post = (async (
      url: string,
      body?: unknown,
      config?: unknown,
    ) => {
      calls.push({ method: "post", url, body, config });
      return { data: { ok: true } };
    }) as typeof api.post;

    try {
      await getFederationFinancesOverviewClient("fed/1", "season-2");
      const overlongSearch = `  ${"x".repeat(140)}  `;
      await getClubFinanceLedgerClient("fed/1", "club/2", {
        seasonId: "season-2",
        direction: "debit",
        group: "salaries",
        roundNumber: 4,
        search: overlongSearch,
        limit: 50,
        cursorSequence: 120,
      });
      const csvExport = await exportClubFinanceLedgerCsvClient(
        "fed/1",
        "club/2",
        {
          seasonId: "season-2",
          direction: "debit",
          group: "salaries",
          roundNumber: 4,
          search: "folha",
        },
      );
      await postAdminAdjustmentClient("fed/1", "club/2", {
        direction: "credit",
        category: "admin_adjustment",
        amount: 500_000,
        description: "Premiação extra",
        idempotencyKey: "idem-adj-001",
      });
      await reverseLedgerEntryClient("fed/1", "club/2", "entry/9", {
        reason: "Estorno aprovado",
        idempotencyKey: "idem-rev-001",
      });
      await billPayrollRoundClient("fed/1", {
        roundNumber: 3,
        divisionCompetitionId: "div-a",
        idempotencyKey: "idem-pay-001",
      });
      await reconcileClubAccountClient("fed/1", "club/2", { repair: true });

      assert.equal(csvExport.filename, "ledger-juventus.csv");
      assert.equal(csvExport.truncated, true);
      assert.equal(csvExport.csvContent.startsWith("\uFEFF"), true);
    } finally {
      (api as unknown as { get: typeof api.get }).get = origGet;
      (api as unknown as { post: typeof api.post }).post = origPost;
    }

    assert.equal(calls.length, 7);
    assert.equal(calls[0]?.url, "/federations/fed%2F1/finances");
    assert.deepEqual(calls[0]?.config, { params: { seasonId: "season-2" } });

    assert.equal(calls[1]?.url, "/federations/fed%2F1/finances/clubs/club%2F2");
    assert.deepEqual(calls[1]?.config, {
      params: {
        seasonId: "season-2",
        direction: "debit",
        group: "salaries",
        roundNumber: 4,
        search: "x".repeat(100),
        limit: 50,
        cursorSequence: 120,
      },
    });

    assert.equal(
      calls[2]?.url,
      "/federations/fed%2F1/finances/clubs/club%2F2/export.csv",
    );
    assert.deepEqual(calls[2]?.config, {
      params: {
        seasonId: "season-2",
        direction: "debit",
        group: "salaries",
        roundNumber: 4,
        search: "folha",
      },
      responseType: "text",
      headers: { Accept: "text/csv" },
    });

    assert.equal(
      calls[3]?.url,
      "/federations/fed%2F1/finances/clubs/club%2F2/adjustments",
    );
    assert.deepEqual(calls[3]?.config, {
      headers: { "Idempotency-Key": "idem-adj-001" },
    });

    assert.equal(
      calls[4]?.url,
      "/federations/fed%2F1/finances/clubs/club%2F2/entries/entry%2F9/reverse",
    );
    assert.deepEqual(calls[4]?.config, {
      headers: { "Idempotency-Key": "idem-rev-001" },
    });

    assert.equal(
      calls[5]?.url,
      "/federations/fed%2F1/finances/payroll/bill-round",
    );
    assert.deepEqual(calls[5]?.body, {
      roundNumber: 3,
      divisionCompetitionId: "div-a",
      idempotencyKey: "idem-pay-001",
    });
    assert.deepEqual(calls[5]?.config, {
      headers: { "Idempotency-Key": "idem-pay-001" },
    });

    assert.equal(
      calls[6]?.url,
      "/federations/fed%2F1/finances/clubs/club%2F2/reconcile",
    );
    assert.deepEqual(calls[6]?.body, { repair: true });
  });

  it("FIN-LED-05 / FIN-VAL-01 / FIN-SAL-01 (T03-02): projeta resposta 5B mantendo ordem crescente, carryOverBalance, contrato vigente + projeção, isLoanedOut e resolvedMarketValue nulo", () => {
    const apiResponse: ClubFinanceLedgerApiResponse = {
      club: {
        id: "club-1",
        name: "Juventus",
        abbreviation: "JUV",
        logoUrl: "",
        divisionId: "div-1",
        divisionName: "Série A",
        divisionLevel: 1,
        isEconomyFrozen: false,
        managerName: "Alex",
        managerUsername: "alex",
      },
      isRosterMasked: false,
      participatedInSeason: true,
      seasonRoundNumber: 2,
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
        loanSalaryPayer: "origin_club",
        ovrSalaryTiers: [],
        salaryCapEnabled: false,
        salaryCapAmount: 0,
        resolvedSalaryCapAmount: null,
        salaryCapExceedAction: "fine",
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
        totalSeasonRounds: 14,
      },
      account: {
        id: "acc-1",
        federationId: "fed-1",
        clubId: "club-1",
        accountingBalance: 100_000_000,
        availableBalance: 100_000_000,
        escrowReserved: 0,
        maxBidPower: 100_000_000,
        lastSequence: 3,
        currentRoundNumber: 2,
        version: 3,
        updatedAtIso: "2026-12-14T10:00:00.000Z",
      },
      summary: {
        availableBalance: 100_000_000,
        escrowReserved: 0,
        accountingBalance: 100_000_000,
        maxBidPower: 100_000_000,
        openingBalance: 100_000_000,
        carryOverBalance: 12_000_000,
        totalOperationalCredits: 10_000_000,
        totalOperationalDebits: 10_000_000,
        netSeasonFlow: 0,
        entriesCount: 3,
        reversalsCount: 1,
        integrityVerified: true,
        ledgerChecksum: "LGCY-ABCDEF1234567890",
      },
      entries: [
        {
          id: "e-3",
          federationId: "fed-1",
          clubId: "club-1",
          seasonId: "season-1",
          sequence: 3,
          direction: "credit",
          amount: 10_000_000,
          signedAmount: 10_000_000,
          escrowDelta: 0,
          runningBalance: 100_000_000,
          category: "reversal",
          description: "Estorno multa",
          causeRef: "reversal:e-2",
          counterpartyLabel: "Tesouraria",
          actorUserId: "u-1",
          actorName: "Alex",
          actorRole: "owner",
          idempotencyKey: "k-3",
          reversedEntryId: "e-2",
          isReversed: false,
          roundNumber: 1,
          createdAtIso: "2026-12-14T10:05:00.000Z",
          metadata: {},
        },
        {
          id: "e-2",
          federationId: "fed-1",
          clubId: "club-1",
          seasonId: "season-1",
          sequence: 2,
          direction: "debit",
          amount: 10_000_000,
          signedAmount: -10_000_000,
          escrowDelta: 0,
          runningBalance: 90_000_000,
          category: "fine",
          description: "Multa",
          causeRef: "fine:1",
          counterpartyLabel: "Tesouraria",
          actorUserId: "u-1",
          actorName: "Alex",
          actorRole: "owner",
          idempotencyKey: "k-2",
          reversedEntryId: null,
          isReversed: true,
          roundNumber: 1,
          createdAtIso: "2026-12-14T10:00:00.000Z",
          metadata: {},
        },
        {
          id: "e-1",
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
          description: "Abertura T1",
          causeRef: "opening:1",
          counterpartyLabel: "Tesouraria",
          actorUserId: null,
          actorName: "Sistema",
          actorRole: "system",
          idempotencyKey: "k-1",
          reversedEntryId: null,
          isReversed: false,
          roundNumber: 0,
          createdAtIso: "2026-12-14T09:00:00.000Z",
          metadata: {},
        },
      ],
      totalFilteredCount: 3,
      nextCursorSequence: null,
      categoryBreakdown: [],
      cashflowTimeline: [],
      payroll: {
        players: [
          {
            playerId: "p-1",
            shirtNumber: 10,
            name: "Del Piero",
            position: "SS",
            positionCategory: "FWD",
            overall: 92,
            age: 31,
            roundSalary: 150_000,
            seasonSalary: 2_100_000,
            remainingSeasonSalary: 1_800_000,
            payrollSharePercent: 100,
            marketValue: 0,
            resolvedMarketValue: null,
            contractOrigin: "draft",
            isOnLoan: false,
            isLoanedOut: true,
            loanFromClubId: "club-1",
            tierLabel: "OVR 85–89",
            contractTierLabel: "OVR 85–89",
            projectedNextSeasonSalary: 250_000,
            projectedTierLabel: "OVR 90–99",
            hasRenewalSalaryChange: true,
          },
        ],
        totalPlayersCount: 1,
        totalRoundSalary: 150_000,
        totalSeasonSalary: 2_100_000,
        remainingSeasonSalary: 1_800_000,
        salaryCapAmount: 0,
        resolvedSalaryCapAmount: null,
        salaryCapUsagePercent: 0,
        salaryCapHeadroom: 0,
        resolvedSalaryCapHeadroom: null,
        isOverSalaryCap: false,
        payrollCoverageRounds: 666,
        totalMarketValue: 0,
        resolvedTotalMarketValue: null,
        marketValueBasis: "disabled",
        sectorBreakdown: [],
        topEarners: [],
      },
      auditLogs: [],
    };

    const state = mapApiLedgerToClubFinanceState(apiResponse);
    assert.deepEqual(
      state.entries.map((e) => e.sequence),
      [1, 2, 3],
    );
    assert.equal(state.currentRoundNumber, 2);

    const summary = mapApiLedgerToBalanceSummary(apiResponse);
    assert.equal(summary.carryOverBalance, 12_000_000);
    assert.equal(summary.reversedEntryIds.has("e-2"), true);
    assert.equal(summary.runningBalanceById.get("e-2"), 90_000_000);
    assert.equal(summary.runningBalanceById.get("e-3"), 100_000_000);

    const payroll = mapApiPayrollToClubPayrollSummary(apiResponse.payroll);
    assert.equal(payroll.resolvedSalaryCapAmount, null);
    assert.equal(payroll.resolvedTotalMarketValue, null);
    assert.equal(payroll.marketValueBasis, "disabled");

    const ovrRefPayroll = mapApiPayrollToClubPayrollSummary({
      ...apiResponse.payroll,
      totalMarketValue: 25_000_000,
      resolvedTotalMarketValue: 25_000_000,
      marketValueBasis: "ovr_reference",
    });
    assert.equal(ovrRefPayroll.marketValueBasis, "ovr_reference");
    assert.equal(ovrRefPayroll.resolvedTotalMarketValue, 25_000_000);
    assert.equal(payroll.topEarners[0]?.playerId, "p-1");
    assert.equal(payroll.players[0]?.resolvedMarketValue, null);
    assert.equal(payroll.players[0]?.isLoanedOut, true);
    assert.equal(payroll.players[0]?.contractTierLabel, "OVR 85–89");
    assert.equal(payroll.players[0]?.projectedTierLabel, "OVR 90–99");
    assert.equal(payroll.players[0]?.hasRenewalSalaryChange, true);

    const leagueRows = mapApiOverviewClubsToLeagueRows([
      {
        clubId: "club-2",
        clubName: "Milan",
        abbreviation: "MIL",
        logoUrl: "",
        divisionId: "div-1",
        divisionName: "Série A",
        divisionLevel: 1,
        managerName: "Rival",
        managerUsername: "rival",
        isCurrentUserClub: false,
        isEconomyFrozen: false,
        isMasked: true,
        isRosterMasked: true,
        canInspect: false,
        accountingBalance: null,
        availableBalance: null,
        escrowReserved: null,
        estimatedRoundPayroll: null,
        transferMargin: null,
        salaryCapUsagePercent: null,
        averageOvr: null,
        squadCount: 0,
        currentRoundNumber: 1,
        standingPosition: null,
      },
    ]);
    assert.equal(leagueRows[0]?.isMasked, true);
    assert.equal(leagueRows[0]?.isRosterMasked, true);
    assert.equal(leagueRows[0]?.accountingBalance, null);
    assert.equal(leagueRows[0]?.canInspect, false);
  });
});
