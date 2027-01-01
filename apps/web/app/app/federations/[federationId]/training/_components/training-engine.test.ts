import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import {
  PES6_ATTRIBUTE_CAP,
  PES6_SPECIAL_SKILLS_CATALOG,
  TRAINING_DRILL_MAP,
  TRAINING_STATION_MAP,
  accelerateTrainingSession,
  advanceTrainingCycle,
  autoAssignAssistantDrill,
  buildFederationTrainingPolicy,
  buildInitialClubTrainingState,
  cancelTrainingSession,
  completeTrainingSession,
  computeEffectiveDrillCycles,
  computeTrainingKpiSummary,
  evaluateDrillEligibilityForPlayer,
  getActiveSessions,
  getPlayerActiveSession,
  getSessionAtStation,
  startTrainingSession,
  type TrainingActor,
} from "./training-engine";

const NOW_ISO = "2026-12-04T19:00:00.000Z";

function getTestClub(federationId: string) {
  const club: OnboardingClub = {
    id: "rma",
    name: "Real Madrid",
    abbreviation: "RMA",
    logoUrl: "",
    divisionId: "div-a",
    divisionName: "Série A Elite",
    divisionLevel: 1,
    budget: 150_000_000,
    currencySymbol: "€",
    averageOvr: 84.5,
    squadCount: 20,
    highlightPlayers: [],
    standing: null,
    isEconomyFrozen: false,
    managerId: "mgr-1",
    managerName: "Técnico Real",
    managerUsername: "tecreal",
    version: 1,
  };
  const scenario = {
    federationId,
    patchLabel: federationId === "2" ? "PES 6 Vanilla" : "PES 6 Firebird",
  };
  return { scenario, club };
}

describe("training-engine", () => {
  it("exposes all 23 PES 6 special ability stars as trainable drills mapped to valid pitch stations", () => {
    assert.equal(PES6_SPECIAL_SKILLS_CATALOG.length, 23);

    const uniqueIds = new Set(PES6_SPECIAL_SKILLS_CATALOG.map((s) => s.id));
    assert.equal(uniqueIds.size, 23);

    for (const skill of PES6_SPECIAL_SKILLS_CATALOG) {
      assert.ok(
        TRAINING_STATION_MAP[skill.stationId],
        `Missing station for skill ${skill.id}`,
      );
      const drill = TRAINING_DRILL_MAP[`skill-${skill.id}`];
      assert.ok(drill, `Missing trainable drill for skill ${skill.id}`);
      assert.equal(drill.unlocksSkillId, skill.id);
      assert.equal(drill.stationId, skill.stationId);
    }
  });

  it("builds deterministic initial CT state with live pitch sessions and respects Vanilla disable policy", () => {
    const { scenario, club } = getTestClub("5");
    const policy = buildFederationTrainingPolicy({
      federationId: scenario.federationId,
      patchLabel: scenario.patchLabel,
    });
    assert.equal(policy.trainingEnabled, true);
    assert.equal(policy.progressBy, "closed_round");

    const first = buildInitialClubTrainingState({
      federationId: scenario.federationId,
      club,
      policy,
    });
    const second = buildInitialClubTrainingState({
      federationId: scenario.federationId,
      club,
      policy,
    });

    assert.deepEqual(first, second);
    assert.ok(first.players.length >= 8);
    assert.equal(getActiveSessions(first).length, 3);
    assert.ok(
      first.sessions.some((session) => session.status === "ready_to_claim"),
    );

    const vanillaPolicy = buildFederationTrainingPolicy({
      federationId: "2",
      patchLabel: "PES 6 Vanilla",
    });
    assert.equal(vanillaPolicy.trainingEnabled, false);
    const vanillaState = buildInitialClubTrainingState({
      federationId: "2",
      club,
      policy: vanillaPolicy,
    });
    assert.equal(vanillaState.sessions.length, 0);
  });

  it("scales drill durations by federation multiplier and intensive acceleration", () => {
    assert.equal(
      computeEffectiveDrillCycles({ baseCycles: 4, multiplier: "0.5" }),
      2,
    );
    assert.equal(
      computeEffectiveDrillCycles({ baseCycles: 4, multiplier: "1" }),
      4,
    );
    assert.equal(
      computeEffectiveDrillCycles({ baseCycles: 4, multiplier: "2" }),
      8,
    );
    assert.equal(
      computeEffectiveDrillCycles({
        baseCycles: 4,
        multiplier: "1",
        accelerated: true,
      }),
      3,
    );
    assert.equal(
      computeEffectiveDrillCycles({
        baseCycles: 1,
        multiplier: "0.5",
        accelerated: true,
      }),
      1,
    );
  });

  it("enforces slot limit, occupied station, busy player, and club ownership invariants", () => {
    const { scenario, club } = getTestClub("5");
    const policy = buildFederationTrainingPolicy({
      federationId: scenario.federationId,
      override: { clubSlotLimit: 3 },
    });
    const state = buildInitialClubTrainingState({
      federationId: scenario.federationId,
      club,
      policy,
    });
    const actor: TrainingActor = {
      clubId: club.id,
      displayName: "Técnico",
      role: "member",
    };

    const freePlayer = state.players.find(
      (player) => !getPlayerActiveSession(state, player.id),
    );
    assert.ok(freePlayer);

    // Slot limit already at 3/3
    const limitErr = startTrainingSession({
      state,
      policy,
      actor,
      playerId: freePlayer.id,
      stationId: "goalkeeping",
      drillId: "drill-gk-reflexes",
      nowIso: NOW_ISO,
    });
    assert.equal(limitErr.ok, false);
    if (!limitErr.ok) {
      assert.equal(limitErr.code, "SLOT_LIMIT_REACHED");
    }

    // Wrong club forbidden for member
    const forbidden = startTrainingSession({
      state,
      policy: { ...policy, clubSlotLimit: 5 },
      actor: { clubId: "other-club", displayName: "Outro", role: "member" },
      playerId: freePlayer.id,
      stationId: "goalkeeping",
      drillId: "drill-gk-reflexes",
      nowIso: NOW_ISO,
    });
    assert.equal(forbidden.ok, false);
    if (!forbidden.ok) {
      assert.equal(forbidden.code, "FORBIDDEN_CLUB");
    }

    // Station already occupied
    const occupied = startTrainingSession({
      state,
      policy: { ...policy, clubSlotLimit: 5 },
      actor,
      playerId: freePlayer.id,
      stationId: "finishing",
      drillId: "drill-finishing-clinical",
      nowIso: NOW_ISO,
    });
    assert.equal(occupied.ok, false);
    if (!occupied.ok) {
      assert.equal(occupied.code, "STATION_OCCUPIED");
    }

    // Player already training
    const busyPlayerId = state.sessions[0]!.playerId;
    const busyErr = startTrainingSession({
      state,
      policy: { ...policy, clubSlotLimit: 5 },
      actor,
      playerId: busyPlayerId,
      stationId: "goalkeeping",
      drillId: "drill-gk-reflexes",
      nowIso: NOW_ISO,
    });
    assert.equal(busyErr.ok, false);
    if (!busyErr.ok) {
      assert.equal(busyErr.code, "PLAYER_ALREADY_TRAINING");
    }
  });

  it("blocks stats at PES 6 cap 99, duplicate special skills, and disallowed categories", () => {
    const { scenario, club } = getTestClub("5");
    const policy = buildFederationTrainingPolicy({
      federationId: scenario.federationId,
    });
    const state = buildInitialClubTrainingState({
      federationId: scenario.federationId,
      club,
      policy,
    });

    const samplePlayer = state.players[0]!;
    const maxedPlayer = {
      ...samplePlayer,
      attributes: {
        ...samplePlayer.attributes,
        shotAccuracy: PES6_ATTRIBUTE_CAP,
        shotTechnique: PES6_ATTRIBUTE_CAP,
        attack: PES6_ATTRIBUTE_CAP,
      },
      specialSkills: ["artilheiro" as const],
    };

    const statsDrill = TRAINING_DRILL_MAP["drill-finishing-clinical"]!;
    const capCheck = evaluateDrillEligibilityForPlayer({
      player: maxedPlayer,
      drill: statsDrill,
      policy,
    });
    assert.equal(capCheck.eligible, false);

    const dupSkillDrill = TRAINING_DRILL_MAP["skill-artilheiro"]!;
    const skillCheck = evaluateDrillEligibilityForPlayer({
      player: maxedPlayer,
      drill: dupSkillDrill,
      policy,
    });
    assert.equal(skillCheck.eligible, false);

    const noSkillsPolicy = { ...policy, allowSpecialSkills: false };
    const categoryCheck = evaluateDrillEligibilityForPlayer({
      player: { ...samplePlayer, specialSkills: [] },
      drill: dupSkillDrill,
      policy: noSkillsPolicy,
    });
    assert.equal(categoryCheck.eligible, false);
  });

  it("runs full training lifecycle: deploy -> accelerate -> advance cycles -> claim evolution -> free station", () => {
    const { scenario, club } = getTestClub("5");
    const policy = buildFederationTrainingPolicy({
      federationId: scenario.federationId,
      override: { clubSlotLimit: 6, durationMultiplier: "1" },
    });
    const initial = buildInitialClubTrainingState({
      federationId: scenario.federationId,
      club,
      policy,
    });
    const actor: TrainingActor = {
      clubId: club.id,
      displayName: "Você (Técnico)",
      role: "owner",
    };

    const freePlayer = initial.players.find(
      (player) =>
        !getPlayerActiveSession(initial, player.id) &&
        !player.specialSkills.includes("drible_tatico"),
    );
    assert.ok(freePlayer);

    // 1. Deploy special skill drill on dribbling_wing (base 5 cycles)
    const started = startTrainingSession({
      state: initial,
      policy,
      actor,
      playerId: freePlayer.id,
      stationId: "dribbling_wing",
      drillId: "skill-drible_tatico",
      nowIso: NOW_ISO,
    });
    assert.equal(started.ok, true);
    if (!started.ok || !started.highlightedSessionId) return;
    const sessionId = started.highlightedSessionId;
    assert.ok(getSessionAtStation(started.state, "dribbling_wing"));

    // 2. Accelerate session (-1 cycle: 5 -> 4)
    const accel = accelerateTrainingSession({
      state: started.state,
      policy,
      actor,
      sessionId,
      nowIso: NOW_ISO,
    });
    assert.equal(accel.ok, true);
    if (!accel.ok) return;
    const accelSession = accel.state.sessions.find((s) => s.id === sessionId)!;
    assert.equal(accelSession.cyclesRequired, 4);
    assert.equal(accelSession.accelerated, true);

    // Double acceleration blocked
    const secondAccel = accelerateTrainingSession({
      state: accel.state,
      policy,
      actor,
      sessionId,
      nowIso: NOW_ISO,
    });
    assert.equal(secondAccel.ok, false);

    // 3. Advance 4 cycles -> transitions to ready_to_claim
    let currentState = accel.state;
    for (let i = 0; i < 4; i += 1) {
      const advanced = advanceTrainingCycle({
        state: currentState,
        policy,
        actor,
        nowIso: NOW_ISO,
      });
      assert.equal(advanced.ok, true);
      if (advanced.ok) {
        currentState = advanced.state;
      }
    }
    const readySession = currentState.sessions.find((s) => s.id === sessionId)!;
    assert.equal(readySession.status, "ready_to_claim");
    assert.equal(readySession.cyclesCompleted, 4);

    // 4. Complete & apply evolution
    const completed = completeTrainingSession({
      state: currentState,
      policy,
      actor,
      sessionId,
      nowIso: NOW_ISO,
    });
    assert.equal(completed.ok, true);
    if (!completed.ok) return;

    const evolvedPlayer = completed.state.players.find(
      (p) => p.id === freePlayer.id,
    )!;
    assert.equal(evolvedPlayer.specialSkills.includes("drible_tatico"), true);
    assert.equal(evolvedPlayer.completedDrillsCount, 1);
    assert.equal(getSessionAtStation(completed.state, "dribbling_wing"), null);
    assert.equal(
      completed.state.completedHistory[0]?.unlockedSkillId,
      "drible_tatico",
    );
  });

  it("cancels active session cleanly and supports assistant auto-assignment + KPI calculation", () => {
    const { scenario, club } = getTestClub("5");
    const policy = buildFederationTrainingPolicy({
      federationId: scenario.federationId,
      override: { clubSlotLimit: 5 },
    });
    const initial = buildInitialClubTrainingState({
      federationId: scenario.federationId,
      club,
      policy,
    });
    const actor: TrainingActor = {
      clubId: club.id,
      displayName: "Técnico",
      role: "owner",
    };

    const beforeKpi = computeTrainingKpiSummary(initial, policy);
    assert.equal(beforeKpi.activeSessionsCount, 3);
    assert.equal(beforeKpi.maxSlots, 5);

    const autoAssigned = autoAssignAssistantDrill({
      state: initial,
      policy,
      actor,
      nowIso: NOW_ISO,
    });
    assert.equal(autoAssigned.ok, true);
    if (!autoAssigned.ok || !autoAssigned.highlightedSessionId) return;
    assert.equal(getActiveSessions(autoAssigned.state).length, 4);

    const cancelled = cancelTrainingSession({
      state: autoAssigned.state,
      actor,
      sessionId: autoAssigned.highlightedSessionId,
      nowIso: NOW_ISO,
    });
    assert.equal(cancelled.ok, true);
    if (!cancelled.ok) return;
    assert.equal(getActiveSessions(cancelled.state).length, 3);
    assert.equal(cancelled.state.auditLog[0]?.action, "session_cancelled");
  });
});
