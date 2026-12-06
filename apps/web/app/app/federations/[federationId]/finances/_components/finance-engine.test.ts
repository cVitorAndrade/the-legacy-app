import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCatalogOnboardingScenarioById } from "../../onboarding/_components/onboarding-mock-data";
import { buildClubSquadRoster } from "../../squad/_components/squad-engine";
import {
  buildFederationFinancePolicy,
  buildInitialClubFinanceState,
  buildLeagueFinanceStandings,
  buildRoundSettlementPreview,
  computeCashflowTimeline,
  computeCategoryBreakdown,
  computeClubPayrollSummary,
  computeLedgerBalances,
  exportLedgerToCsv,
  postAdminAdjustment,
  reverseLedgerEntry,
  settleNextFinancialRound,
  simulateTransferImpact,
  type ClubFinanceState,
  type FederationFinancePolicy,
  type FinanceActor,
  type FinancialLedgerEntry,
} from "./finance-engine";

const NOW_ISO = "2026-12-04T19:00:00.000Z";

function getFinanceContext(federationId: string) {
  const scenario = getCatalogOnboardingScenarioById(federationId);
  assert.ok(scenario, `Expected catalog scenario ${federationId}`);
  const club =
    scenario.clubs.find((c) => c.id === scenario.initialMemberClubId) ??
    scenario.clubs[0];
  assert.ok(club, `Expected club for scenario ${federationId}`);

  const policy = buildFederationFinancePolicy({ scenario, club });
  const roster = buildClubSquadRoster({
    club,
    federationId: scenario.federationId,
  });
  const state = buildInitialClubFinanceState({
    federationId: scenario.federationId,
    club,
    policy,
    squadPlayers: roster,
    allClubs: scenario.clubs,
  });

  const adminActor: FinanceActor = {
    federationId: scenario.federationId,
    clubId: club.id,
    displayName: "Comissário Teste",
    role: "owner",
  };
  const memberActor: FinanceActor = {
    federationId: scenario.federationId,
    clubId: club.id,
    displayName: "Técnico Teste",
    role: "member",
  };

  return { scenario, club, policy, roster, state, adminActor, memberActor };
}

describe("finance-engine", () => {
  it("enforces fundamental ledger invariants and initial club.budget calibration across Fed 5 (Juventus), Fed 3 (Arsenal) and Fed 2 (Copa Elitária X1)", () => {
    const scenarios = [
      { federationId: "5", expectedClubId: "juv", expectedEconomyEnabled: true },
      { federationId: "3", expectedClubId: "ars", expectedEconomyEnabled: true },
      { federationId: "2", expectedClubId: null, expectedEconomyEnabled: false },
    ] as const;

    for (const item of scenarios) {
      const { scenario, club, policy, roster, state } = getFinanceContext(
        item.federationId,
      );

      if (item.expectedClubId) {
        assert.equal(club.id, item.expectedClubId);
      }
      assert.equal(policy.economyEnabled, item.expectedEconomyEnabled);

      const rebuilt = buildInitialClubFinanceState({
        federationId: scenario.federationId,
        club,
        policy,
        squadPlayers: roster,
        allClubs: scenario.clubs,
      });
      assert.deepEqual(state, rebuilt);

      const sumSigned = state.entries.reduce((acc, e) => acc + e.signedAmount, 0);
      const sumEscrow = state.entries.reduce((acc, e) => acc + e.escrowDelta, 0);
      const balances = computeLedgerBalances(state.entries, policy);

      assert.equal(balances.integrityVerified, true);
      assert.equal(balances.availableBalance, sumSigned);
      assert.equal(balances.escrowReserved, sumEscrow);
      assert.equal(
        balances.accountingBalance,
        balances.availableBalance + balances.escrowReserved,
      );
      assert.equal(balances.accountingBalance, Math.trunc(club.budget));

      for (const entry of state.entries) {
        assert.equal(Number.isInteger(entry.amount), true);
        assert.equal(Number.isInteger(entry.signedAmount), true);
        assert.equal(Number.isInteger(entry.escrowDelta), true);
        assert.ok(entry.amount > 0);
      }

      if (item.federationId === "5") {
        assert.ok(
          balances.escrowReserved > 0,
          "Fed 5 Juventus should have active escrow reserve",
        );
      }
      if (item.federationId === "3") {
        assert.equal(policy.negativeBalanceMode, "allow_up_to_limit");
        assert.equal(
          balances.maxBidPower,
          balances.availableBalance + policy.negativeBalanceLimit,
        );
      }
      if (item.federationId === "2") {
        assert.ok(policy.disabledReason);
        assert.equal(state.entries.length, 1);
        assert.equal(state.entries[0]!.category, "opening_balance");
        assert.equal(balances.escrowReserved, 0);
        assert.equal(balances.availableBalance, Math.trunc(club.budget));
      }
    }
  });

  it("guarantees idempotency on postAdminAdjustment, reverseLedgerEntry and settleNextFinancialRound without duplicating entries", () => {
    const { policy, roster, state, adminActor } = getFinanceContext("5");

    const adj1 = postAdminAdjustment({
      state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      direction: "credit",
      category: "admin_adjustment",
      amount: 2_000_000,
      description: "Premiação especial de fair play",
      causeRef: "admin:fair-play-01",
      idempotencyKey: "adj-idemp-key-001",
      nowIso: NOW_ISO,
    });
    assert.equal(adj1.ok, true);
    if (!adj1.ok) return;
    assert.equal(adj1.idempotentHit, false);
    assert.equal(adj1.state.entries.length, state.entries.length + 1);

    const adj2 = postAdminAdjustment({
      state: adj1.state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      direction: "credit",
      category: "admin_adjustment",
      amount: 2_000_000,
      description: "Premiação especial de fair play",
      causeRef: "admin:fair-play-01",
      idempotencyKey: "adj-idemp-key-001",
      nowIso: NOW_ISO,
    });
    assert.equal(adj2.ok, true);
    if (!adj2.ok) return;
    assert.equal(adj2.idempotentHit, true);
    assert.equal(adj2.state.entries.length, adj1.state.entries.length);
    assert.deepEqual(adj2.postedEntryIds, adj1.postedEntryIds);

    const targetId = adj1.postedEntryIds[0]!;
    const rev1 = reverseLedgerEntry({
      state: adj1.state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: targetId,
      reason: "Correção de lançamento em duplicidade",
      idempotencyKey: "rev-idemp-key-001",
      nowIso: NOW_ISO,
    });
    assert.equal(rev1.ok, true);
    if (!rev1.ok) return;
    assert.equal(rev1.idempotentHit, false);

    const rev2 = reverseLedgerEntry({
      state: rev1.state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: targetId,
      reason: "Correção de lançamento em duplicidade",
      idempotencyKey: "rev-idemp-key-001",
      nowIso: NOW_ISO,
    });
    assert.equal(rev2.ok, true);
    if (!rev2.ok) return;
    assert.equal(rev2.idempotentHit, true);
    assert.equal(rev2.state.entries.length, rev1.state.entries.length);
    assert.deepEqual(rev2.postedEntryIds, rev1.postedEntryIds);

    const balances = computeLedgerBalances(state.entries, policy);
    const payroll = computeClubPayrollSummary({
      players: roster,
      policy,
      currentRoundNumber: state.currentRoundNumber,
      availableBalance: balances.availableBalance,
    });

    const settled1 = settleNextFinancialRound({
      state,
      actor: adminActor,
      policy,
      payroll,
      isEconomyFrozen: false,
      outcome: "win",
      goalsFor: 2,
      goalsAgainst: 0,
      opponentName: "AC Milan",
      nowIso: NOW_ISO,
    });
    assert.equal(settled1.ok, true);
    if (!settled1.ok) return;
    assert.equal(settled1.idempotentHit, false);

    const staleRetryState: ClubFinanceState = {
      ...settled1.state,
      currentRoundNumber: state.currentRoundNumber,
    };
    const settled2 = settleNextFinancialRound({
      state: staleRetryState,
      actor: adminActor,
      policy,
      payroll,
      isEconomyFrozen: false,
      outcome: "win",
      goalsFor: 2,
      goalsAgainst: 0,
      opponentName: "AC Milan",
      nowIso: NOW_ISO,
    });
    assert.equal(settled2.ok, true);
    if (!settled2.ok) return;
    assert.equal(settled2.idempotentHit, true);
    assert.equal(settled2.state.entries.length, staleRetryState.entries.length);
    assert.deepEqual(settled2.postedEntryIds, []);
  });

  it("enforces append-only reversals, restores exact balances (including escrow_hold), keeps escrow reversals out of operational cashflow, and blocks double/non-reversible/already-released escrow reversals", () => {
    const { policy, state, adminActor } = getFinanceContext("5");
    const beforeAdjBalances = computeLedgerBalances(state.entries, policy);

    const adjRes = postAdminAdjustment({
      state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      direction: "debit",
      category: "admin_adjustment",
      amount: 3_500_000,
      description: "Débito administrativo provisório",
      causeRef: "admin:debit-temp",
      idempotencyKey: "adj-debit-temp-001",
      nowIso: NOW_ISO,
    });
    assert.equal(adjRes.ok, true);
    if (!adjRes.ok) return;

    const adjStateSnapshot = structuredClone(adjRes.state);
    const originalEntry = adjRes.state.entries[adjRes.state.entries.length - 1]!;
    const originalEntrySnapshot = structuredClone(originalEntry);

    const revRes = reverseLedgerEntry({
      state: adjRes.state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: originalEntry.id,
      reason: "Estorno de débito lançado por engano",
      idempotencyKey: "rev-debit-temp-001",
      nowIso: NOW_ISO,
    });
    assert.equal(revRes.ok, true);
    if (!revRes.ok) return;

    assert.deepEqual(adjRes.state, adjStateSnapshot);
    assert.deepEqual(
      revRes.state.entries.find((e) => e.id === originalEntry.id),
      originalEntrySnapshot,
    );

    const afterRevBalances = computeLedgerBalances(revRes.state.entries, policy);
    assert.equal(afterRevBalances.availableBalance, beforeAdjBalances.availableBalance);
    assert.equal(afterRevBalances.escrowReserved, beforeAdjBalances.escrowReserved);
    assert.equal(afterRevBalances.accountingBalance, beforeAdjBalances.accountingBalance);
    assert.equal(afterRevBalances.integrityVerified, true);

    const doubleRev = reverseLedgerEntry({
      state: revRes.state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: originalEntry.id,
      reason: "Tentativa de duplo estorno",
      idempotencyKey: "rev-debit-temp-002",
      nowIso: NOW_ISO,
    });
    assert.equal(doubleRev.ok, false);
    if (!doubleRev.ok) assert.equal(doubleRev.code, "ALREADY_REVERSED");

    const openingEntry = state.entries.find(
      (e) => e.category === "opening_balance",
    )!;
    const revOpening = reverseLedgerEntry({
      state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: openingEntry.id,
      reason: "Tentativa inválida de estornar abertura",
      idempotencyKey: "rev-opening-invalid",
      nowIso: NOW_ISO,
    });
    assert.equal(revOpening.ok, false);
    if (!revOpening.ok) assert.equal(revOpening.code, "ENTRY_NOT_REVERSIBLE");

    const revOfRev = reverseLedgerEntry({
      state: revRes.state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: revRes.postedEntryIds[0]!,
      reason: "Tentativa inválida de estornar um estorno",
      idempotencyKey: "rev-of-rev-invalid",
      nowIso: NOW_ISO,
    });
    assert.equal(revOfRev.ok, false);
    if (!revOfRev.ok) assert.equal(revOfRev.code, "ENTRY_NOT_REVERSIBLE");

    // Estorno de escrow_hold restaura saldos sem poluir fluxo operacional
    const escrowEntry = state.entries.find((e) => e.category === "escrow_hold")!;
    assert.ok(escrowEntry);
    const preEscrowBalances = computeLedgerBalances(
      state.entries.slice(0, -1),
      policy,
    );
    const breakdownBeforeEscrowRev = computeCategoryBreakdown(state.entries);
    const timelineBeforeEscrowRev = computeCashflowTimeline(state.entries);

    const revEscrow = reverseLedgerEntry({
      state,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: escrowEntry.id,
      reason: "Lance cancelado pela comissão do leilão",
      idempotencyKey: "rev-escrow-hold-001",
      nowIso: NOW_ISO,
    });
    assert.equal(revEscrow.ok, true);
    if (!revEscrow.ok) return;

    const postEscrowBalances = computeLedgerBalances(
      revEscrow.state.entries,
      policy,
    );
    assert.equal(postEscrowBalances.availableBalance, preEscrowBalances.availableBalance);
    assert.equal(postEscrowBalances.escrowReserved, 0);
    assert.equal(postEscrowBalances.accountingBalance, preEscrowBalances.accountingBalance);
    assert.equal(postEscrowBalances.integrityVerified, true);

    // Estorno de escrow não deve inflar créditos operacionais nem categoria de ajustes
    assert.deepEqual(
      computeCategoryBreakdown(revEscrow.state.entries),
      breakdownBeforeEscrowRev,
    );
    const timelineAfter = computeCashflowTimeline(revEscrow.state.entries);
    const lastBefore = timelineBeforeEscrowRev[timelineBeforeEscrowRev.length - 1]!;
    const lastAfter = timelineAfter[timelineAfter.length - 1]!;
    assert.equal(lastAfter.credits, lastBefore.credits);
    assert.equal(lastAfter.debits, lastBefore.debits);
    assert.equal(lastAfter.availableBalance, lastAfter.accountingBalance);

    // Se escrow_hold já foi liberado via escrow_release, estornar o hold deve ser bloqueado
    const releasedEscrowState: ClubFinanceState = {
      ...state,
      entries: [
        ...state.entries,
        {
          id: `ldg-5-juv-${String(state.entries.length + 1).padStart(4, "0")}`,
          federationId: state.federationId,
          clubId: state.clubId,
          sequence: state.entries.length + 1,
          direction: "credit",
          amount: escrowEntry.amount,
          signedAmount: escrowEntry.amount,
          escrowDelta: -escrowEntry.amount,
          category: "escrow_release",
          description: "Liberação automática de lance superado",
          causeRef: escrowEntry.causeRef,
          counterpartyLabel: escrowEntry.counterpartyLabel,
          actorName: "Servidor de Leilões",
          actorRole: "system",
          idempotencyKey: "release-lot-14",
          reversedEntryId: null,
          roundNumber: state.currentRoundNumber,
          createdAtIso: NOW_ISO,
          metadata: {},
        },
      ],
    };
    const revAlreadyReleased = reverseLedgerEntry({
      state: releasedEscrowState,
      actor: adminActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: escrowEntry.id,
      reason: "Tentativa após liberação",
      idempotencyKey: "rev-after-release",
      nowIso: NOW_ISO,
    });
    assert.equal(revAlreadyReleased.ok, false);
    if (!revAlreadyReleased.ok) {
      assert.equal(revAlreadyReleased.code, "ENTRY_NOT_REVERSIBLE");
    }
  });

  it("enforces domain guards: tenant isolation, roles, frozen/disabled economy, manual adjustment flag, invalid amounts, and negative balance limits", () => {
    const { policy, roster, state, adminActor, memberActor } =
      getFinanceContext("5");
    const balances = computeLedgerBalances(state.entries, policy);
    const payroll = computeClubPayrollSummary({
      players: roster,
      policy,
      currentRoundNumber: state.currentRoundNumber,
      availableBalance: balances.availableBalance,
    });
    const reversibleEntry = state.entries.find(
      (e) => e.category !== "opening_balance" && e.category !== "reversal",
    )!;

    const crossTenantAdmin: FinanceActor = {
      ...adminActor,
      federationId: "999",
    };
    const crossAdj = postAdminAdjustment({
      state,
      actor: crossTenantAdmin,
      policy,
      isEconomyFrozen: false,
      direction: "credit",
      category: "admin_adjustment",
      amount: 100_000,
      description: "Tentativa cross-tenant",
      causeRef: "cross",
      idempotencyKey: "guard-tenant-adj",
      nowIso: NOW_ISO,
    });
    assert.equal(crossAdj.ok, false);
    if (!crossAdj.ok) assert.equal(crossAdj.code, "FORBIDDEN_TENANT");

    const memberAdj = postAdminAdjustment({
      state,
      actor: memberActor,
      policy,
      isEconomyFrozen: false,
      direction: "credit",
      category: "admin_adjustment",
      amount: 100_000,
      description: "Membro não pode ajustar",
      causeRef: "member",
      idempotencyKey: "guard-role-adj",
      nowIso: NOW_ISO,
    });
    assert.equal(memberAdj.ok, false);
    if (!memberAdj.ok) assert.equal(memberAdj.code, "FORBIDDEN_ROLE");

    const memberRev = reverseLedgerEntry({
      state,
      actor: memberActor,
      policy,
      isEconomyFrozen: false,
      targetEntryId: reversibleEntry.id,
      reason: "Membro não pode estornar",
      idempotencyKey: "guard-role-rev",
      nowIso: NOW_ISO,
    });
    assert.equal(memberRev.ok, false);
    if (!memberRev.ok) assert.equal(memberRev.code, "FORBIDDEN_ROLE");

    const frozenSettle = settleNextFinancialRound({
      state,
      actor: adminActor,
      policy,
      payroll,
      isEconomyFrozen: true,
      outcome: "win",
      goalsFor: 1,
      goalsAgainst: 0,
      opponentName: "Roma",
      nowIso: NOW_ISO,
    });
    assert.equal(frozenSettle.ok, false);
    if (!frozenSettle.ok) assert.equal(frozenSettle.code, "ECONOMY_FROZEN");

    const fed2 = getFinanceContext("2");
    const disabledAdj = postAdminAdjustment({
      state: fed2.state,
      actor: fed2.adminActor,
      policy: fed2.policy,
      isEconomyFrozen: false,
      direction: "credit",
      category: "admin_adjustment",
      amount: 100_000,
      description: "Economia desativada",
      causeRef: "disabled",
      idempotencyKey: "guard-disabled-adj",
      nowIso: NOW_ISO,
    });
    assert.equal(disabledAdj.ok, false);
    if (!disabledAdj.ok) assert.equal(disabledAdj.code, "ECONOMY_DISABLED");

    const manualDisabled = postAdminAdjustment({
      state,
      actor: adminActor,
      policy: { ...policy, manualAdminAdjustmentEnabled: false },
      isEconomyFrozen: false,
      direction: "credit",
      category: "admin_adjustment",
      amount: 100_000,
      description: "Ajuste desabilitado na regra",
      causeRef: "manual-off",
      idempotencyKey: "guard-manual-off",
      nowIso: NOW_ISO,
    });
    assert.equal(manualDisabled.ok, false);
    if (!manualDisabled.ok) {
      assert.equal(manualDisabled.code, "MANUAL_ADJUSTMENT_DISABLED");
    }

    for (const invalidAmount of [0, -1, 10.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const badAmount = postAdminAdjustment({
        state,
        actor: adminActor,
        policy,
        isEconomyFrozen: false,
        direction: "credit",
        category: "admin_adjustment",
        amount: invalidAmount,
        description: "Teste de valor inválido",
        causeRef: "bad-amount",
        idempotencyKey: `guard-amount-${String(invalidAmount)}`,
        nowIso: NOW_ISO,
      });
      assert.equal(badAmount.ok, false);
      if (!badAmount.ok) assert.equal(badAmount.code, "INVALID_AMOUNT");
    }

    const overBlockLimit = postAdminAdjustment({
      state,
      actor: adminActor,
      policy: { ...policy, negativeBalanceMode: "block" },
      isEconomyFrozen: false,
      direction: "debit",
      category: "admin_adjustment",
      amount: balances.availableBalance + 1,
      description: "Débito acima do piso zero",
      causeRef: "over-block",
      idempotencyKey: "guard-neg-over-block",
      nowIso: NOW_ISO,
    });
    assert.equal(overBlockLimit.ok, false);
    if (!overBlockLimit.ok) {
      assert.equal(overBlockLimit.code, "NEGATIVE_LIMIT_EXCEEDED");
    }
  });

  it("matches buildRoundSettlementPreview line-by-line in settleNextFinancialRound, applies salary-cap and negative-balance auto fines, and blocks SEASON_COMPLETED", () => {
    const { policy, roster, state, adminActor } = getFinanceContext("5");
    const initialBalances = computeLedgerBalances(state.entries, policy);
    const basePayroll = computeClubPayrollSummary({
      players: roster,
      policy,
      currentRoundNumber: state.currentRoundNumber,
      availableBalance: initialBalances.availableBalance,
    });

    const preview = buildRoundSettlementPreview({
      state,
      policy,
      payroll: basePayroll,
      outcome: "win",
      goalsFor: 3,
      goalsAgainst: 0,
      opponentName: "AC Milan",
    });
    const settled = settleNextFinancialRound({
      state,
      actor: adminActor,
      policy,
      payroll: basePayroll,
      isEconomyFrozen: false,
      outcome: "win",
      goalsFor: 3,
      goalsAgainst: 0,
      opponentName: "AC Milan",
      nowIso: NOW_ISO,
    });
    assert.equal(settled.ok, true);
    if (!settled.ok) return;

    const addedEntries = settled.state.entries.slice(state.entries.length);
    assert.equal(addedEntries.length, preview.lines.length);
    for (let i = 0; i < preview.lines.length; i += 1) {
      assert.equal(addedEntries[i]!.signedAmount, preview.lines[i]!.signedAmount);
      assert.equal(addedEntries[i]!.category, preview.lines[i]!.category);
    }

    const afterBalances = computeLedgerBalances(settled.state.entries, policy);
    assert.equal(afterBalances.availableBalance, preview.projectedAvailableAfter);

    const strictPolicy: FederationFinancePolicy = {
      ...policy,
      salaryCapEnabled: true,
      salaryCapAmount: Math.max(100_000, basePayroll.totalRoundSalary - 100_000),
      salaryCapExceedAction: "fine",
      salaryCapFineAmount: 2_500_000,
      negativeBalanceRoundFineEnabled: true,
      negativeBalanceRoundFineAmount: 1_000_000,
    };

    const drainRes = postAdminAdjustment({
      state,
      actor: adminActor,
      policy: strictPolicy,
      isEconomyFrozen: false,
      direction: "debit",
      category: "fine",
      amount: initialBalances.availableBalance - 500_000,
      description: "Redução de caixa para cenário de estresse",
      causeRef: "stress:drain",
      idempotencyKey: "stress-drain-001",
      nowIso: NOW_ISO,
    });
    assert.equal(drainRes.ok, true);
    if (!drainRes.ok) return;

    const overCapPayroll = computeClubPayrollSummary({
      players: roster,
      policy: strictPolicy,
      currentRoundNumber: drainRes.state.currentRoundNumber,
      availableBalance: 500_000,
    });
    const stressSettled = settleNextFinancialRound({
      state: drainRes.state,
      actor: adminActor,
      policy: strictPolicy,
      payroll: overCapPayroll,
      isEconomyFrozen: false,
      outcome: "loss",
      goalsFor: 0,
      goalsAgainst: 2,
      opponentName: "Internazionale",
      nowIso: NOW_ISO,
    });
    assert.equal(stressSettled.ok, true);
    if (!stressSettled.ok) return;

    const fines = stressSettled.state.entries
      .slice(drainRes.state.entries.length)
      .filter((e) => e.category === "fine");
    assert.equal(fines.length, 2);

    const blockedSeason = settleNextFinancialRound({
      state: { ...state, currentRoundNumber: policy.totalSeasonRounds },
      actor: adminActor,
      policy,
      payroll: basePayroll,
      isEconomyFrozen: false,
      outcome: "win",
      goalsFor: 1,
      goalsAgainst: 0,
      opponentName: "Lazio",
      nowIso: NOW_ISO,
    });
    assert.equal(blockedSeason.ok, false);
    if (!blockedSeason.ok) assert.equal(blockedSeason.code, "SEASON_COMPLETED");
  });

  it("simulates transfer impact: market tax, release refund, free loan salary payer (origin vs receiving), and simultaneous cash + salary-cap violations", () => {
    const { policy, roster, state } = getFinanceContext("5");
    const balances = computeLedgerBalances(state.entries, policy);
    const payroll = computeClubPayrollSummary({
      players: roster,
      policy,
      currentRoundNumber: state.currentRoundNumber,
      availableBalance: balances.availableBalance,
    });

    const playerToRelease = payroll.players[0]!;
    const playerToSell = payroll.players[1]!;

    const buyPolicy: FederationFinancePolicy = {
      ...policy,
      marketPurchaseTaxEnabled: true,
      marketPurchaseTaxPct: 5,
      playerReleaseRefundMode: "percentage",
      playerReleaseRefundPct: 40,
      salariesEnabled: true,
    };

    const buySim = simulateTransferImpact({
      input: {
        purchasePrice: 20_000_000,
        targetOverall: 88,
        acquisitionType: "buy",
        departingPlayerIds: [playerToRelease.playerId, playerToSell.playerId],
        departureActionByPlayerId: {
          [playerToRelease.playerId]: "release",
          [playerToSell.playerId]: "sell",
        },
        customSalePriceByPlayerId: { [playerToSell.playerId]: 12_000_000 },
      },
      balances,
      payroll,
      policy: buyPolicy,
      currentRoundNumber: state.currentRoundNumber,
    });
    assert.equal(buySim.marketTaxAmount, 1_000_000);
    assert.equal(buySim.purchaseTotalCost, 21_000_000);
    assert.equal(
      buySim.releaseRefundIncome,
      Math.trunc((playerToRelease.marketValue * 40) / 100),
    );
    assert.equal(buySim.targetPlayerRoundSalary, 150_000);

    // Empréstimo gratuito (taxa 0): conta salário quando receiving_club, zera quando origin_club
    const freeLoanReceiving = simulateTransferImpact({
      input: {
        purchasePrice: 0,
        targetOverall: 92,
        acquisitionType: "loan_in",
        departingPlayerIds: [],
        departureActionByPlayerId: {},
        customSalePriceByPlayerId: {},
      },
      balances,
      payroll,
      policy: { ...buyPolicy, loanSalaryPayer: "receiving_club" },
      currentRoundNumber: state.currentRoundNumber,
    });
    assert.equal(freeLoanReceiving.marketTaxAmount, 0);
    assert.equal(freeLoanReceiving.targetPlayerRoundSalary, 250_000);

    const freeLoanOrigin = simulateTransferImpact({
      input: {
        purchasePrice: 0,
        targetOverall: 92,
        acquisitionType: "loan_in",
        departingPlayerIds: [],
        departureActionByPlayerId: {},
        customSalePriceByPlayerId: {},
      },
      balances,
      payroll,
      policy: { ...buyPolicy, loanSalaryPayer: "origin_club" },
      currentRoundNumber: state.currentRoundNumber,
    });
    assert.equal(freeLoanOrigin.targetPlayerRoundSalary, 0);

    // Múltiplas violações simultâneas (caixa + teto)
    const doubleViolationSim = simulateTransferImpact({
      input: {
        purchasePrice: balances.availableBalance + 10_000_000,
        targetOverall: 95,
        acquisitionType: "buy",
        departingPlayerIds: [],
        departureActionByPlayerId: {},
        customSalePriceByPlayerId: {},
      },
      balances,
      payroll,
      policy: {
        ...buyPolicy,
        negativeBalanceMode: "block",
        salaryCapEnabled: true,
        salaryCapAmount: payroll.totalRoundSalary + 50_000,
        salaryCapExceedAction: "block_signings",
      },
      currentRoundNumber: state.currentRoundNumber,
    });
    assert.equal(doubleViolationSim.verdict, "blocked");
    assert.ok(doubleViolationSim.reasons.length >= 2);
    assert.equal(
      doubleViolationSim.reasons.some((r) => r.includes("limite de caixa")),
      true,
    );
    assert.equal(
      doubleViolationSim.reasons.some((r) => r.includes("teto salarial")),
      true,
    );
  });

  it("masks rival club finances under club_and_admins for members while exposing own club and full league to staff", () => {
    const { scenario, club, policy } = getFinanceContext("5");
    const restrictedPolicy: FederationFinancePolicy = {
      ...policy,
      balanceVisibility: "club_and_admins",
    };

    const memberRows = buildLeagueFinanceStandings({
      clubs: scenario.clubs,
      activeClubId: club.id,
      activeClubAccountingBalance: 130_000_000,
      activeClubRoundPayroll: 1_900_000,
      activeClubTransferMargin: 95_000_000,
      policy: restrictedPolicy,
      viewerRole: "member",
    });

    const ownRow = memberRows.find((r) => r.clubId === club.id)!;
    assert.equal(ownRow.isMasked, false);
    assert.equal(ownRow.accountingBalance, 130_000_000);

    const rivals = memberRows.filter((r) => r.clubId !== club.id);
    assert.ok(rivals.length > 0);
    assert.equal(
      rivals.every((r) => r.isMasked && r.accountingBalance === null),
      true,
    );

    for (const staffRole of ["owner", "admin", "commissioner"] as const) {
      const staffRows = buildLeagueFinanceStandings({
        clubs: scenario.clubs,
        activeClubId: club.id,
        activeClubAccountingBalance: 130_000_000,
        activeClubRoundPayroll: 1_900_000,
        activeClubTransferMargin: 95_000_000,
        policy: restrictedPolicy,
        viewerRole: staffRole,
      });
      assert.equal(
        staffRows.every((r) => !r.isMasked && r.accountingBalance !== null),
        true,
      );
    }
  });

  it("exports negative integers cleanly without apostrophe and neutralizes CSV formula injection in text cells", () => {
    const entries: FinancialLedgerEntry[] = [
      {
        id: "ldg-5-juv-0001",
        federationId: "5",
        clubId: "juv",
        sequence: 1,
        direction: "credit",
        amount: 1_000_000,
        signedAmount: 1_000_000,
        escrowDelta: 0,
        category: "opening_balance",
        description: "Orçamento inicial",
        causeRef: "season-opening",
        counterpartyLabel: "Fundo Inicial",
        actorName: "Sistema",
        actorRole: "system",
        idempotencyKey: "csv-test-001",
        reversedEntryId: null,
        roundNumber: 0,
        createdAtIso: NOW_ISO,
        metadata: {},
      },
      {
        id: "ldg-5-juv-0002",
        federationId: "5",
        clubId: "juv",
        sequence: 2,
        direction: "debit",
        amount: 1_500_000,
        signedAmount: -1_500_000,
        escrowDelta: 0,
        category: "fine",
        description: '=SUM(A1:A10), "alerta"',
        causeRef: "@IMPORTXML(url)",
        counterpartyLabel: "+cmd|' /C calc'!A0",
        actorName: "=HYPERLINK(1)",
        actorRole: "admin",
        idempotencyKey: "+idemp-key-002",
        reversedEntryId: null,
        roundNumber: 1,
        createdAtIso: NOW_ISO,
        metadata: {},
      },
    ];

    const runningBalanceById = new Map<string, number>([
      ["ldg-5-juv-0001", 1_000_000],
      ["ldg-5-juv-0002", -500_000],
    ]);

    const csv = exportLedgerToCsv({
      entries,
      runningBalanceById,
      currencySymbol: "€",
    });
    const debitRow = csv.split("\n")[2]!;
    assert.equal(debitRow.includes(",Debito,-1500000,€,-500000,"), true);
    assert.equal(debitRow.includes("'-1500000"), false);
    assert.equal(debitRow.includes('"\'=SUM(A1:A10), ""alerta"""'), true);
    assert.equal(debitRow.includes(",'+cmd|' /C calc'!A0,"), true);
    assert.equal(debitRow.includes(",'@IMPORTXML(url),"), true);
    assert.equal(debitRow.includes(",'=HYPERLINK(1),"), true);
  });
});
