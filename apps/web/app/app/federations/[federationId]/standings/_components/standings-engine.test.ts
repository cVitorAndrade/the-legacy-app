import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  OnboardingClub,
  OnboardingDivision,
} from "../../../_shared/club-assignment";
import type { FederationCompetitionPreview } from "../../../../../../types/federation-catalog";
import {
  buildCompetitionZones,
  buildDivisionIndividualRankings,
  buildDivisionSummaryMetrics,
  buildEnrichedDivisionTable,
  buildScopedStandingView,
  getZoneForPosition,
  isStandingRankingSlug,
} from "./standings-engine";

function makeStandingsTestScenario(options: {
  federationId: string;
  playedRounds: number;
}): {
  federationId: string;
  divisions: OnboardingDivision[];
  clubs: OnboardingClub[];
  competitions: FederationCompetitionPreview[];
} {
  const divisions: OnboardingDivision[] = [
    {
      id: "div-a",
      name: "Série A Elite",
      acronym: "SER-A",
      divisionLevel: 1,
      color: "#9cff93",
      clubsCount: 8,
    },
    {
      id: "div-b",
      name: "Série B Acesso",
      acronym: "SER-B",
      divisionLevel: 2,
      color: "#00e3fd",
      clubsCount: 8,
    },
  ];

  const clubNames = [
    ["Real Madrid", "RMA"],
    ["Barcelona", "BAR"],
    ["AC Milan", "MIL"],
    ["Inter Milan", "INT"],
    ["Juventus", "JUV"],
    ["Liverpool", "LIV"],
    ["Arsenal", "ARS"],
    ["Chelsea", "CHE"],
  ] as const;

  const clubs: OnboardingClub[] = clubNames.map(([name, abbr], idx) => {
    const wins =
      options.playedRounds > 0
        ? Math.max(0, options.playedRounds - idx - 2)
        : 0;
    const draws = options.playedRounds > 0 ? Math.min(2, options.playedRounds - wins) : 0;
    const losses = Math.max(0, options.playedRounds - wins - draws);
    return {
      id: abbr.toLowerCase(),
      name,
      abbreviation: abbr,
      logoUrl: "",
      divisionId: "div-a",
      divisionName: "Série A Elite",
      divisionLevel: 1,
      budget: 100_000_000,
      currencySymbol: "€",
      averageOvr: 84 - idx * 0.5,
      squadCount: 20,
      highlightPlayers: [],
      standing:
        options.playedRounds > 0
          ? {
              position: idx + 1,
              played: options.playedRounds,
              points: wins * 3 + draws,
              wins,
              draws,
              losses,
            }
          : null,
      isEconomyFrozen: false,
      managerId: `mgr-${idx + 1}`,
      managerName: `Técnico ${idx + 1}`,
      managerUsername: `tec${idx + 1}`,
      version: 1,
    };
  });

  const competitions: FederationCompetitionPreview[] = [
    { id: "cup-1", name: "Copa Legacy", type: "cup", clubsCount: 16 },
    { id: "cup-2", name: "Copa Secundária", type: "cup", clubsCount: 16 },
  ];

  return {
    federationId: options.federationId,
    divisions,
    clubs,
    competitions,
  };
}

describe("standings-engine", () => {
  it("validates supported ranking slugs strictly", () => {
    assert.equal(isStandingRankingSlug("scorers"), true);
    assert.equal(isStandingRankingSlug("assists"), true);
    assert.equal(isStandingRankingSlug("goalkeepers"), true);
    assert.equal(isStandingRankingSlug("ratings"), true);
    assert.equal(isStandingRankingSlug("discipline"), true);
    assert.equal(isStandingRankingSlug("unknown"), false);
    assert.equal(isStandingRankingSlug(""), false);
  });

  it("produces non-overlapping, ordered competition zones for any division size from 2 to 20", () => {
    const divisions = [
      { id: "d1", name: "Série A Elite", divisionLevel: 1 },
      { id: "d2", name: "Série B Acesso", divisionLevel: 2 },
      { id: "d3", name: "Série C", divisionLevel: 3 },
    ];
    const competitions = [
      { name: "Champions Firebird", type: "cup" as const, clubsCount: 16 },
      { name: "Copa Sul-Americana", type: "cup" as const, clubsCount: 16 },
    ];

    for (const division of divisions) {
      for (const totalClubs of [2, 4, 6, 8, 10, 12, 16, 20]) {
        const zones = buildCompetitionZones({
          totalClubs,
          division,
          allDivisions: divisions,
          competitions,
        });

        assert.ok(zones.length >= 1, `expected zones for ${division.id} (${totalClubs})`);

        for (let i = 0; i < zones.length; i += 1) {
          const current = zones[i]!;
          assert.ok(current.fromPosition >= 1);
          assert.ok(current.toPosition >= current.fromPosition);
          assert.ok(current.toPosition <= totalClubs);

          if (i > 0) {
            const previous = zones[i - 1]!;
            assert.ok(
              previous.toPosition < current.fromPosition,
              `zones overlapped in ${division.id} with ${totalClubs} clubs`,
            );
          }
        }
      }
    }

    // 1ª divisão com 12 clubes deve ter Copa Principal (1-4), 2ª Copa (5-6), Playoff (10) e Z2 (11-12)
    const top12 = buildCompetitionZones({
      totalClubs: 12,
      division: divisions[0]!,
      allDivisions: divisions,
      competitions,
    });
    assert.equal(getZoneForPosition(top12, 1)?.kind, "primary_cup");
    assert.equal(getZoneForPosition(top12, 4)?.kind, "primary_cup");
    assert.equal(getZoneForPosition(top12, 5)?.kind, "secondary_cup");
    assert.equal(getZoneForPosition(top12, 8), null);
    assert.equal(getZoneForPosition(top12, 10)?.kind, "relegation_playoff");
    assert.equal(getZoneForPosition(top12, 12)?.kind, "relegation");
  });

  it("keeps home + away splits mathematically equal to overall standings and deterministic", () => {
    const scenario = makeStandingsTestScenario({
      federationId: "fed-standings-5",
      playedRounds: 10,
    });
    const division = scenario.divisions[0]!;

    const first = buildEnrichedDivisionTable({
      federationId: scenario.federationId,
      clubs: scenario.clubs,
      division,
      allDivisions: scenario.divisions,
      competitions: scenario.competitions,
    });

    const second = buildEnrichedDivisionTable({
      federationId: scenario.federationId,
      clubs: scenario.clubs,
      division,
      allDivisions: scenario.divisions,
      competitions: scenario.competitions,
    });

    assert.deepEqual(first, second);
    assert.ok(first.rows.length >= 6);

    for (const row of first.rows) {
      assert.equal(row.home.played + row.away.played, row.played);
      assert.equal(row.home.wins + row.away.wins, row.wins);
      assert.equal(row.home.draws + row.away.draws, row.draws);
      assert.equal(row.home.losses + row.away.losses, row.losses);
      assert.equal(row.home.goalsFor + row.away.goalsFor, row.goalsFor);
      assert.equal(row.home.goalsAgainst + row.away.goalsAgainst, row.goalsAgainst);
      assert.equal(row.home.points + row.away.points, row.points);
      assert.equal(row.goalsFor - row.goalsAgainst, row.goalDifference);
      assert.ok(row.goalsFor >= row.wins);
      assert.ok(row.goalsAgainst >= row.losses);

      if (row.losses === 0) {
        assert.equal(row.form.includes("L"), false);
      }
      assert.equal(row.recentMatches.length, row.form.length);
      for (let m = 0; m < row.recentMatches.length; m += 1) {
        const match = row.recentMatches[m]!;
        assert.equal(match.outcome, row.form[m]);
        if (match.outcome === "W") assert.ok(match.clubScore > match.opponentScore);
        if (match.outcome === "D") assert.equal(match.clubScore, match.opponentScore);
        if (match.outcome === "L") assert.ok(match.clubScore < match.opponentScore);
      }
    }

    const homeView = buildScopedStandingView(first.rows, first.zones, "home");
    assert.equal(homeView.length, first.rows.length);
    for (let i = 1; i < homeView.length; i += 1) {
      assert.ok(homeView[i - 1]!.points >= homeView[i]!.points);
    }
    for (const entry of homeView) {
      assert.equal(entry.form.length, Math.min(5, entry.played));
      assert.equal(entry.recentMatches.length, entry.form.length);
      assert.equal(
        entry.recentMatches.every((m) => m.isHome === true),
        true,
      );
      if (entry.wins === 0) assert.equal(entry.form.includes("W"), false);
      if (entry.losses === 0) assert.equal(entry.form.includes("L"), false);
    }

    const summary = buildDivisionSummaryMetrics(first.rows);
    assert.equal(summary.hasSeasonStarted, true);
    assert.equal(summary.currentRound, 10);
    assert.equal(summary.totalRounds, (first.rows.length - 1) * 2);
    assert.ok(summary.bestAttack !== null);
    assert.ok(summary.bestDefense !== null);
  });

  it("generates coherent individual rankings bounded by club stats and handles pre-season cleanly", () => {
    const scenario = makeStandingsTestScenario({
      federationId: "fed-standings-5",
      playedRounds: 10,
    });
    const division = scenario.divisions[0]!;

    const { rows } = buildEnrichedDivisionTable({
      federationId: scenario.federationId,
      clubs: scenario.clubs,
      division,
      allDivisions: scenario.divisions,
      competitions: scenario.competitions,
    });

    const rankings = buildDivisionIndividualRankings({
      federationId: scenario.federationId,
      rows,
    });

    assert.equal(rankings.hasSeasonStarted, true);
    assert.ok(rankings.topScorers.length > 0);
    assert.ok(rankings.topAssists.length > 0);
    assert.equal(rankings.topGoalkeepers.length, rows.length);
    assert.ok(rankings.topRatings.length > 0);
    assert.equal(rankings.clubFairPlay.length, rows.length);

    // Soma de gols dos atletas de um clube não pode exceder os gols pró do clube
    for (const row of rows) {
      const clubPlayers = rankings.topScorers.filter(
        (player) => player.clubId === row.club.id,
      );
      const sumGoals = clubPlayers.reduce((acc, p) => acc + p.goals, 0);
      assert.ok(sumGoals <= row.goalsFor);

      const gk = rankings.topGoalkeepers.find((p) => p.clubId === row.club.id);
      assert.ok(gk);
      assert.equal(gk.goalsConceded, row.goalsAgainst);
      assert.ok(gk.cleanSheets <= row.played);
    }

    // Pré-temporada (0 jogos disputados)
    const preSeasonScenario = makeStandingsTestScenario({
      federationId: "fed-standings-pre",
      playedRounds: 0,
    });
    const preDiv = preSeasonScenario.divisions[0]!;
    const preTable = buildEnrichedDivisionTable({
      federationId: preSeasonScenario.federationId,
      clubs: preSeasonScenario.clubs,
      division: preDiv,
      allDivisions: preSeasonScenario.divisions,
      competitions: preSeasonScenario.competitions,
    });
    const preRankings = buildDivisionIndividualRankings({
      federationId: preSeasonScenario.federationId,
      rows: preTable.rows,
    });
    assert.equal(preRankings.hasSeasonStarted, false);
    assert.equal(preRankings.topScorers.length, 0);
    assert.ok(preTable.zones.length > 0);
  });
});
