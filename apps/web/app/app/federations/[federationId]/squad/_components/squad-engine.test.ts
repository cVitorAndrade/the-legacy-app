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
  computeSquadKpiSummary,
  hydrateSquadStateFromApi,
  pesToWebCoords,
  repositionPitchSlot,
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
    overall: 85 - idx,
    baseOverall: 85 - idx,
    marketValue: 10_000_000,
    acquiredPrice: 5_000_000,
    salary: 200_000,
    isPreAllocated: false,
    isOnLoan: false,
    loanFromClubId: null,
    loanFromClubName: null,
    transferListing: "none",
    releaseClause: null,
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
    quickStrategies: [0, 7, 8, 10],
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
    },
    season: {
      id: "season-1",
      number: 1,
      name: "Temporada 1",
      status: "in_progress",
      isReadOnly: false,
      isLiveDraftPending: false,
      salariesEnabled: true,
    },
    seasons: [{ id: "season-1", number: 1, name: "Temporada 1", status: "in_progress" }],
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
      averageOverall: 77.5,
      averageAge: 24,
      startersAverageOverall: 80,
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
    assert.deepEqual(payload.quickStrategies, [0, 7, 8, 10]);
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

  it("SQD-TAC-01: conversões web↔pes respeitam clamping de setor/flanco e reposicionamento gera roleCode único", () => {
    const clampedLb = webToPesCoordsForRole(8, 90, 10); // LB é DEF + left flank
    assert.ok(clampedLb.pesX >= 2 && clampedLb.pesX <= 15);
    assert.ok(clampedLb.pesY <= 50);

    const webBack = pesToWebCoords(clampedLb.pesX, clampedLb.pesY);
    assert.ok(webBack.x >= 4 && webBack.x <= 96);

    // Zona de Líbero (SW: pesX <= 6) deve ser alcançável em y=86
    const state = hydrateSquadStateFromApi(makeApiFixture())!;
    const swMove = repositionPitchSlot(state, 1, 50, 86);
    assert.equal(swMove.ok, true);
    if (swMove.ok) {
      const slot1 = swMove.state.plans.plan_a.slots[1];
      assert.ok(slot1 && (slot1.roleCode === 4 || slot1.roleCode === 5));
      assert.equal(slot1.role, "SW");
      assert.equal(swMove.state.plans.plan_a.formationId, "custom");
    }

    const gkMove = repositionPitchSlot(state, 0, 50, 50);
    assert.equal(gkMove.ok, false);

    const moved = repositionPitchSlot(state, 8, 20, 22);
    assert.equal(moved.ok, true);
    if (moved.ok) {
      const roles = moved.state.plans.plan_a.slots
        .slice(1)
        .map((s) => s.roleCode);
      assert.equal(new Set(roles).size, 10);
      // Exclusividade lateral LWB(15) vs LB(8)/LM(22) e RWB(16) vs RB(9)/RM(23)
      const roleSet = new Set(roles);
      assert.ok(!(roleSet.has(15) && (roleSet.has(8) || roleSet.has(22))));
      assert.ok(!(roleSet.has(16) && (roleSet.has(9) || roleSet.has(23))));
    }
  });

  it("SQD-TAC-01: orientação dos 8 bits de setas, Team Settings A/B/C e modo automático", () => {
    // Bit 4 (0x10 = PES6 → ataque) deve apontar para cima (0°) na prancheta vertical
    const upDir = PES6_ATTACK_ARROW_DIRECTIONS.find((d) => d.bit === 4);
    assert.equal(upDir?.verticalDeg, 0);
    assert.equal(upDir?.allowedForGk, true);
    // Bit 0 (0x01 = PES6 ← defesa) deve apontar para baixo (180°) na prancheta vertical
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
  });

  it("SQD-TAC-01: troca titular/banco mantém cobradores válidos, otimiza melhor XI/formação e valida CB Overlap", () => {
    const state = hydrateSquadStateFromApi(makeApiFixture())!;
    const swapped = assignOrSwapPlayerToSlot(state, "p-14", 8);
    assert.equal(swapped.ok, true);
    if (!swapped.ok) return;
    // p-9 era cobrador de faltas e saiu do time titular -> deve ser corrigido para um titular
    assert.ok(
      swapped.state.starterPlayerIds.includes(swapped.state.setPieces.shortFreeKick),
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

    // CB Overlap rejeita atacante (slot 9) e aceita zagueiro (slot 2)
    assert.equal(updateCbOverlapStarter(state, 9).ok, false);
    assert.equal(updateCbOverlapStarter(state, 2).ok, true);

    // Quick strategy + formação
    const qs = updateQuickStrategySlot(state, 0, 6);
    assert.equal(qs.ok, true);
    const f352 = changeActiveFormation(state, "3-5-2 A");
    assert.equal(f352.ok, true);
  });
});
