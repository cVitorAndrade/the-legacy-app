import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  OnboardingClub,
  OnboardingDivision,
} from "../../../_shared/club-assignment";
import type { OnboardingCup } from "../../../../../../types/competitions";
import {
  buildCupStandingsView,
  buildFederationCompetitionOptions,
} from "./cup-engine";

function makeCupTestScenario(options: {
  federationId: string;
  playedRounds: number;
  cups: OnboardingCup[];
}): {
  federationId: string;
  divisions: OnboardingDivision[];
  cups: OnboardingCup[];
  clubs: OnboardingClub[];
  initialMemberClubId: string;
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

  const clubs: OnboardingClub[] = Array.from({ length: 16 }, (_, idx) => {
    const div = idx < 8 ? divisions[0]! : divisions[1]!;
    const abbr = `C${String(idx + 1).padStart(2, "0")}`;
    return {
      id: `club-${idx + 1}`,
      name: `Clube ${idx + 1}`,
      abbreviation: abbr,
      logoUrl: "",
      divisionId: div.id,
      divisionName: div.name,
      divisionLevel: div.divisionLevel,
      budget: 100_000_000,
      currencySymbol: "€",
      averageOvr: 85 - idx * 0.4,
      squadCount: 20,
      highlightPlayers: [
        {
          id: `p-${idx + 1}-gk`,
          name: `Goleiro ${idx + 1}`,
          position: "GK",
          overall: 84,
        },
        {
          id: `p-${idx + 1}-mid`,
          name: `Meia ${idx + 1}`,
          position: "AMF",
          overall: 86,
        },
        {
          id: `p-${idx + 1}-fwd`,
          name: `Atacante ${idx + 1}`,
          position: "CF",
          overall: 88,
        },
      ],
      standing:
        options.playedRounds > 0
          ? {
              position: (idx % 8) + 1,
              played: options.playedRounds,
              points: Math.max(3, 24 - (idx % 8) * 3),
              wins: Math.max(1, 8 - (idx % 8)),
              draws: 1,
              losses: Math.max(0, options.playedRounds - Math.max(1, 8 - (idx % 8)) - 1),
            }
          : null,
      isEconomyFrozen: false,
      managerId: `mgr-${idx + 1}`,
      managerName: `Técnico ${idx + 1}`,
      managerUsername: `tec${idx + 1}`,
      version: 1,
    };
  });

  return {
    federationId: options.federationId,
    divisions,
    cups: options.cups,
    clubs,
    initialMemberClubId: clubs[0]!.id,
  };
}

const SAMPLE_CUPS: OnboardingCup[] = [
  {
    id: "cup-champions",
    name: "Champions Legacy",
    acronym: "CHL",
    category: "main",
    cupFormat: "groups_knockout",
    totalSlots: 16,
    groupsCount: 4,
    advancePerGroup: 2,
    knockoutLegs: "two_legs",
    finalLegs: "single_leg",
    knockoutTiebreak: "extra_time_penalties",
    awayGoalsRule: false,
    thirdPlaceMatch: false,
    qualificationSummary: "Top 16 clubes da federação",
  },
  {
    id: "cup-secondary",
    name: "Copa Secundária",
    acronym: "CSC",
    category: "secondary",
    cupFormat: "knockout",
    totalSlots: 16,
    groupsCount: 0,
    advancePerGroup: 0,
    knockoutLegs: "two_legs",
    finalLegs: "single_leg",
    knockoutTiebreak: "penalties_direct",
    awayGoalsRule: false,
    thirdPlaceMatch: false,
    qualificationSummary: "Todos os clubes da federação",
  },
];

describe("cup-engine", () => {
  it("lists both league divisions and cups in unified competition options", () => {
    const scenario = makeCupTestScenario({
      federationId: "fed-cup-5",
      playedRounds: 10,
      cups: SAMPLE_CUPS,
    });
    assert.ok(scenario.divisions.length >= 2);
    assert.ok(scenario.cups.length >= 2);

    const options = buildFederationCompetitionOptions({
      federationId: scenario.federationId,
      divisions: scenario.divisions,
      cups: scenario.cups,
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
      isLiveDraftPending: false,
    });

    const leagues = options.filter((o) => o.kind === "league");
    const cups = options.filter((o) => o.kind === "cup");

    assert.equal(leagues.length, scenario.divisions.length);
    assert.equal(cups.length, scenario.cups.length);
    assert.equal(leagues[0]?.hasUserClub, true);
    assert.equal(leagues[1]?.hasUserClub, false);
    assert.equal(cups[0]?.hasUserClub, true);
  });

  it("builds deterministic groups + knockout cup with balanced group goal totals and valid bracket progression", () => {
    const scenario = makeCupTestScenario({
      federationId: "fed-cup-5",
      playedRounds: 10,
      cups: SAMPLE_CUPS,
    });
    const championsCup = scenario.cups.find(
      (c) => c.cupFormat === "groups_knockout",
    );
    assert.ok(championsCup);

    const first = buildCupStandingsView({
      federationId: scenario.federationId,
      cup: championsCup,
      allCups: scenario.cups,
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
    });

    const second = buildCupStandingsView({
      federationId: scenario.federationId,
      cup: championsCup,
      allCups: scenario.cups,
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
    });

    assert.deepEqual(first, second);
    assert.equal(first.hasStarted, true);
    assert.equal(first.groups.length, 4);

    // Em cada grupo, soma de GP === soma de GC e soma de vitórias === soma de derrotas
    for (const group of first.groups) {
      assert.equal(group.rows.length, 4);
      const sumGF = group.rows.reduce((acc, r) => acc + r.goalsFor, 0);
      const sumGA = group.rows.reduce((acc, r) => acc + r.goalsAgainst, 0);
      const sumW = group.rows.reduce((acc, r) => acc + r.wins, 0);
      const sumL = group.rows.reduce((acc, r) => acc + r.losses, 0);
      assert.equal(sumGF, sumGA);
      assert.equal(sumW, sumL);

      // Faixas laterais dos grupos: 1º-2º classificam, 3º transfere (há 2ª copa), 4º eliminado
      assert.equal(group.rows[0]?.zone?.kind, "primary_cup");
      assert.equal(group.rows[1]?.zone?.kind, "primary_cup");
      assert.equal(group.rows[2]?.zone?.kind, "secondary_cup");
      assert.equal(group.rows[3]?.zone?.kind, "relegation");

      // Histórico recente de cada clube do grupo consistente com form e placar
      for (const row of group.rows) {
        assert.equal(row.recentMatches.length, row.form.length);
        for (let m = 0; m < row.recentMatches.length; m += 1) {
          const match = row.recentMatches[m]!;
          assert.equal(match.outcome, row.form[m]);
          if (match.outcome === "W") assert.ok(match.clubScore > match.opponentScore);
          if (match.outcome === "D") assert.equal(match.clubScore, match.opponentScore);
          if (match.outcome === "L") assert.ok(match.clubScore < match.opponentScore);
        }
      }
    }

    // Chaveamento: Quartas (4 duelos) -> Semifinais (2 duelos) -> Final (1 duelo)
    assert.equal(first.rounds.length, 3);
    assert.equal(first.rounds[0]?.ties.length, 4);
    assert.equal(first.rounds[1]?.ties.length, 2);
    assert.equal(first.rounds[2]?.ties.length, 1);

    // Rankings individuais da copa populados
    assert.equal(first.rankings.hasSeasonStarted, true);
    assert.ok(first.rankings.topScorers.length > 0);
    assert.ok(first.rankings.topGoalkeepers.length > 0);
  });

  it("builds direct knockout cup and handles pre-season cleanly", () => {
    const scenario3 = makeCupTestScenario({
      federationId: "fed-cup-3",
      playedRounds: 10,
      cups: [SAMPLE_CUPS[1]!],
    });
    const knockoutCup = scenario3.cups.find((c) => c.cupFormat === "knockout");
    assert.ok(knockoutCup);

    const view = buildCupStandingsView({
      federationId: scenario3.federationId,
      cup: knockoutCup,
      allCups: scenario3.cups,
      clubs: scenario3.clubs,
      userClubId: scenario3.initialMemberClubId,
    });

    assert.equal(view.hasStarted, true);
    assert.equal(view.groups.length, 0);
    assert.equal(view.rounds.length, 4); // Oitavas -> Quartas -> Semifinais -> Final
    assert.equal(view.rounds[0]?.ties.length, 8);
    assert.ok(
      view.rounds[0]?.ties.every((tie) => tie.status === "finished" && tie.winnerClubId !== null),
    );

    // Pré-temporada (0 jogos)
    const preScenario = makeCupTestScenario({
      federationId: "fed-cup-pre",
      playedRounds: 0,
      cups: [SAMPLE_CUPS[1]!],
    });
    const preCup = preScenario.cups[0];
    assert.ok(preCup);

    const preView = buildCupStandingsView({
      federationId: preScenario.federationId,
      cup: preCup,
      allCups: preScenario.cups,
      clubs: preScenario.clubs,
      userClubId: null,
    });

    assert.equal(preView.hasStarted, false);
    assert.equal(preView.rankings.hasSeasonStarted, false);
    assert.equal(preView.rounds[0]?.ties.every((t) => t.status === "scheduled"), true);
  });

  it("handles 12-club groups_knockout without dropping any group and keeps league_knockout splits & eliminations exact", () => {
    const scenario = makeCupTestScenario({
      federationId: "fed-cup-5",
      playedRounds: 10,
      cups: SAMPLE_CUPS,
    });
    const baseCup = scenario.cups[0];
    assert.ok(baseCup);

    // 12 clubes em groups_knockout -> 4 grupos de 3, 8 classificados nas Quartas
    const cup12 = buildCupStandingsView({
      federationId: scenario.federationId,
      cup: { ...baseCup, id: "cup-12", cupFormat: "groups_knockout", totalSlots: 12 },
      allCups: scenario.cups ?? [],
      clubs: scenario.clubs.slice(0, 12),
      userClubId: scenario.clubs[0]?.id ?? null,
    });
    assert.equal(cup12.groups.length, 4);
    assert.equal(cup12.rounds[0]?.ties.length, 4);
    const qualifiedFromGroups = new Set(
      cup12.groups.flatMap((g) => g.rows.slice(0, 2).map((r) => r.club.id)),
    );
    const clubsInQuarterFinals = new Set(
      cup12.rounds[0]!.ties.flatMap((t) =>
        [t.homeClub?.id, t.awayClub?.id].filter((id): id is string => Boolean(id)),
      ),
    );
    assert.deepEqual(clubsInQuarterFinals, qualifiedFromGroups);

    // league_knockout: split mandante + visitante === total e eliminados contabilizados
    const leagueCup = buildCupStandingsView({
      federationId: scenario.federationId,
      cup: { ...baseCup, id: "cup-lp", cupFormat: "league_knockout", totalSlots: 12 },
      allCups: scenario.cups ?? [],
      clubs: scenario.clubs.slice(0, 12),
      userClubId: scenario.clubs[11]?.id ?? null,
    });
    assert.equal(leagueCup.leaguePhaseRows.length, 12);
    for (const row of leagueCup.leaguePhaseRows) {
      assert.equal(row.home.played + row.away.played, row.played);
      assert.equal(row.home.wins + row.away.wins, row.wins);
      assert.equal(row.home.draws + row.away.draws, row.draws);
      assert.equal(row.home.losses + row.away.losses, row.losses);
      assert.equal(row.home.goalsFor + row.away.goalsFor, row.goalsFor);
      assert.equal(row.home.goalsAgainst + row.away.goalsAgainst, row.goalsAgainst);
      assert.equal(row.home.points + row.away.points, row.points);
    }
    const eliminatedInLeaguePhase = leagueCup.leaguePhaseRows.filter(
      (r) => r.zone?.kind === "relegation",
    );
    assert.ok(eliminatedInLeaguePhase.length > 0);
    assert.ok(leagueCup.summary.clubsRemaining < leagueCup.summary.totalClubs);

    // Verifica que a soma dos placares das pernas bate com o agregado (inclusive prorrogação)
    for (const round of leagueCup.rounds) {
      for (const tie of round.ties) {
        if (tie.status !== "finished" || !tie.homeClub || !tie.awayClub) continue;
        let sumHome = 0;
        let sumAway = 0;
        for (const leg of tie.legs) {
          if (leg.homeScore === null || leg.awayScore === null) continue;
          if (leg.homeClubId === tie.homeClub.id) {
            sumHome += leg.homeScore;
            sumAway += leg.awayScore;
          } else {
            sumHome += leg.awayScore;
            sumAway += leg.homeScore;
          }
        }
        assert.equal(sumHome, tie.aggregateHome);
        assert.equal(sumAway, tie.aggregateAway);
      }
    }
  });
});
