import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import { getCatalogOnboardingScenarioById } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildFederationTrainingPolicy,
  buildInitialClubTrainingState,
  cancelTrainingSession,
  completeTrainingSession,
} from "../../training/_components/training-engine";
import {
  applyBestFormationAndLineup,
  applyBestLineupForCurrentFormation,
  assignOrSwapPlayerToSlot,
  autoAssignAllSetPieces,
  buildFederationSquadRules,
  buildInitialClubSquadState,
  changeActiveFormation,
  computeOptimalSlotsAssignment,
  computeSectorDepth,
  computeSquadKpiSummary,
  derivePes6RoleFromCoords,
  evaluatePlayerAtRole,
  FORMATIONS_CATALOG,
  formatSquadCurrency,
  getActiveGamePlan,
  repositionPitchSlot,
  resetActiveFormationPositions,
  solveMaxWeightAssignment,
  swapTwoPlayers,
  switchSquadGamePlan,
  syncTrainingEvolutionsIntoSquad,
  updatePlayerShirtNumber,
  updatePlayerTransferListing,
  updateSetPieceAssignment,
  updateTacticalInstructions,
  type SquadActor,
} from "./squad-engine";

const NOW_ISO = "2026-12-04T19:00:00.000Z";

function getTestContext(federationId = "5") {
  const scenario = getCatalogOnboardingScenarioById(federationId);
  assert.ok(scenario, `Expected scenario ${federationId}`);
  const club =
    scenario.clubs.find((c) => c.id === scenario.initialMemberClubId) ??
    scenario.clubs[0];
  assert.ok(club, `Expected club for scenario ${federationId}`);
  const rules = buildFederationSquadRules({
    club,
    seasonLabel: scenario.seasonLabel,
  });
  const actor: SquadActor = {
    federationId: scenario.federationId,
    clubId: club.id,
    displayName: "Técnico Teste",
    role: "member",
  };
  return { scenario, club, rules, actor };
}

describe("squad-engine", () => {
  it("defines valid 11-slot PES 6 formations whose default coordinates match derivePes6RoleFromCoords", () => {
    assert.ok(FORMATIONS_CATALOG.length >= 9);
    for (const formation of FORMATIONS_CATALOG) {
      assert.equal(formation.slots.length, 11, `${formation.id} must have 11 slots`);
      const gkSlots = formation.slots.filter((s) => s.role === "GK");
      assert.equal(gkSlots.length, 1, `${formation.id} must have exactly 1 GK`);
      const slotIds = new Set(formation.slots.map((s) => s.slotId));
      assert.equal(slotIds.size, 11);
      for (const slot of formation.slots) {
        assert.ok(slot.x >= 10 && slot.x <= 90, `${formation.id} x out of bounds`);
        assert.ok(slot.y >= 10 && slot.y <= 92, `${formation.id} y out of bounds`);
        assert.equal(
          derivePes6RoleFromCoords(slot.x, slot.y, slot.role === "GK"),
          slot.role,
          `${formation.id}:${slot.slotId} default coords (${slot.x},${slot.y}) must derive ${slot.role}`,
        );
      }
    }
  });

  it("builds deterministic 18+ player squads (including generic fallback clubs) with integer monetary values and unique shirts", () => {
    const { scenario, club } = getTestContext("5");
    const first = buildInitialClubSquadState({
      federationId: scenario.federationId,
      club,
      nowIso: NOW_ISO,
    });
    const second = buildInitialClubSquadState({
      federationId: scenario.federationId,
      club,
      nowIso: NOW_ISO,
    });

    assert.deepEqual(first, second);
    assert.ok(first.players.length >= 18);

    const numbers = new Set(first.players.map((p) => p.shirtNumber));
    assert.equal(numbers.size, first.players.length);

    for (const player of first.players) {
      assert.ok(Number.isInteger(player.salary));
      assert.ok(Number.isInteger(player.marketValue));
      assert.ok(Number.isInteger(player.releaseClause));
    }

    // Clube genérico fora de CLUB_BENCH_SUPPLEMENTS também precisa montar >= 18 atletas balanceados
    const genericClub: OnboardingClub = {
      ...club,
      id: "custom-fc-99",
      name: "Atlético Genérico",
      abbreviation: "ATG",
      highlightPlayers: [],
    };
    const genericState = buildInitialClubSquadState({
      federationId: scenario.federationId,
      club: genericClub,
      nowIso: NOW_ISO,
    });
    assert.ok(genericState.players.length >= 18);
    assert.equal(
      new Set(genericState.players.map((p) => p.shirtNumber)).size,
      genericState.players.length,
    );
  });

  it("solves maximum-weight bipartite matching optimally and guards empty, rectangular, negative, and non-finite matrices", () => {
    // Caso onde guloso falha: ótimo é [1, 0] (91 + 90 = 181 > 162)
    assert.deepEqual(
      solveMaxWeightAssignment([
        [92, 91],
        [90, 70],
      ]),
      [1, 0],
    );

    // Matriz vazia
    assert.deepEqual(solveMaxWeightAssignment([]), []);
    assert.deepEqual(solveMaxWeightAssignment([[]]), [-1]);

    // Matriz retangular (mais linhas que colunas) e pesos negativos
    const rectMoreRows = solveMaxWeightAssignment([
      [-10, 50],
      [80, -20],
      [10, 15],
    ]);
    assert.equal(rectMoreRows.length, 3);
    assert.equal(rectMoreRows[0], 1);
    assert.equal(rectMoreRows[1], 0);
    assert.equal(rectMoreRows[2], -1);

    // Valores não-finitos / linhas irregulares retornam fallback seguro sem loop infinito
    assert.deepEqual(
      solveMaxWeightAssignment([
        [90, Number.NaN],
        [80, 70],
      ]),
      [-1, -1],
    );
    assert.deepEqual(
      solveMaxWeightAssignment([[90, 80], [70]]),
      [-1, -1],
    );
  });

  it("preserves overall + delta === effectiveOverall invariant even under clamp at 40", () => {
    const lowOvrPlayer = {
      overall: 52,
      position: "CF" as const,
      secondaryPositions: [],
      positionCategory: "FWD" as const,
    };
    const gkEval = evaluatePlayerAtRole(lowOvrPlayer, "GK");
    assert.equal(gkEval.effectiveOverall, 40);
    assert.equal(lowOvrPlayer.overall + gkEval.delta, gkEval.effectiveOverall);
    assert.equal(gkEval.fit, "out_of_position");
  });

  it("skips unavailable players when computing Best XI and proves Best Formation beats or ties all formations", () => {
    const { scenario, club, actor } = getTestContext("5");
    const baseState = buildInitialClubSquadState({
      federationId: scenario.federationId,
      club,
      nowIso: NOW_ISO,
    });

    // Marca estrela titular como suspensa; Melhor XI deve deixá-la no banco
    const starId = baseState.players[0]!.id;
    const withSuspended = {
      ...baseState,
      players: baseState.players.map((p) =>
        p.id === starId
          ? { ...p, availability: "suspended" as const, unavailableReason: "Cartão vermelho" }
          : p,
      ),
    };
    const bestXi = applyBestLineupForCurrentFormation({
      state: withSuspended,
      actor,
      nowIso: NOW_ISO,
    });
    assert.equal(bestXi.ok, true);
    if (bestXi.ok) {
      const starterIds = getActiveGamePlan(bestXi.state).slots.map((s) => s.playerId);
      assert.equal(starterIds.includes(starId), false);
    }

    // Prova que applyBestFormationAndLineup iguala ou supera todas as formações do catálogo
    const bestFormRes = applyBestFormationAndLineup({
      state: baseState,
      actor,
      nowIso: NOW_ISO,
    });
    assert.equal(bestFormRes.ok, true);
    if (bestFormRes.ok) {
      const chosenPlan = getActiveGamePlan(bestFormRes.state);
      const playerMap = new Map(baseState.players.map((p) => [p.id, p]));
      const chosenSum = chosenPlan.slots.reduce((sum, slot) => {
        const p = slot.playerId ? playerMap.get(slot.playerId) : undefined;
        return sum + (p ? evaluatePlayerAtRole(p, slot.role).effectiveOverall : 0);
      }, 0);

      for (const formation of FORMATIONS_CATALOG) {
        const alt = computeOptimalSlotsAssignment({
          slots: formation.slots.map((s) => ({
            slotId: s.slotId,
            defaultRole: s.role,
            role: s.role,
            defaultX: s.x,
            defaultY: s.y,
            x: s.x,
            y: s.y,
            isCustomPosition: false,
            playerId: null,
          })),
          players: baseState.players,
        });
        assert.ok(
          chosenSum >= alt.totalEffectiveOverall,
          `Best formation score (${chosenSum}) must be >= ${formation.id} (${alt.totalEffectiveOverall})`,
        );
      }
    }
  });

  it("handles free-position editing, rejects NaN/GK/no-op moves, resets accurately, and keeps input immutable", () => {
    const { scenario, club, actor } = getTestContext("5");
    const state = buildInitialClubSquadState({
      federationId: scenario.federationId,
      club,
      nowIso: NOW_ISO,
    });
    const beforeSnapshot = structuredClone(state);

    const gkSlot = getActiveGamePlan(state).slots.find((s) => s.defaultRole === "GK")!;
    const gkMove = repositionPitchSlot({
      state,
      actor,
      slotId: gkSlot.slotId,
      x: 50,
      y: 40,
      nowIso: NOW_ISO,
    });
    assert.equal(gkMove.ok, false);
    if (!gkMove.ok) assert.equal(gkMove.code, "GK_POSITION_LOCKED");

    const outfieldSlot = getActiveGamePlan(state).slots.find(
      (s) => s.defaultRole !== "GK",
    )!;

    // Rejeita NaN / Infinity
    const nanMove = repositionPitchSlot({
      state,
      actor,
      slotId: outfieldSlot.slotId,
      x: Number.NaN,
      y: 40,
      nowIso: NOW_ISO,
    });
    assert.equal(nanMove.ok, false);
    if (!nanMove.ok) assert.equal(nanMove.code, "INVALID_COORDINATES");

    // Mover para a mesma coordenada retorna NO_CHANGES
    const noopMove = repositionPitchSlot({
      state,
      actor,
      slotId: outfieldSlot.slotId,
      x: outfieldSlot.x,
      y: outfieldSlot.y,
      nowIso: NOW_ISO,
    });
    assert.equal(noopMove.ok, false);
    if (!noopMove.ok) assert.equal(noopMove.code, "NO_CHANGES");

    // Mover 1 unidade já marca isCustomPosition = true e permite restaurar
    const microMove = repositionPitchSlot({
      state,
      actor,
      slotId: outfieldSlot.slotId,
      x: outfieldSlot.x,
      y: Math.min(82, outfieldSlot.y + 1),
      nowIso: NOW_ISO,
    });
    assert.equal(microMove.ok, true);
    if (microMove.ok) {
      const movedSlot = getActiveGamePlan(microMove.state).slots.find(
        (s) => s.slotId === outfieldSlot.slotId,
      )!;
      assert.equal(movedSlot.isCustomPosition, true);

      const reset = resetActiveFormationPositions({
        state: microMove.state,
        actor,
        nowIso: NOW_ISO,
      });
      assert.equal(reset.ok, true);
      if (reset.ok) {
        const restored = getActiveGamePlan(reset.state).slots.find(
          (s) => s.slotId === outfieldSlot.slotId,
        )!;
        assert.equal(restored.y, outfieldSlot.defaultY);
        assert.equal(restored.isCustomPosition, false);
      }
    }

    // Imutabilidade do estado original
    assert.deepEqual(state, beforeSnapshot);
  });

  it("enforces multi-tenant & club ownership guards, validates error codes, isolates Plans A/B/C, and sanitizes set pieces when captain is benched", () => {
    const { scenario, club, rules, actor } = getTestContext("5");
    let state = buildInitialClubSquadState({
      federationId: scenario.federationId,
      club,
      nowIso: NOW_ISO,
    });

    // Bloqueia staff de OUTRA federação (isolamento multi-tenant)
    const crossTenantAdmin: SquadActor = {
      federationId: "999",
      clubId: club.id,
      displayName: "Admin Outra Liga",
      role: "admin",
    };
    const crossTenantDenied = switchSquadGamePlan({
      state,
      actor: crossTenantAdmin,
      planId: "plan_b",
      nowIso: NOW_ISO,
    });
    assert.equal(crossTenantDenied.ok, false);
    if (!crossTenantDenied.ok) assert.equal(crossTenantDenied.code, "FORBIDDEN_CLUB");

    // Bloqueia intruso em swapTwoPlayers ANTES de vazar estado ou retornar NO_CHANGES
    const intruder: SquadActor = {
      federationId: scenario.federationId,
      clubId: "other-club",
      displayName: "Intruso",
      role: "member",
    };
    const swapDenied = swapTwoPlayers({
      state,
      actor: intruder,
      playerAId: "fake-1",
      playerBId: "fake-1",
      nowIso: NOW_ISO,
    });
    assert.equal(swapDenied.ok, false);
    if (!swapDenied.ok) assert.equal(swapDenied.code, "FORBIDDEN_CLUB");

    // IDs inexistentes em swapTwoPlayers retornam PLAYER_NOT_FOUND
    const swapMissing = swapTwoPlayers({
      state,
      actor,
      playerAId: "non-existent",
      playerBId: state.players[0]!.id,
      nowIso: NOW_ISO,
    });
    assert.equal(swapMissing.ok, false);
    if (!swapMissing.ok) assert.equal(swapMissing.code, "PLAYER_NOT_FOUND");

    // Staff da MESMA federação pode gerenciar
    const sameTenantStaff: SquadActor = {
      federationId: scenario.federationId,
      clubId: null,
      displayName: "Comissário",
      role: "commissioner",
    };
    const planASnap = structuredClone(state.plans.plan_a);
    const planCSnap = structuredClone(state.plans.plan_c);

    // Mesmo plano retorna NO_CHANGES
    const samePlan = switchSquadGamePlan({
      state,
      actor: sameTenantStaff,
      planId: "plan_a",
      nowIso: NOW_ISO,
    });
    assert.equal(samePlan.ok, false);
    if (!samePlan.ok) assert.equal(samePlan.code, "NO_CHANGES");

    // Alterar Plano B preserva Planos A e C intactos
    const toB = switchSquadGamePlan({
      state,
      actor: sameTenantStaff,
      planId: "plan_b",
      nowIso: NOW_ISO,
    });
    assert.equal(toB.ok, true);
    if (toB.ok) state = toB.state;

    const formB = changeActiveFormation({
      state,
      actor,
      formationId: "4-5-1",
      nowIso: NOW_ISO,
    });
    assert.equal(formB.ok, true);
    if (formB.ok) state = formB.state;

    assert.deepEqual(state.plans.plan_a, planASnap);
    assert.deepEqual(state.plans.plan_c, planCSnap);

    // Substituir capitão pelo banco atualiza capitão automaticamente para um titular válido
    const activePlan = getActiveGamePlan(state);
    const starterIds = new Set(activePlan.slots.map((s) => s.playerId));
    const benchPlayer = state.players.find((p) => !starterIds.has(p.id))!;

    // Não permite atribuir reserva como capitão
    const benchCap = updateSetPieceAssignment({
      state,
      actor,
      role: "captain",
      playerId: benchPlayer.id,
      nowIso: NOW_ISO,
    });
    assert.equal(benchCap.ok, false);
    if (!benchCap.ok) assert.equal(benchCap.code, "PLAYER_NOT_STARTER");

    const captainId = activePlan.setPieces.captain!;
    const captainSlot = activePlan.slots.find((s) => s.playerId === captainId)!;
    const benchCaptainRes = assignOrSwapPlayerToSlot({
      state,
      actor,
      playerId: benchPlayer.id,
      targetSlotId: captainSlot.slotId,
      nowIso: NOW_ISO,
    });
    assert.equal(benchCaptainRes.ok, true);
    if (benchCaptainRes.ok) {
      state = benchCaptainRes.state;
      const newPlan = getActiveGamePlan(state);
      const newStarters = new Set(newPlan.slots.map((s) => s.playerId));
      assert.ok(newPlan.setPieces.captain);
      assert.notEqual(newPlan.setPieces.captain, captainId);
      assert.ok(newStarters.has(newPlan.setPieces.captain));
    }

    // Validação de camisa inválida
    for (const badNum of [0, 100, 10.5, Number.NaN]) {
      const badShirt = updatePlayerShirtNumber({
        state,
        actor,
        playerId: state.players[0]!.id,
        shirtNumber: badNum,
        nowIso: NOW_ISO,
      });
      assert.equal(badShirt.ok, false);
      if (!badShirt.ok) assert.equal(badShirt.code, "INVALID_SHIRT_NUMBER");
    }

    // Deduplicação e teto de 4 estratégias rápidas PES 6
    const tactRes = updateTacticalInstructions({
      state,
      actor,
      patch: {
        quickStrategies: [
          "wing_play",
          "wing_play",
          "counter_attack",
          "side_swap",
          "offside_trap",
          "center_attack",
        ],
      },
      nowIso: NOW_ISO,
    });
    assert.equal(tactRes.ok, true);
    if (tactRes.ok) {
      state = tactRes.state;
      assert.deepEqual(getActiveGamePlan(state).instructions.quickStrategies, [
        "wing_play",
        "counter_attack",
        "side_swap",
        "offside_trap",
      ]);
    }

    // Vitrine de mercado + cobradores automáticos + KPIs + formatCurrency
    const listRes = updatePlayerTransferListing({
      state,
      actor,
      playerId: benchPlayer.id,
      listing: "for_loan",
      nowIso: NOW_ISO,
    });
    assert.equal(listRes.ok, true);
    if (listRes.ok) state = listRes.state;

    const autoSp = autoAssignAllSetPieces({ state, actor, nowIso: NOW_ISO });
    assert.equal(autoSp.ok, true);

    const kpi = computeSquadKpiSummary(state, rules);
    assert.equal(kpi.listedForMarketCount, 1);
    assert.equal(computeSectorDepth(state.players).length, 4);

    assert.equal(formatSquadCurrency(999_600, "€"), "€ 1M");
    assert.equal(formatSquadCurrency(1_500_000, "€"), "€ 1,5M");
    assert.equal(formatSquadCurrency(12_400_000, "€"), "€ 12,4M");
    assert.equal(formatSquadCurrency(85_000, "€"), "€ 85k");
  });

  it("syncs pure-stat training evolutions, clears cancelled sessions, and blocks cross-federation training leaks", () => {
    const { scenario, club } = getTestContext("5");
    const policy = buildFederationTrainingPolicy({
      federationId: scenario.federationId,
      patchLabel: scenario.patchLabel,
    });
    const trainingInitial = buildInitialClubTrainingState({
      federationId: scenario.federationId,
      club,
      policy,
    });

    const baseSquad = buildInitialClubSquadState({
      federationId: scenario.federationId,
      club,
      nowIso: NOW_ISO,
    });

    // 1. Homologa sessão de atributos prontos (mesmo que overall inteiro não suba!)
    const readySession = trainingInitial.sessions.find(
      (s) => s.status === "ready_to_claim",
    )!;
    const beforePlayer = baseSquad.players.find(
      (p) => p.id === readySession.playerId,
    )!;
    const claimed = completeTrainingSession({
      state: trainingInitial,
      policy,
      actor: { clubId: club.id, displayName: "Técnico", role: "member" },
      sessionId: readySession.id,
      nowIso: NOW_ISO,
    });
    assert.equal(claimed.ok, true);
    if (!claimed.ok) return;

    const synced = syncTrainingEvolutionsIntoSquad(baseSquad, claimed.state);
    const afterPlayer = synced.players.find((p) => p.id === readySession.playerId)!;
    const completion = claimed.state.completedHistory[0]!;
    for (const delta of completion.appliedDeltas) {
      assert.equal(
        afterPlayer.attributes[delta.key],
        delta.after,
        `Trained stat ${delta.key} must reflect in squad`,
      );
      assert.ok(afterPlayer.attributes[delta.key] > beforePlayer.attributes[delta.key]);
    }
    // Sem compartilhamento de referência de attributes
    const trainedRef = claimed.state.players.find(
      (p) => p.id === readySession.playerId,
    )!;
    assert.notEqual(afterPlayer.attributes, trainedRef.attributes);

    // 2. Cancela sessão ativa e confirma que isTrainingActive volta para false
    const inProgress = claimed.state.sessions.find(
      (s) => s.status === "in_progress",
    )!;
    const syncedWithActive = syncTrainingEvolutionsIntoSquad(
      synced,
      claimed.state,
    );
    assert.equal(
      syncedWithActive.players.find((p) => p.id === inProgress.playerId)!
        .isTrainingActive,
      true,
    );
    const cancelled = cancelTrainingSession({
      state: claimed.state,
      actor: { clubId: club.id, displayName: "Técnico", role: "member" },
      sessionId: inProgress.id,
      nowIso: NOW_ISO,
    });
    assert.equal(cancelled.ok, true);
    if (!cancelled.ok) return;
    const syncedAfterCancel = syncTrainingEvolutionsIntoSquad(
      syncedWithActive,
      cancelled.state,
    );
    assert.equal(
      syncedAfterCancel.players.find((p) => p.id === inProgress.playerId)!
        .isTrainingActive,
      false,
    );

    // 3. Bloqueia sincronização cross-federation (mesmo clubId, federationId diferente)
    const foreignTraining = {
      ...claimed.state,
      federationId: "other-fed-999",
    };
    const untouched = syncTrainingEvolutionsIntoSquad(baseSquad, foreignTraining);
    assert.equal(untouched, baseSquad);
  });
});
