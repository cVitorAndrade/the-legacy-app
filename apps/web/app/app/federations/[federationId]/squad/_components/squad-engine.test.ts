import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  GetClubSquadApiResponse,
  Pes6Attributes99,
  Pes6Position,
  SquadGamePlanApi,
  SquadPlayerApi,
} from "../../../../../../types/squad";
import {
  FORMATIONS_CATALOG,
  PES6_ATTACK_ARROW_DIRECTIONS,
  PES6_FORMATION_PRESETS_RAW,
  applyBestFormationAndLineup,
  applyBestLineupForCurrentFormation,
  assignOrSwapPlayerToSlot,
  autoAssignAllSetPieces,
  changeActiveFormation,
  computeRosterOnlyKpiSummary,
  computeSquadKpiSummary,
  evaluatePlayerAtRole,
  formatAuditTimestampInTimezone,
  hydrateSquadRosterFromApi,
  hydrateSquadStateFromApi,
  mapApiPlayerToSquadPlayer,
  pesToWebCoords,
  promoteEditingPlanToPrimary,
  repositionPitchSlot,
  resetActiveFormationPositions,
  resolvePlayerListingLockReason,
  serializeSquadStateToTacticsPayload,
  toggleSlotAttackArrow,
  updateActivePlanTeamSettings,
  updateCbOverlapStarter,
  updateQuickStrategySlot,
  updateSlotDefenseMentality,
  updateStrategyAuto,
  webToPesCoordsForRole,
} from "./squad-engine";

function makeAttrs99(overrides?: Partial<Pes6Attributes99>): Pes6Attributes99 {
  return {
    attack: 78,
    defense: 75,
    balance: 77,
    stamina: 80,
    topSpeed: 79,
    acceleration: 78,
    response: 76,
    agility: 77,
    dribbleAccuracy: 78,
    dribbleSpeed: 77,
    shortPassAccuracy: 79,
    shortPassSpeed: 76,
    longPassAccuracy: 77,
    longPassSpeed: 75,
    shotAccuracy: 78,
    shotPower: 79,
    shotTechnique: 77,
    freeKickAccuracy: 75,
    curling: 76,
    header: 74,
    jump: 76,
    technique: 80,
    aggressiveness: 75,
    mentality: 78,
    goalkeepingSkills: 50,
    teamwork: 79,
    ...overrides,
  };
}

function makePlanFromPreset(
  planId: "plan_a" | "plan_b" | "plan_c",
  formationId: string,
) {
  const bytes = PES6_FORMATION_PRESETS_RAW[formationId] ?? [];
  return {
    planId,
    formationId,
    slots: Array.from({ length: 11 }, (_, idx) => ({
      slotIndex: idx,
      roleCode: bytes[20 + idx] ?? 0,
      pesX: idx === 0 ? null : (bytes[2 * (idx - 1)] ?? 25),
      pesY: idx === 0 ? null : (bytes[2 * (idx - 1) + 1] ?? 52),
      attackArrows: 0,
      defenseMentality: "normal" as const,
    })),
    teamSettings: {
      backLine: "B" as const,
      pressure: "B" as const,
      offsideTrap: "B" as const,
      counterAttack: "B" as const,
    },
  };
}

function makeApiFixture(): GetClubSquadApiResponse {
  const positions: Pes6Position[] = [
    "GK",
    "CB",
    "CB",
    "SB",
    "SB",
    "DM",
    "SM",
    "SM",
    "AM",
    "CF",
    "CF",
    "GK",
    "CB",
    "CM",
    "WF",
    "CF",
  ];
  const roster: SquadPlayerApi[] = positions.map((pos, idx) => ({
    clubPlayerId: `cp-${idx + 1}`,
    id: `p-${idx + 1}`,
    optPlayerId: 100 + idx,
    optSlotIndex: idx,
    shirtNumber: idx + 1,
    name: `Jogador ${idx + 1}`,
    shirtName: `J${idx + 1}`,
    originalClubName: "FC Teste",
    nationality: "Brazil",
    nationalityCode: 45,
    age: 24,
    heightCm: 182,
    weightKg: 76,
    preferredFoot: idx % 3 === 0 ? "L" : "R",
    favouredSide: "S",
    injuryTolerance: "B",
    registeredPosition: pos,
    playablePositions: [pos],
    basePlayablePositions: [pos],
    attributes99: makeAttrs99({
      freeKickAccuracy: idx === 8 ? 93 : 72,
      shotAccuracy: idx === 9 ? 94 : 74,
      mentality: idx === 1 ? 95 : 75,
    }),
    baseAttributes99: makeAttrs99(),
    attributes8: {
      condition: 6,
      consistency: 6,
      weakFootFrequency: 5,
      weakFootAccuracy: 5,
    },
    baseAttributes8: {
      condition: 6,
      consistency: 6,
      weakFootFrequency: 5,
      weakFootAccuracy: 5,
    },
    specialSkills: ["drible"],
    baseSpecialSkills: ["drible"],
    growthType: 4,
    growthCurveId: "standard",
    growthCurveLabel: "Padrão",
    growthCurveShortLabel: "Padrão",
    retiringAtSeasonEnd: false,
    overall: 85 - idx,
    baseOverall: 85 - idx,
    marketValue: 10_000_000,
    acquiredPrice: 5_000_000,
    salary: 200_000,
    effectivePayrollSalary: 200_000,
    isSalaryPaidByOriginClub: false,
    isPreAllocated: false,
    isOnLoan: false,
    loanFromClubId: null,
    loanFromClubName: null,
    transferListing: "none",
    closingOverall: null,
    closingAge: null,
    isRetired: false,
  }));

  const starters = roster.slice(0, 11).map((p) => p.id);
  const gamePlan: SquadGamePlanApi = {
    id: "sgp-1",
    clubId: "club-1",
    seasonId: "season-1",
    activePlanId: "plan_a",
    starterPlayerIds: starters,
    setPieces: {
      longFreeKick: starters[8] ?? "p-9",
      shortFreeKick: starters[8] ?? "p-9",
      leftCorner: starters[6] ?? "p-7",
      rightCorner: starters[7] ?? "p-8",
      penalty: starters[9] ?? "p-10",
      captain: starters[1] ?? "p-2",
    },
    quickStrategies: [6, 7, 8, 10],
    cbOverlapStarterIndex: 1,
    strategyAuto: false,
    plans: {
      plan_a: makePlanFromPreset("plan_a", "4-4-2 A"),
      plan_b: makePlanFromPreset("plan_b", "4-3-3 A"),
      plan_c: makePlanFromPreset("plan_c", "5-3-2 A"),
    },
    version: 3,
    updatedAtIso: "2026-12-14T18:00:00.000Z",
  };

  return {
    federation: {
      id: "fed-1",
      name: "Liga PES 6",
      slug: "liga-pes-6",
      currencySymbol: "€",
      timezone: "America/Sao_Paulo",
    },
    season: {
      id: "season-1",
      number: 1,
      name: "Temporada 1",
      status: "active",
      isReadOnly: false,
      isLiveDraftPending: false,
      salariesEnabled: true,
      loanSalaryPayer: "receiving_club",
      ovrReferenceValueEnabled: true,
      loansEnabled: true,
      windowRegime: "always_open",
      hasOpenEmergencyWindow: false,
      canListForSale: true,
      canListForLoan: true,
      trainingEnabled: true,
      trainingAllowPositions: true,
    },
    seasons: [
      { id: "season-1", number: 1, name: "Temporada 1", status: "active" },
    ],
    viewer: { role: "member", clubId: "club-1", canEdit: true },
    club: {
      id: "club-1",
      optClubIndex: 0,
      name: "Arsenal",
      abbreviation: "ARS",
      primaryColor: "#ef4444",
      secondaryColor: "#ffffff",
      logoUrl: null,
      divisionId: "div-1",
      divisionName: "Série A",
      divisionLevel: 1,
      isEconomyFrozen: false,
      managerUserId: "u-1",
      managerName: "Técnico",
      managerUsername: "tec",
    },
    clubs: [],
    isRosterMasked: false,
    roster,
    gamePlan,
    summary: {
      rosterCount: 16,
      maxRosterSize: 32,
      totalPayrollPerRound: 3_200_000,
      totalMarketValue: 160_000_000,
      marketValueBasis: "ovr_table",
      averageOverall: 77.5,
      averageAge: 24,
      startersAverageOverall: 80.0,
      listedForSaleCount: 0,
      listedForLoanCount: 0,
      onLoanCount: 0,
    },
    recentAuditLogs: [],
  };
}

describe("squad-engine (PES 6 364B)", () => {
  it("SQD-TAC-01: expõe todos os 21 presets oficiais e hidrata/serializa estado sem perda", () => {
    assert.equal(FORMATIONS_CATALOG.length, 21);
    const state = hydrateSquadStateFromApi(makeApiFixture());
    assert.ok(state);
    assert.equal(state.version, 3);
    assert.equal(state.plans.plan_a.slots.length, 11);

    const payload = serializeSquadStateToTacticsPayload(state);
    assert.equal(payload.expectedVersion, 3);
    assert.equal(payload.starterPlayerIds.length, 11);
    assert.deepEqual(payload.quickStrategies, [6, 7, 8, 10]);
  });

  it("SQD-TAC-01: respeita limites de setas de ataque (máx 2 bits, GK apenas 0x11) e mentalidade defensiva", () => {
    const state = hydrateSquadStateFromApi(makeApiFixture())!;

    // GK rejeita seta diagonal (0x08) e aceita ataque ↑ (0x10) e defesa ↓ (0x01)
    const gkDiag = toggleSlotAttackArrow(state, 0, 0x08);
    assert.equal(gkDiag.ok, false);
    const gkUp = toggleSlotAttackArrow(state, 0, 0x10);
    assert.equal(gkUp.ok, true);
    if (gkUp.ok) {
      assert.equal(gkUp.state.plans.plan_a.slots[0]?.attackArrows, 0x10);
    }

    // Linha aceita 2 setas e bloqueia a 3ª
    const s1 = toggleSlotAttackArrow(state, 5, 0x10);
    assert.equal(s1.ok, true);
    if (!s1.ok) return;
    const s2 = toggleSlotAttackArrow(s1.state, 5, 0x20);
    assert.equal(s2.ok, true);
    if (!s2.ok) return;
    const s3 = toggleSlotAttackArrow(s2.state, 5, 0x08);
    assert.equal(s3.ok, false);

    // Mentalidade defensiva
    const defHigh = updateSlotDefenseMentality(s2.state, 5, "high");
    assert.equal(defHigh.ok, true);
    if (defHigh.ok) {
      assert.equal(
        defHigh.state.plans.plan_a.slots[5]?.defenseMentality,
        "high",
      );
    }
  });

  it("SQD-TAC-01 (A16-11): conversões web↔pes respeitam clamping, nunca emitem ASW(5), preservam baseFormationId e impedem teleporte entre setores", () => {
    const clampedLb = webToPesCoordsForRole(8, 90, 10); // LB é DEF + left flank
    assert.ok(clampedLb.pesX >= 2 && clampedLb.pesX <= 15);
    assert.ok(clampedLb.pesY <= 50);

    const webBack = pesToWebCoords(clampedLb.pesX, clampedLb.pesY);
    assert.ok(webBack.x >= 4 && webBack.x <= 96);

    // Zona de Líbero (SW: pesX <= 6) deve atribuir exclusivamente CWP(4), nunca ASW(5)
    const state = hydrateSquadStateFromApi(makeApiFixture())!;
    const swMove = repositionPitchSlot(state, 1, 50, 86);
    assert.equal(swMove.ok, true);
    if (swMove.ok) {
      const slot1 = swMove.state.plans.plan_a.slots[1];
      assert.equal(slot1?.roleCode, 4);
      assert.equal(slot1?.role, "SW");
      assert.equal(swMove.state.plans.plan_a.formationId, "custom");
      assert.equal(swMove.state.plans.plan_a.baseFormationId, "4-4-2 A");

      // Reset restaura o preset base (4-4-2 A) em vez de cair em fallback arbitrário
      const restored = resetActiveFormationPositions(swMove.state);
      assert.equal(restored.ok, true);
      if (restored.ok) {
        assert.equal(restored.state.plans.plan_a.formationId, "4-4-2 A");
      }
    }

    // Mudar para 3-5-2 A -> mover slot -> reset restaura 3-5-2 A (não 4-4-2 A!)
    const switched352 = changeActiveFormation(state, "3-5-2 A");
    assert.equal(switched352.ok, true);
    if (switched352.ok) {
      const custom352 = repositionPitchSlot(switched352.state, 8, 25, 25);
      assert.equal(custom352.ok, true);
      if (custom352.ok) {
        const reset352 = resetActiveFormationPositions(custom352.state);
        assert.equal(reset352.ok, true);
        if (reset352.ok) {
          assert.equal(reset352.state.plans.plan_a.formationId, "3-5-2 A");
        }
      }
    }

    const gkMove = repositionPitchSlot(state, 0, 50, 50);
    assert.equal(gkMove.ok, false);

    // Tentativa de colocar um 6º defensor em formação 5-3-2 A é rejeitada sem teleportar para MID
    const state532 = changeActiveFormation(state, "5-3-2 A");
    assert.equal(state532.ok, true);
    if (state532.ok) {
      // Slot 6 é MID; tentar arrastá-lo para zona DEF (y=80) com 5 defensores já ocupados
      const overDef = repositionPitchSlot(state532.state, 6, 50, 80);
      assert.equal(overDef.ok, false);
    }
  });

  it("SQD-TAC-01 (A16-05, D1, D2): promoteEditingPlanToPrimary troca com Plano A e CB Overlap exige código 6 no Plano A", () => {
    const state = hydrateSquadStateFromApi(makeApiFixture())!;

    // Promove plan_b (4-3-3 A) para plan_a (Normal / Slot 0)
    const promoted = promoteEditingPlanToPrimary(state, "plan_b");
    assert.equal(promoted.ok, true);
    if (promoted.ok) {
      assert.equal(promoted.state.activePlanId, "plan_a");
      assert.equal(promoted.state.plans.plan_a.formationId, "4-3-3 A");
      assert.equal(promoted.state.plans.plan_b.formationId, "4-4-2 A");
    }

    // Remove estratégia código 6 -> zera cbOverlapStarterIndex e bloqueia nova seleção até recolocar código 6
    const removedCode6 = updateQuickStrategySlot(state, 0, 0);
    assert.equal(removedCode6.ok, true);
    if (removedCode6.ok) {
      assert.equal(removedCode6.state.cbOverlapStarterIndex, 0);
      assert.equal(updateCbOverlapStarter(removedCode6.state, 1).ok, false);

      // Recolocar código 6 auto-seleciona primeiro zagueiro do Plano A
      const restoredCode6 = updateQuickStrategySlot(removedCode6.state, 0, 6);
      assert.equal(restoredCode6.ok, true);
      if (restoredCode6.ok) {
        assert.ok(restoredCode6.state.cbOverlapStarterIndex > 0);
        assert.equal(updateCbOverlapStarter(restoredCode6.state, 2).ok, true);
        assert.equal(updateCbOverlapStarter(restoredCode6.state, 9).ok, false);
      }
    }
  });

  it("SQD-OVR-01 / SQD-TAC-01 (A16-03, A16-12, D4, T01-07): evaluatePlayerAtRole nunca infla OVR < 40, aplica ponte WB, marca pé invertido sem penalizar e expande favouredSide B", () => {
    const fixture = makeApiFixture();

    // Atleta OVR 30 fora de posição nunca sobe para 35/40
    const lowOvrPlayer = mapApiPlayerToSquadPlayer({
      ...fixture.roster[1]!,
      registeredPosition: "CB",
      playablePositions: ["CB"],
      basePlayablePositions: ["CB"],
      overall: 30,
      baseOverall: 30,
    });
    const evalOut = evaluatePlayerAtRole(lowOvrPlayer, "CF");
    assert.equal(evalOut.effectiveOverall, 17);
    assert.ok(evalOut.effectiveOverall < lowOvrPlayer.overall);
    const evalGk = evaluatePlayerAtRole(lowOvrPlayer, "GK");
    assert.equal(evalGk.effectiveOverall, 5);

    // Ponte WB (D4.1): SB avaliado em LWB e WB avaliado em LMF recebem -6 (improvised), não -13
    const sbPlayer = mapApiPlayerToSquadPlayer({
      ...fixture.roster[3]!,
      registeredPosition: "SB",
      playablePositions: ["SB"],
      basePlayablePositions: ["SB"],
      preferredFoot: "L",
      favouredSide: "S",
      overall: 80,
    });
    const sbAtLwb = evaluatePlayerAtRole(sbPlayer, "LWB");
    assert.equal(sbAtLwb.fit, "improvised");
    assert.equal(sbAtLwb.effectiveOverall, 74);
    assert.equal(sbAtLwb.isInvertedFoot, false);

    // Pé invertido (D4.2): canhoto S jogando na direita (RB) tem delta=0 e isInvertedFoot=true
    const sbAtRb = evaluatePlayerAtRole(sbPlayer, "RB");
    assert.equal(sbAtRb.fit, "natural");
    assert.equal(sbAtRb.effectiveOverall, 80);
    assert.equal(sbAtRb.delta, 0);
    assert.equal(sbAtRb.isInvertedFoot, true);

    // favouredSide === "B" expande ambos os flancos na posição registrada e nunca marca pé invertido
    const ambiWing = mapApiPlayerToSquadPlayer({
      ...fixture.roster[14]!,
      registeredPosition: "WF",
      playablePositions: ["WF"],
      basePlayablePositions: ["WF"],
      preferredFoot: "R",
      favouredSide: "B",
      overall: 84,
    });
    assert.equal(ambiWing.position, "RWF");
    assert.ok(ambiWing.secondaryPositions.includes("LWF"));
    assert.equal(evaluatePlayerAtRole(ambiWing, "LWF").isInvertedFoot, false);

    // T01-07 / A16-15: XI Titular é média natural (1 casa decimal) do Plano A, independente da aba em edição
    const state = hydrateSquadStateFromApi(fixture)!;
    const kpiPlanA = computeSquadKpiSummary(state);
    const kpiPlanB = computeSquadKpiSummary({ ...state, activePlanId: "plan_b" });
    assert.equal(kpiPlanA.startingOverall, 80);
    assert.equal(kpiPlanB.startingOverall, 80);
  });

  it("D5 (A16-13) & PLT-TIM-01 (A16-14): hidrata elencos com 1..10 atletas sem gamePlan e formata auditoria no timezone da federação", () => {
    const partialFixture = makeApiFixture();
    partialFixture.roster = partialFixture.roster.slice(0, 5);
    partialFixture.gamePlan = null;

    assert.equal(hydrateSquadStateFromApi(partialFixture), null);
    const roster = hydrateSquadRosterFromApi(partialFixture);
    assert.equal(roster.length, 5);
    const kpi = computeRosterOnlyKpiSummary(roster);
    assert.equal(kpi.totalPlayersCount, 5);
    assert.equal(kpi.filledStartersCount, 0);

    // Timestamp UTC 2026-12-15T01:30:00.000Z = 14/12/2026 22:30 em America/Sao_Paulo (UTC-3)
    const formattedSp = formatAuditTimestampInTimezone(
      "2026-12-15T01:30:00.000Z",
      "America/Sao_Paulo",
    );
    assert.match(formattedSp, /14\/12\/2026/);
    assert.match(formattedSp, /22:30/);

    // MKT-LOA-01 / SQD-AUT-01: visualizador somente leitura não exibe falso selo "Vitrine bloqueada"
    const normalPlayer = { isRetired: false, isOnLoan: false };
    assert.equal(
      resolvePlayerListingLockReason({
        player: normalPlayer,
        canManage: false,
        clubIsEconomyFrozen: false,
        windowRegime: "always_open",
        hasOpenEmergencyWindow: false,
        canListForSale: false,
        canListForLoan: false,
      }),
      null,
    );
    assert.equal(
      resolvePlayerListingLockReason({
        player: normalPlayer,
        canManage: true,
        clubIsEconomyFrozen: false,
        windowRegime: "always_open",
        hasOpenEmergencyWindow: false,
        canListForSale: false,
        canListForLoan: false,
      }),
      "Vitrine bloqueada",
    );
    assert.equal(
      resolvePlayerListingLockReason({
        player: { isRetired: false, isOnLoan: true },
        canManage: false,
        clubIsEconomyFrozen: false,
        windowRegime: "always_open",
        hasOpenEmergencyWindow: false,
        canListForSale: false,
        canListForLoan: false,
      }),
      "Emprestado",
    );
  });

  it("SQD-TAC-01: orientação dos 8 bits de setas, Team Settings A/B/C, modo automático e melhor XI/formação", () => {
    const upDir = PES6_ATTACK_ARROW_DIRECTIONS.find((d) => d.bit === 4);
    assert.equal(upDir?.verticalDeg, 0);
    assert.equal(upDir?.allowedForGk, true);
    const downDir = PES6_ATTACK_ARROW_DIRECTIONS.find((d) => d.bit === 0);
    assert.equal(downDir?.verticalDeg, 180);
    assert.equal(downDir?.allowedForGk, true);

    const state = hydrateSquadStateFromApi(makeApiFixture())!;
    const ts = updateActivePlanTeamSettings(state, {
      backLine: "A",
      offsideTrap: "C",
    });
    assert.equal(ts.ok, true);
    if (ts.ok) {
      assert.equal(ts.state.plans.plan_a.teamSettings.backLine, "A");
      assert.equal(ts.state.plans.plan_a.teamSettings.offsideTrap, "C");
    }

    const auto = updateStrategyAuto(state, true);
    assert.equal(auto.ok, true);
    if (auto.ok) {
      assert.equal(auto.state.strategyAuto, true);
    }

    const swapped = assignOrSwapPlayerToSlot(state, "p-14", 8);
    assert.equal(swapped.ok, true);
    if (!swapped.ok) return;
    assert.ok(
      swapped.state.starterPlayerIds.includes(
        swapped.state.setPieces.shortFreeKick,
      ),
    );

    const bestXi = applyBestLineupForCurrentFormation(swapped.state);
    assert.equal(bestXi.ok, true);

    const bestForm = applyBestFormationAndLineup(swapped.state);
    assert.equal(bestForm.ok, true);
    if (bestForm.ok) {
      const kpi = computeSquadKpiSummary(bestForm.state);
      assert.equal(kpi.filledStartersCount, 11);
      assert.ok(kpi.startingOverall >= 70);
    }

    const autoSp = autoAssignAllSetPieces(state);
    assert.equal(autoSp.ok, true);
    if (autoSp.ok) {
      assert.equal(autoSp.state.setPieces.captain, "p-2");
    }
  });
});
