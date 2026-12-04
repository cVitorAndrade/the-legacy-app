import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCatalogOnboardingScenarioById } from "../../onboarding/_components/onboarding-mock-data";
import {
  applyOrRequestWalkover,
  buildFederationMatchesDataset,
  computeMatchesKpiSummary,
  confirmPendingMatchReport,
  generateRoundRobinRounds,
  getAvailableRoundsForMatches,
  getClubMatchRoster,
  openMatchConflict,
  parseQuickMatchText,
  proposeOrConfirmMatchSchedule,
  resolveMatchConflict,
  submitMatchReport,
  validateMatchReportSubmission,
  type MatchActionActor,
  type MatchReportSubmission,
} from "./matches-engine";
import { buildCupStandingsView } from "../../standings/_components/cup-engine";

const NOW_ISO = "2026-12-04T20:00:00.000Z";

describe("matches-engine", () => {
  it("generates balanced Berger round-robin rounds without duplicate clubs per round", () => {
    const scenario = getCatalogOnboardingScenarioById("5");
    assert.ok(scenario);
    const div1Clubs = scenario.clubs.filter(
      (club) => club.divisionId === scenario.divisions[0]!.id,
    );
    assert.ok(div1Clubs.length >= 6);

    const rounds = generateRoundRobinRounds(div1Clubs);
    const expectedRounds =
      (div1Clubs.length % 2 === 0 ? div1Clubs.length - 1 : div1Clubs.length) * 2;
    assert.equal(rounds.length, expectedRounds);

    for (const round of rounds) {
      const seenClubIds = new Set<string>();
      for (const pair of round) {
        assert.notEqual(pair.homeClub.id, pair.awayClub.id);
        assert.equal(seenClubIds.has(pair.homeClub.id), false);
        assert.equal(seenClubIds.has(pair.awayClub.id), false);
        seenClubIds.add(pair.homeClub.id);
        seenClubIds.add(pair.awayClub.id);
      }
    }
  });

  it("builds deterministic league + cup matches and handles live-draft lock cleanly", () => {
    const scenario = getCatalogOnboardingScenarioById("5");
    assert.ok(scenario);

    const first = buildFederationMatchesDataset({
      federationId: scenario.federationId,
      divisions: scenario.divisions,
      cups: scenario.cups ?? [],
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
      isLiveDraftPending: false,
      currencySymbol: scenario.currencySymbol,
    });

    const second = buildFederationMatchesDataset({
      federationId: scenario.federationId,
      divisions: scenario.divisions,
      cups: scenario.cups ?? [],
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
      isLiveDraftPending: false,
      currencySymbol: scenario.currencySymbol,
    });

    assert.deepEqual(first, second);
    assert.equal(first.hasSeasonStarted, true);
    assert.equal(first.isDraftLocked, false);
    assert.ok(first.matches.some((m) => m.competitionKind === "league"));
    assert.ok(first.matches.some((m) => m.status === "pending_approval"));
    assert.ok(first.matches.some((m) => m.status === "conflict"));
    assert.ok(first.matches.some((m) => m.status === "scheduled"));
    assert.ok(first.matches.some((m) => m.status === "confirmed"));

    const locked = buildFederationMatchesDataset({
      federationId: scenario.federationId,
      divisions: scenario.divisions,
      cups: scenario.cups ?? [],
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
      isLiveDraftPending: true,
    });
    assert.equal(locked.isDraftLocked, true);
    assert.equal(locked.matches.length, 0);
  });

  it("validates goal counts vs scoreboard, required screenshots, and transitions scheduled -> pending -> confirmed", () => {
    const scenario = getCatalogOnboardingScenarioById("5");
    assert.ok(scenario);
    const dataset = buildFederationMatchesDataset({
      federationId: scenario.federationId,
      divisions: scenario.divisions,
      cups: scenario.cups ?? [],
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
      isLiveDraftPending: false,
    });

    const scheduledMatch = dataset.matches.find(
      (m) =>
        m.status === "scheduled" &&
        (m.homeClub.id === scenario.initialMemberClubId ||
          m.awayClub.id === scenario.initialMemberClubId),
    );
    assert.ok(scheduledMatch);

    const homeRoster = getClubMatchRoster(
      scheduledMatch.homeClub,
      scenario.federationId,
    );
    const awayRoster = getClubMatchRoster(
      scheduledMatch.awayClub,
      scenario.federationId,
    );
    const homeStriker = homeRoster[homeRoster.length - 1]!;
    const awayStriker = awayRoster[awayRoster.length - 1]!;

    // 1. Rejeita quando gols não batem com o placar ou falta print exigido para membro
    const invalidSubmission: MatchReportSubmission = {
      reportedByClubId: scheduledMatch.homeClub.id,
      reportedByName: "Técnico Mandante",
      reportedAtIso: NOW_ISO,
      homeScore: 2,
      awayScore: 1,
      penaltiesHome: null,
      penaltiesAway: null,
      events: [
        {
          id: "g1",
          clubId: scheduledMatch.homeClub.id,
          playerName: homeStriker.name,
          type: "goal",
          minute: 22,
        },
      ],
      method: "manual",
      evidence: { screenshotName: null, note: "" },
    };

    const issues = validateMatchReportSubmission({
      match: scheduledMatch,
      submission: invalidSubmission,
      policy: dataset.policy,
      actorRole: "member",
    });
    assert.ok(issues.some((i) => i.code === "GOAL_COUNT_MISMATCH"));
    assert.ok(issues.some((i) => i.code === "SCREENSHOT_REQUIRED"));

    // 2. Submissão válida transita para pending_approval
    const validSubmission: MatchReportSubmission = {
      ...invalidSubmission,
      events: [
        {
          id: "g1",
          clubId: scheduledMatch.homeClub.id,
          playerName: homeStriker.name,
          type: "goal",
          minute: 22,
        },
        {
          id: "g2",
          clubId: scheduledMatch.homeClub.id,
          playerName: homeStriker.name,
          type: "goal",
          minute: 61,
        },
        {
          id: "g3",
          clubId: scheduledMatch.awayClub.id,
          playerName: awayStriker.name,
          type: "goal",
          minute: 79,
        },
      ],
      evidence: { screenshotName: "pes6_final.png", note: "Bom jogo!" },
    };

    const homeActor: MatchActionActor = {
      clubId: scheduledMatch.homeClub.id,
      displayName: "Técnico Mandante",
      role: "member",
    };
    const awayActor: MatchActionActor = {
      clubId: scheduledMatch.awayClub.id,
      displayName: "Técnico Visitante",
      role: "member",
    };

    const submitResult = submitMatchReport({
      match: scheduledMatch,
      submission: validSubmission,
      policy: dataset.policy,
      actor: homeActor,
      nowIso: NOW_ISO,
    });
    assert.equal(submitResult.ok, true);
    if (!submitResult.ok) return;
    assert.equal(submitResult.match.status, "pending_approval");
    assert.equal(submitResult.match.homeScore, 2);
    assert.equal(submitResult.match.awayScore, 1);

    // O mesmo técnico não pode autoconfirmar sua própria súmula
    const selfConfirm = confirmPendingMatchReport({
      match: submitResult.match,
      actor: homeActor,
      nowIso: NOW_ISO,
    });
    assert.equal(selfConfirm.ok, false);

    // Adversário confirma e homologa
    const confirmedResult = confirmPendingMatchReport({
      match: submitResult.match,
      actor: awayActor,
      nowIso: NOW_ISO,
    });
    assert.equal(confirmedResult.ok, true);
    if (!confirmedResult.ok) return;
    assert.equal(confirmedResult.match.status, "confirmed");
  });

  it("opens conflict with discrepancies when opponent diverges and allows only authorized staff to resolve", () => {
    const scenario = getCatalogOnboardingScenarioById("5");
    assert.ok(scenario);
    const dataset = buildFederationMatchesDataset({
      federationId: scenario.federationId,
      divisions: scenario.divisions,
      cups: scenario.cups ?? [],
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
      isLiveDraftPending: false,
    });

    const pendingMatch = dataset.matches.find(
      (m) => m.status === "pending_approval",
    );
    assert.ok(pendingMatch);
    assert.ok(pendingMatch.primaryReport);

    const opponentClub =
      pendingMatch.primaryReport.reportedByClubId === pendingMatch.homeClub.id
        ? pendingMatch.awayClub
        : pendingMatch.homeClub;

    const opponentActor: MatchActionActor = {
      clubId: opponentClub.id,
      displayName: opponentClub.managerName ?? "Adversário",
      role: "member",
    };

    const counterReport: MatchReportSubmission = {
      reportedByClubId: opponentClub.id,
      reportedByName: opponentActor.displayName,
      reportedAtIso: NOW_ISO,
      homeScore: (pendingMatch.primaryReport.homeScore ?? 0) + 1,
      awayScore: pendingMatch.primaryReport.awayScore ?? 0,
      penaltiesHome: null,
      penaltiesAway: null,
      events: [],
      method: "manual",
      evidence: { screenshotName: "contra_print.png", note: "Placar diferente" },
    };

    const conflictResult = openMatchConflict({
      match: pendingMatch,
      counterReport,
      reason: "Gol nos acréscimos não foi computado no relato inicial.",
      actor: opponentActor,
      nowIso: NOW_ISO,
    });
    assert.equal(conflictResult.ok, true);
    if (!conflictResult.ok) return;
    assert.equal(conflictResult.match.status, "conflict");
    assert.ok(conflictResult.match.conflict);
    assert.ok(conflictResult.match.conflict.discrepancies.length > 0);

    // Membro comum não pode julgar conflito
    const memberVerdict = resolveMatchConflict({
      match: conflictResult.match,
      policy: dataset.policy,
      verdict: "accept_home",
      justification: "Tentativa sem permissão.",
      actor: opponentActor,
      nowIso: NOW_ISO,
    });
    assert.equal(memberVerdict.ok, false);

    // Comissário / Owner exige justificativa válida e homologa
    const ownerActor: MatchActionActor = {
      clubId: scenario.initialMemberClubId,
      displayName: "Organizador Firebird",
      role: "owner",
    };

    const shortReasonVerdict = resolveMatchConflict({
      match: conflictResult.match,
      policy: dataset.policy,
      verdict: "custom_score",
      customHomeScore: 2,
      customAwayScore: 2,
      justification: "ok",
      actor: ownerActor,
      nowIso: NOW_ISO,
    });
    assert.equal(shortReasonVerdict.ok, false);

    const resolved = resolveMatchConflict({
      match: conflictResult.match,
      policy: dataset.policy,
      verdict: "custom_score",
      customHomeScore: 2,
      customAwayScore: 2,
      justification:
        "Print do replay confirmou empate em 2x2 antes da queda do servidor.",
      actor: ownerActor,
      nowIso: NOW_ISO,
    });
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    assert.equal(resolved.match.status, "confirmed");
    assert.equal(resolved.match.homeScore, 2);
    assert.equal(resolved.match.awayScore, 2);
    assert.equal(resolved.match.conflict?.status, "resolved");
  });

  it("applies walkover cleanly with zero individual goal events and supports schedule coordination + quick text parser", () => {
    const scenario = getCatalogOnboardingScenarioById("5");
    assert.ok(scenario);
    const dataset = buildFederationMatchesDataset({
      federationId: scenario.federationId,
      divisions: scenario.divisions,
      cups: scenario.cups ?? [],
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
      isLiveDraftPending: false,
    });

    const scheduledMatch = dataset.matches.find((m) => m.status === "scheduled");
    assert.ok(scheduledMatch);

    // Agendamento
    const schedRes = proposeOrConfirmMatchSchedule({
      match: scheduledMatch,
      dateLabel: "Sábado",
      timeLabel: "21:30",
      serverRoom: "PES6J • Sala 09",
      note: "Pontualidade",
      actor: {
        clubId: scheduledMatch.homeClub.id,
        displayName: "Téc. Mandante",
        role: "member",
      },
      nowIso: NOW_ISO,
    });
    assert.equal(schedRes.ok, true);
    if (!schedRes.ok) return;
    assert.equal(schedRes.match.schedule.status, "proposed");
    assert.equal(schedRes.match.kickoffLabel, "Sábado • 21:30");

    // Parser de texto rápido (ai_text)
    const homeRoster = getClubMatchRoster(
      scheduledMatch.homeClub,
      scenario.federationId,
    );
    const awayRoster = getClubMatchRoster(
      scheduledMatch.awayClub,
      scenario.federationId,
    );
    const hStar = homeRoster[homeRoster.length - 1]!;
    const hCreator = homeRoster[homeRoster.length - 2]!;
    const aStar = awayRoster[awayRoster.length - 1]!;

    const parsed = parseQuickMatchText({
      rawText: `${scheduledMatch.homeClub.name} 2x1 ${scheduledMatch.awayClub.name}; Gols: ${hStar.name} 21' (assist ${hCreator.name}), ${hStar.name} 64', ${aStar.name} 78'; Amarelo: ${hCreator.name} 82'`,
      match: scheduledMatch,
      homePlayers: homeRoster,
      awayPlayers: awayRoster,
    });

    assert.equal(parsed.homeScore, 2);
    assert.equal(parsed.awayScore, 1);
    assert.equal(
      parsed.events.filter((e) => e.type === "goal").length,
      3,
    );
    assert.equal(
      parsed.events.filter((e) => e.type === "yellow").length,
      1,
    );
    assert.equal(parsed.warnings.length, 0);

    // W.O. oficial pelo admin aplica 3x0 sem gols individuais
    const woRes = applyOrRequestWalkover({
      match: scheduledMatch,
      winnerSide: "home",
      reason: "Adversário não compareceu após 20 minutos de tolerância na sala.",
      screenshotName: "print_sala_vazia.png",
      policy: dataset.policy,
      actor: {
        clubId: null,
        displayName: "Admin",
        role: "admin",
      },
      nowIso: NOW_ISO,
    });
    assert.equal(woRes.ok, true);
    if (!woRes.ok) return;
    assert.equal(woRes.match.status, "confirmed");
    assert.equal(woRes.match.outcomeKind, "wo_home");
    assert.equal(woRes.match.homeScore, dataset.policy.woDefaultWinnerGoals);
    assert.equal(woRes.match.awayScore, 0);
    assert.equal(woRes.match.events.length, 0);
  });

  it("maps inverted leg-2 cup penalties accurately, prevents staff-without-club conflict side corruption, and parses extra-time minutes", () => {
    const scenario = getCatalogOnboardingScenarioById("5");
    assert.ok(scenario);
    const dataset = buildFederationMatchesDataset({
      federationId: scenario.federationId,
      divisions: scenario.divisions,
      cups: scenario.cups ?? [],
      clubs: scenario.clubs,
      userClubId: scenario.initialMemberClubId,
      isLiveDraftPending: false,
    });

    // 1. Verifica mapeamento de pênaltis invertidos na volta da Copa
    for (const cup of scenario.cups ?? []) {
      const cupView = buildCupStandingsView({
        federationId: scenario.federationId,
        cup,
        allCups: scenario.cups ?? [],
        clubs: scenario.clubs,
        userClubId: scenario.initialMemberClubId,
        isLiveDraftPending: false,
        includeRankings: false,
      });

      for (const round of cupView.rounds) {
        for (const tie of round.ties) {
          if (tie.penaltiesHome === null || tie.penaltiesAway === null) continue;
          const deciderMatch = dataset.matches.find(
            (m) =>
              m.competitionId === cup.id &&
              m.id.includes(tie.id) &&
              m.penaltiesHome !== null &&
              m.penaltiesAway !== null,
          );
          if (!deciderMatch || !tie.homeClub) continue;
          if (deciderMatch.homeClub.id === tie.homeClub.id) {
            assert.equal(deciderMatch.penaltiesHome, tie.penaltiesHome);
            assert.equal(deciderMatch.penaltiesAway, tie.penaltiesAway);
          } else {
            assert.equal(deciderMatch.penaltiesHome, tie.penaltiesAway);
            assert.equal(deciderMatch.penaltiesAway, tie.penaltiesHome);
          }
        }
      }
    }

    // 2. Staff sem clube registra súmula sem homologar; visitante contesta com placar divergente -> abre conflito preservando lados distintos
    const scheduled = dataset.matches.find((m) => m.status === "scheduled");
    assert.ok(scheduled);
    const staffActor: MatchActionActor = {
      clubId: null,
      displayName: "Comissário Sem Clube",
      role: "commissioner",
    };
    const staffReport: MatchReportSubmission = {
      reportedByClubId: null,
      reportedByName: staffActor.displayName,
      reportedAtIso: NOW_ISO,
      homeScore: 0,
      awayScore: 0,
      penaltiesHome: null,
      penaltiesAway: null,
      events: [],
      method: "manual",
      evidence: { screenshotName: "staff.png", note: "Envio inicial" },
    };
    const staffSubmitted = submitMatchReport({
      match: scheduled,
      submission: staffReport,
      policy: dataset.policy,
      actor: staffActor,
      nowIso: NOW_ISO,
      homologateDirectly: false,
    });
    assert.equal(staffSubmitted.ok, true);
    if (!staffSubmitted.ok) return;
    assert.equal(staffSubmitted.match.status, "pending_approval");

    const awayActor: MatchActionActor = {
      clubId: scheduled.awayClub.id,
      displayName: "Técnico Visitante",
      role: "member",
    };
    const awayRoster = getClubMatchRoster(
      scheduled.awayClub,
      scenario.federationId,
    );
    const awayGoalScorer = awayRoster[awayRoster.length - 1]!;
    const awayCounter: MatchReportSubmission = {
      reportedByClubId: scheduled.awayClub.id,
      reportedByName: awayActor.displayName,
      reportedAtIso: NOW_ISO,
      homeScore: 0,
      awayScore: 1,
      penaltiesHome: null,
      penaltiesAway: null,
      events: [
        {
          id: "g-away",
          clubId: scheduled.awayClub.id,
          playerName: awayGoalScorer.name,
          type: "goal",
          minute: 105,
        },
      ],
      method: "manual",
      evidence: { screenshotName: "visitante.png", note: "Gol na prorrogação" },
    };

    const counterRes = submitMatchReport({
      match: staffSubmitted.match,
      submission: awayCounter,
      policy: dataset.policy,
      actor: awayActor,
      nowIso: NOW_ISO,
    });
    assert.equal(counterRes.ok, true);
    if (!counterRes.ok) return;
    assert.equal(counterRes.match.status, "conflict");
    assert.equal(
      counterRes.match.conflict?.awayReport.reportedByClubId,
      scheduled.awayClub.id,
    );
    assert.equal(counterRes.match.conflict?.homeReport.reportedByClubId, null);

    // 3. Parser de texto lê minuto de prorrogação >= 100'
    const extraTimeParsed = parseQuickMatchText({
      rawText: `${scheduled.homeClub.name} 0x1 ${scheduled.awayClub.name}; Gols: ${awayGoalScorer.name} 105'`,
      match: scheduled,
      homePlayers: getClubMatchRoster(scheduled.homeClub, scenario.federationId),
      awayPlayers: awayRoster,
    });
    assert.equal(extraTimeParsed.events.length, 1);
    assert.equal(extraTimeParsed.events[0]?.minute, 105);

    // 4. KPI de pendências do usuário (staff+clube) escopado ao clube + prazos críticos só de jogos scheduled
    const kpis = computeMatchesKpiSummary({
      matches: dataset.matches,
      userClubId: scenario.initialMemberClubId,
      actorRole: "owner",
      activeCompetition: null,
      currentLeagueRoundByDivisionId: dataset.currentLeagueRoundByDivisionId,
    });
    const scheduledUrgentExpected = dataset.matches.filter(
      (m) =>
        m.status === "scheduled" && (m.isDeadlineUrgent || m.isDeadlineExpired),
    ).length;
    assert.equal(kpis.urgentDeadlinesCount, scheduledUrgentExpected);

    const rounds = getAvailableRoundsForMatches({
      matches: dataset.matches,
      competitionId: "all",
      currentLeagueRoundByDivisionId: dataset.currentLeagueRoundByDivisionId,
    });
    assert.ok(rounds.every((r) => r.shortLabel.trim().length > 0));
  });
});
