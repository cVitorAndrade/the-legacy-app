import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OnboardingClub } from "../federations/_shared/club-assignment";
import { deriveKickoffLabelForMatch } from "../federations/_shared/user-memberships";
import { getCatalogOnboardingScenarioById } from "../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import {
  buildDivisionStandings,
  buildUpcomingFixtures,
  computeClubFinanceBreakdown,
  computeClubWinRate,
  computeDivisionOccupancy,
  computeFederationOccupancy,
  formatAuditTimestampBr,
  getFederationCatalogMetadata,
} from "./active-federation-dashboard-utils";

function makeClub(overrides: Partial<OnboardingClub> & { id: string; name: string }): OnboardingClub {
  return {
    abbreviation: overrides.id.toUpperCase().slice(0, 3),
    logoUrl: "",
    divisionId: "div-1",
    divisionName: "Série A Elite",
    divisionLevel: 1,
    budget: 100_000_000,
    currencySymbol: "€",
    averageOvr: 82.0,
    squadCount: 20,
    highlightPlayers: [],
    standing: null,
    isEconomyFrozen: false,
    managerId: "mgr-1",
    managerName: "Técnico",
    managerUsername: "tecnico",
    version: 1,
    ...overrides,
  };
}

describe("active-federation-dashboard-utils", () => {
  it("sorts division standings by position, points, wins, OVR and name without mutating input", () => {
    const c1 = makeClub({
      id: "mil",
      name: "AC Milan",
      standing: { position: 2, played: 10, points: 22, wins: 7, draws: 1, losses: 2 },
      averageOvr: 84.0,
    });
    const c2 = makeClub({
      id: "rma",
      name: "Real Madrid",
      standing: { position: 1, played: 10, points: 26, wins: 8, draws: 2, losses: 0 },
      averageOvr: 85.2,
    });
    const c3 = makeClub({
      id: "bar",
      name: "Barcelona",
      divisionId: "div-2",
      divisionName: "Série B",
      standing: { position: 1, played: 10, points: 28, wins: 9, draws: 1, losses: 0 },
    });
    const c4 = makeClub({
      id: "int",
      name: "Inter",
      standing: null,
      averageOvr: 83.5,
    });

    const input = [c1, c2, c3, c4];
    const standings = buildDivisionStandings(input, "div-1");

    assert.deepEqual(
      standings.map((club) => club.id),
      ["rma", "mil", "int"],
    );
    // Input array order must remain unchanged
    assert.deepEqual(
      input.map((club) => club.id),
      ["mil", "rma", "bar", "int"],
    );
  });

  it("builds upcoming fixtures prioritizing rivals from the same division", () => {
    const myClub = makeClub({
      id: "juv",
      name: "Juventus",
      standing: { position: 2, played: 10, points: 24, wins: 7, draws: 3, losses: 0 },
    });
    const rival1 = makeClub({ id: "mil", name: "AC Milan", divisionId: "div-1" });
    const rival2 = makeClub({ id: "int", name: "Inter", divisionId: "div-1" });
    const otherDiv = makeClub({ id: "val", name: "Valencia", divisionId: "div-2" });

    const fixtures = buildUpcomingFixtures(myClub, [myClub, rival1, rival2, otherDiv], 3);
    assert.equal(fixtures.length, 2);
    assert.equal(fixtures[0]?.opponent.id, "mil");
    assert.equal(fixtures[0]?.roundLabel, "Rodada 11");
    assert.equal(fixtures[0]?.isNext, true);
    assert.equal(
      fixtures[0]?.kickoffLabel,
      deriveKickoffLabelForMatch(myClub.name, rival1.name, 0),
    );
    assert.equal(fixtures[1]?.opponent.id, "int");
    assert.equal(fixtures[1]?.roundLabel, "Rodada 12");
    assert.equal(fixtures[1]?.isNext, false);
  });

  it("generates unique 1..N standing positions per division in catalog scenarios", () => {
    for (const federationId of ["1", "3", "5"]) {
      const scenario = getCatalogOnboardingScenarioById(federationId);
      assert.ok(scenario);
      for (const division of scenario.divisions) {
        const divClubs = buildDivisionStandings(scenario.clubs, division.id);
        const positions = divClubs
          .map((club) => club.standing?.position)
          .filter((pos): pos is number => pos !== undefined);
        const uniquePositions = new Set(positions);
        assert.equal(uniquePositions.size, positions.length);
        assert.deepEqual(
          positions,
          Array.from({ length: positions.length }, (_, i) => i + 1),
        );
      }
    }
  });

  it("computes club finance breakdown safely for positive and zero/negative budgets", () => {
    const positive = computeClubFinanceBreakdown(100_000_000);
    assert.equal(positive.totalBudget, 100_000_000);
    assert.equal(positive.estimatedPayroll, 18_000_000);
    assert.equal(positive.transferMargin, 82_000_000);
    assert.equal(positive.payrollPercent, 18);
    assert.equal(positive.marginPercent, 82);

    const zero = computeClubFinanceBreakdown(0);
    assert.equal(zero.totalBudget, 0);
    assert.equal(zero.payrollPercent, 0);
    assert.equal(zero.marginPercent, 0);

    const negative = computeClubFinanceBreakdown(-500);
    assert.equal(negative.totalBudget, 0);
    assert.equal(negative.transferMargin, 0);
  });

  it("computes federation/division occupancy, win rate, audit timestamps, and catalog metadata", () => {
    const clubs = [
      makeClub({ id: "a", name: "A", divisionId: "d1", managerId: "u1" }),
      makeClub({ id: "b", name: "B", divisionId: "d1", managerId: null }),
      makeClub({ id: "c", name: "C", divisionId: "d2", managerId: "u2" }),
      makeClub({ id: "d", name: "D", divisionId: "d2", managerId: "u3" }),
    ];

    const totalOcc = computeFederationOccupancy(clubs);
    assert.equal(totalOcc.totalClubs, 4);
    assert.equal(totalOcc.occupiedClubs, 3);
    assert.equal(totalOcc.vacantClubs, 1);
    assert.equal(totalOcc.occupancyPercent, 75);

    const d1Occ = computeDivisionOccupancy({ id: "d1" }, clubs);
    assert.equal(d1Occ.occupiedClubs, 1);
    assert.equal(d1Occ.totalClubs, 2);
    assert.equal(d1Occ.occupancyPercent, 50);

    assert.equal(
      computeClubWinRate({ position: 1, played: 10, points: 24, wins: 7, draws: 3, losses: 0 }),
      80,
    );
    assert.equal(
      computeClubWinRate({ position: 1, played: 0, points: 0, wins: 0, draws: 0, losses: 0 }),
      null,
    );
    assert.equal(computeClubWinRate(null), null);

    assert.equal(formatAuditTimestampBr("2026-12-01T15:30:00.000Z"), "01/12 12:30");
    assert.equal(formatAuditTimestampBr("invalid-date"), "—");

    const fed1Meta = getFederationCatalogMetadata("1");
    assert.equal(fed1Meta.verified, true);
    assert.equal(fed1Meta.connectionType, "PES6J Server");
    assert.ok(fed1Meta.description && fed1Meta.description.length > 10);

    const unknownMeta = getFederationCatalogMetadata("unknown-id");
    assert.equal(unknownMeta.description, null);
    assert.equal(unknownMeta.verified, false);
  });
});
