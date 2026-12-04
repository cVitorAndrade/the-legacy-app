import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCatalogOnboardingScenarioById } from "../../onboarding/_components/onboarding-mock-data";
import { buildInitialClubSquadState } from "./squad-engine";
import {
  buildSquadStorageKey,
  parsePersistedClubSquadState,
} from "./squad-store";

describe("squad-store", () => {
  const scenario = getCatalogOnboardingScenarioById("5")!;
  const club =
    scenario.clubs.find((c) => c.id === scenario.initialMemberClubId) ??
    scenario.clubs[0]!;
  const validState = buildInitialClubSquadState({
    federationId: scenario.federationId,
    club,
  });

  it("accepts valid squad state matching federationId and clubId", () => {
    const parsed = parsePersistedClubSquadState(
      structuredClone(validState),
      scenario.federationId,
      club.id,
    );
    assert.ok(parsed);
    assert.equal(parsed.federationId, scenario.federationId);
    assert.equal(parsed.clubId, club.id);
    assert.ok(buildSquadStorageKey("fed/1", "club:2").includes("fed%2F1:club%3A2"));
  });

  it("rejects mismatched federationId or clubId (multi-tenant isolation)", () => {
    assert.equal(
      parsePersistedClubSquadState(structuredClone(validState), "999", club.id),
      null,
    );
    assert.equal(
      parsePersistedClubSquadState(
        structuredClone(validState),
        scenario.federationId,
        "other-club",
      ),
      null,
    );
  });

  it("rejects corrupted invariants: duplicate shirts, duplicate starters, custom GK, bench set-piece taker, and duplicate quick strategies", () => {
    // 1. Camisas duplicadas
    const dupShirts = structuredClone(validState);
    dupShirts.players[1]!.shirtNumber = dupShirts.players[0]!.shirtNumber;
    assert.equal(
      parsePersistedClubSquadState(dupShirts, scenario.federationId, club.id),
      null,
    );

    // 2. Mesmo jogador escalado em 2 vagas
    const dupStarter = structuredClone(validState);
    dupStarter.plans.plan_a.slots[2]!.playerId =
      dupStarter.plans.plan_a.slots[1]!.playerId;
    assert.equal(
      parsePersistedClubSquadState(dupStarter, scenario.federationId, club.id),
      null,
    );

    // 3. Goleiro marcado como customizado
    const movedGk = structuredClone(validState);
    movedGk.plans.plan_a.slots[0]!.isCustomPosition = true;
    assert.equal(
      parsePersistedClubSquadState(movedGk, scenario.federationId, club.id),
      null,
    );

    // 4. Capitão do banco (não titular)
    const starterIds = new Set(
      validState.plans.plan_a.slots.map((s) => s.playerId),
    );
    const benchPlayer = validState.players.find((p) => !starterIds.has(p.id))!;
    const benchCaptain = structuredClone(validState);
    benchCaptain.plans.plan_a.setPieces.captain = benchPlayer.id;
    assert.equal(
      parsePersistedClubSquadState(benchCaptain, scenario.federationId, club.id),
      null,
    );

    // 5. Estratégias rápidas duplicadas
    const dupStrategy = structuredClone(validState);
    dupStrategy.plans.plan_a.instructions.quickStrategies = [
      "wing_play",
      "wing_play",
    ];
    assert.equal(
      parsePersistedClubSquadState(dupStrategy, scenario.federationId, club.id),
      null,
    );
  });
});
