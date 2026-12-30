import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { UserFederationClubSummary } from "../federations/_shared/user-memberships";
import {
  buildDivisionStandings,
  computeClubWinRate,
  computeDivisionOccupancy,
  computeFederationOccupancy,
  formatAuditTimestamp,
  resolveDashboardStandingRowZone,
} from "./active-federation-dashboard-utils";

function makeClub(
  overrides: Partial<UserFederationClubSummary> & { id: string; name: string },
): UserFederationClubSummary {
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
    managerId: "mem-1",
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
      standing: {
        position: 2,
        played: 10,
        points: 22,
        wins: 7,
        draws: 1,
        losses: 2,
      },
      averageOvr: 84.0,
    });
    const c2 = makeClub({
      id: "rma",
      name: "Real Madrid",
      standing: {
        position: 1,
        played: 10,
        points: 26,
        wins: 8,
        draws: 2,
        losses: 0,
      },
      averageOvr: 85.2,
    });
    const c3 = makeClub({
      id: "bar",
      name: "Barcelona",
      divisionId: "div-2",
      divisionName: "Série B",
      standing: {
        position: 1,
        played: 10,
        points: 28,
        wins: 9,
        draws: 1,
        losses: 0,
      },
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
    assert.deepEqual(
      input.map((club) => club.id),
      ["mil", "rma", "bar", "int"],
    );
  });

  it("CMP-FMT-01 / CMP-ZON-01 / A02-12: resolve zonas reais da classificação sem hardcode de top 4 / Z-4", () => {
    const serieA = {
      format: "points" as const,
      promotionSlots: 0,
      relegationSlots: 2,
      knockoutQualifiers: null,
    };
    assert.equal(
      resolveDashboardStandingRowZone({
        rankNumber: 1,
        totalClubs: 8,
        division: serieA,
      }),
      "neutral",
    );
    assert.equal(
      resolveDashboardStandingRowZone({
        rankNumber: 6,
        totalClubs: 8,
        division: serieA,
      }),
      "neutral",
    );
    assert.equal(
      resolveDashboardStandingRowZone({
        rankNumber: 7,
        totalClubs: 8,
        division: serieA,
      }),
      "relegation",
    );

    const serieB = {
      format: "points" as const,
      promotionSlots: 2,
      relegationSlots: 0,
      knockoutQualifiers: null,
    };
    assert.equal(
      resolveDashboardStandingRowZone({
        rankNumber: 2,
        totalClubs: 8,
        division: serieB,
      }),
      "promotion",
    );
    assert.equal(
      resolveDashboardStandingRowZone({
        rankNumber: 3,
        totalClubs: 8,
        division: serieB,
      }),
      "neutral",
    );

    const playoffsLeague = {
      format: "points_knockout" as const,
      promotionSlots: 0,
      relegationSlots: 1,
      knockoutQualifiers: 4,
    };
    assert.equal(
      resolveDashboardStandingRowZone({
        rankNumber: 4,
        totalClubs: 10,
        division: playoffsLeague,
      }),
      "knockout",
    );
    assert.equal(
      resolveDashboardStandingRowZone({
        rankNumber: 10,
        totalClubs: 10,
        division: playoffsLeague,
      }),
      "relegation",
    );
    assert.equal(
      resolveDashboardStandingRowZone({
        rankNumber: 1,
        totalClubs: 10,
        division: null,
      }),
      "neutral",
    );
  });

  it("PLT-TIM-01 / A02-19: calcula ocupação, aproveitamento e formata timestamp no fuso da federação com fallback seguro", () => {
    const clubs = [
      makeClub({ id: "a", name: "A", divisionId: "d1", managerId: "m1" }),
      makeClub({ id: "b", name: "B", divisionId: "d1", managerId: null }),
      makeClub({ id: "c", name: "C", divisionId: "d2", managerId: "m2" }),
      makeClub({ id: "d", name: "D", divisionId: null, managerId: "m3" }),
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
      computeClubWinRate({
        position: 1,
        played: 10,
        points: 24,
        wins: 7,
        draws: 3,
        losses: 0,
      }),
      80,
    );
    assert.equal(
      computeClubWinRate({
        position: 1,
        played: 0,
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
      }),
      null,
    );
    assert.equal(computeClubWinRate(null), null);

    // 15:30 UTC em America/Sao_Paulo = 12:30; em Europe/Lisbon (dezembro, UTC+0) = 15:30
    assert.equal(
      formatAuditTimestamp("2026-12-01T15:30:00.000Z", "America/Sao_Paulo"),
      "01/12 12:30",
    );
    assert.equal(
      formatAuditTimestamp("2026-12-01T15:30:00.000Z", "Europe/Lisbon"),
      "01/12 15:30",
    );
    // Fuso inválido cai em fallback seguro sem lançar exceção
    assert.match(
      formatAuditTimestamp("2026-12-01T15:30:00.000Z", "Invalid/Zone"),
      /^\d{2}\/\d{2} \d{2}:\d{2}$/,
    );
    assert.equal(formatAuditTimestamp("invalid-date", "America/Sao_Paulo"), "—");
  });
});
