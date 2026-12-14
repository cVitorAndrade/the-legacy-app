import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { api } from "./api";
import {
  billPayrollRoundClient,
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

function makeAxiosError(status: number, data: Record<string, unknown>) {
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
  it("FIN-AUT-01 & contratos-de-api: mapeia códigos estáveis em pt-BR e nunca vaza message cru em erros 5xx ou desconhecidos", () => {
    const cases: Array<[string, number, string]> = [
      ["FINANCE_ACCOUNT_NOT_FOUND", 404, "Conta financeira"],
      ["ECONOMY_DISABLED", 422, "economia desta federação está desativada"],
      ["ECONOMY_FROZEN", 422, "congelada"],
      ["MANUAL_ADJUSTMENT_DISABLED", 422, "desabilitados"],
      ["NEGATIVE_LIMIT_EXCEEDED", 422, "piso de saldo negativo"],
      ["INSUFFICIENT_AVAILABLE_BALANCE", 422, "Saldo disponível insuficiente"],
      ["INSUFFICIENT_ESCROW_RESERVED", 422, "escrow insuficiente"],
      ["ENTRY_NOT_FOUND", 404, "não encontrado"],
      ["ENTRY_NOT_REVERSIBLE", 422, "não podem ser estornados"],
      ["ALREADY_REVERSED", 409, "já possui um estorno"],
      ["IDEMPOTENCY_KEY_CONFLICT", 409, "chave de idempotência"],
      ["FINANCE_VISIBILITY_RESTRICTED", 403, "restringe o extrato"],
      ["PAYROLL_ALREADY_BILLED", 409, "já foi cobrada"],
      ["SALARIES_DISABLED", 422, "desativados"],
      ["INVALID_TRANSFER_CLUBS", 422, "distintos"],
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

  it("encaminha rotas codificadas, query params e cabeçalho Idempotency-Key nos 6 clientes HTTP", async () => {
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
      await getClubFinanceLedgerClient("fed/1", "club/2", {
        seasonId: "season-2",
        limit: 50,
        cursorSequence: 120,
      });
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
        clubId: "club/2",
        idempotencyKey: "idem-pay-001",
      });
      await reconcileClubAccountClient("fed/1", "club/2", { repair: true });
    } finally {
      (api as unknown as { get: typeof api.get }).get = origGet;
      (api as unknown as { post: typeof api.post }).post = origPost;
    }

    assert.equal(calls.length, 6);
    assert.equal(calls[0]?.url, "/federations/fed%2F1/finances");
    assert.deepEqual(calls[0]?.config, { params: { seasonId: "season-2" } });

    assert.equal(calls[1]?.url, "/federations/fed%2F1/finances/clubs/club%2F2");
    assert.deepEqual(calls[1]?.config, {
      params: { seasonId: "season-2", limit: 50, cursorSequence: 120 },
    });

    assert.equal(
      calls[2]?.url,
      "/federations/fed%2F1/finances/clubs/club%2F2/adjustments",
    );
    assert.deepEqual(calls[2]?.config, {
      headers: { "Idempotency-Key": "idem-adj-001" },
    });

    assert.equal(
      calls[3]?.url,
      "/federations/fed%2F1/finances/clubs/club%2F2/entries/entry%2F9/reverse",
    );
    assert.deepEqual(calls[3]?.config, {
      headers: { "Idempotency-Key": "idem-rev-001" },
    });

    assert.equal(
      calls[4]?.url,
      "/federations/fed%2F1/finances/payroll/bill-round",
    );
    assert.deepEqual(calls[4]?.config, {
      headers: { "Idempotency-Key": "idem-pay-001" },
    });

    assert.equal(
      calls[5]?.url,
      "/federations/fed%2F1/finances/clubs/club%2F2/reconcile",
    );
    assert.deepEqual(calls[5]?.body, { repair: true });
  });

  it("FIN-LED-05 & FIN-LED-08: projeta resposta da API mantendo ordem crescente, estornos e topEarners", () => {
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
      policy: {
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
        negativeBalanceRoundFineEnabled: false,
        negativeBalanceRoundFineAmount: 0,
        salariesEnabled: true,
        salaryBillingCycle: "per_closed_round",
        loanSalaryPayer: "receiving_club",
        ovrSalaryTiers: [],
        salaryCapEnabled: true,
        salaryCapAmount: 2_500_000,
        salaryCapExceedAction: "fine",
        salaryCapFineAmount: 500_000,
        salaryCapPointsDeduction: 0,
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
        marketPurchaseTaxEnabled: false,
        marketPurchaseTaxPct: 0,
        playerReleaseRefundMode: "none",
        playerReleaseRefundPct: 0,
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
        currentRoundNumber: 1,
        version: 3,
        updatedAtIso: "2026-12-14T10:00:00.000Z",
      },
      summary: {
        availableBalance: 100_000_000,
        escrowReserved: 0,
        accountingBalance: 100_000_000,
        maxBidPower: 100_000_000,
        openingBalance: 100_000_000,
        totalOperationalCredits: 10_000_000,
        totalOperationalDebits: 10_000_000,
        netSeasonFlow: 0,
        entriesCount: 3,
        reversalsCount: 1,
        integrityVerified: true,
        ledgerChecksum: "LGCY-ABCDEF12",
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
            roundSalary: 250_000,
            seasonSalary: 3_500_000,
            remainingSeasonSalary: 3_250_000,
            payrollSharePercent: 100,
            marketValue: 25_000_000,
            contractOrigin: "draft",
            isOnLoan: false,
            loanFromClubId: null,
            tierLabel: "OVR 90–99",
          },
        ],
        totalPlayersCount: 1,
        totalRoundSalary: 250_000,
        totalSeasonSalary: 3_500_000,
        remainingSeasonSalary: 3_250_000,
        salaryCapAmount: 2_500_000,
        salaryCapUsagePercent: 10,
        salaryCapHeadroom: 2_250_000,
        isOverSalaryCap: false,
        payrollCoverageRounds: 400,
        totalMarketValue: 25_000_000,
        sectorBreakdown: [],
        topEarners: [
          {
            playerId: "p-1",
            shirtNumber: 10,
            name: "Del Piero",
            position: "SS",
            positionCategory: "FWD",
            overall: 92,
            age: 31,
            roundSalary: 250_000,
            seasonSalary: 3_500_000,
            remainingSeasonSalary: 3_250_000,
            payrollSharePercent: 100,
            marketValue: 25_000_000,
            contractOrigin: "draft",
            isOnLoan: false,
            loanFromClubId: null,
            tierLabel: "OVR 90–99",
          },
        ],
      },
      auditLogs: [],
    };

    const state = mapApiLedgerToClubFinanceState(apiResponse);
    assert.deepEqual(
      state.entries.map((e) => e.sequence),
      [1, 2, 3],
    );

    const summary = mapApiLedgerToBalanceSummary(apiResponse);
    assert.equal(summary.reversedEntryIds.has("e-2"), true);
    assert.equal(summary.runningBalanceById.get("e-2"), 90_000_000);
    assert.equal(summary.runningBalanceById.get("e-3"), 100_000_000);

    const payroll = mapApiPayrollToClubPayrollSummary(apiResponse.payroll);
    assert.equal(payroll.topEarners[0]?.playerId, "p-1");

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
        canInspect: false,
        accountingBalance: null,
        availableBalance: null,
        escrowReserved: null,
        estimatedRoundPayroll: null,
        transferMargin: null,
        salaryCapUsagePercent: null,
        averageOvr: 82,
        squadCount: 18,
        currentRoundNumber: 1,
        standingPosition: null,
      },
    ]);
    assert.equal(leagueRows[0]?.isMasked, true);
    assert.equal(leagueRows[0]?.accountingBalance, null);
    assert.equal(leagueRows[0]?.canInspect, false);
  });
});
