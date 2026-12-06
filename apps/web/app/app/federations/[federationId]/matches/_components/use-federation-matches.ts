"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import {
  loadStoredOnboardingPatch,
  resolveFederationScenarioClient,
} from "../../../_shared/federation-invites-store";
import type { UserFederationRole } from "../../../_shared/user-memberships";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildFederationCompetitionOptions,
  type CompetitionOption,
} from "../../standings/_components/cup-engine";
import {
  applyOrRequestWalkover,
  buildFederationMatchesDataset,
  canActorResolveConflict,
  computeMatchesKpiSummary,
  confirmPendingMatchReport,
  getAvailableRoundsForMatches,
  isMatchesViewTab,
  openMatchConflict,
  proposeOrConfirmMatchSchedule,
  resolveMatchConflict,
  submitMatchReport,
  type ConflictVerdict,
  type FederationMatchPolicy,
  type MatchActionActor,
  type MatchActionResult,
  type MatchFixture,
  type MatchReportSubmission,
  type MatchRoundGroup,
  type MatchStatusFilter,
  type MatchesKpiSummary,
  type MatchesViewTab,
} from "./matches-engine";
import {
  loadPersistedMatchOverrides,
  savePersistedMatchOverrides,
} from "./matches-store";

export interface MatchFeedbackBanner {
  id: number;
  tone: "primary" | "secondary" | "tertiary";
  message: string;
}

export interface ReportDialogState {
  matchId: string;
  mode: "report" | "contest";
}

export interface UseFederationMatchesState {
  isHydrated: boolean;
  scenario: FederationOnboardingScenario | null;
  competitions: readonly CompetitionOption[];
  selectedCompetitionId: string | "all";
  activeCompetition: CompetitionOption | null;
  setSelectedCompetitionId: (competitionId: string | "all") => void;
  activeTab: MatchesViewTab;
  setActiveTab: (tab: MatchesViewTab) => void;
  matches: MatchFixture[];
  competitionMatches: MatchFixture[];
  availableRounds: MatchRoundGroup[];
  selectedRoundId: string | "all";
  setSelectedRoundId: (roundId: string | "all") => void;
  statusFilter: MatchStatusFilter;
  setStatusFilter: (filter: MatchStatusFilter) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onlyMyClub: boolean;
  setOnlyMyClub: (value: boolean) => void;
  filteredCalendarMatches: MatchFixture[];
  policy: FederationMatchPolicy;
  hasSeasonStarted: boolean;
  isDraftLocked: boolean;
  kpiSummary: MatchesKpiSummary;
  userClubId: string | null;
  userRole: UserFederationRole;
  actor: MatchActionActor;
  canResolveConflicts: boolean;
  isMemberOfFederation: boolean;
  feedback: MatchFeedbackBanner | null;
  dismissFeedback: () => void;
  inspectedMatch: MatchFixture | null;
  openMatchDetail: (matchId: string) => void;
  closeMatchDetail: () => void;
  reportDialog: { match: MatchFixture; mode: "report" | "contest" } | null;
  openReportDialog: (matchId: string, mode?: "report" | "contest") => void;
  closeReportDialog: () => void;
  scheduleMatch: MatchFixture | null;
  openScheduleDialog: (matchId: string) => void;
  closeScheduleDialog: () => void;
  walkoverMatch: MatchFixture | null;
  openWalkoverDialog: (matchId: string) => void;
  closeWalkoverDialog: () => void;
  handleSubmitReport: (params: {
    matchId: string;
    submission: MatchReportSubmission;
    mode: "report" | "contest";
    contestReason?: string;
    homologateDirectly?: boolean;
  }) => MatchActionResult;
  handleConfirmPendingReport: (matchId: string) => MatchActionResult;
  handleResolveConflict: (params: {
    matchId: string;
    verdict: ConflictVerdict;
    customHomeScore?: number;
    customAwayScore?: number;
    justification: string;
  }) => MatchActionResult;
  handleWalkover: (params: {
    matchId: string;
    winnerSide: "home" | "away" | "double";
    reason: string;
    screenshotName: string | null;
  }) => MatchActionResult;
  handleUpdateSchedule: (params: {
    matchId: string;
    dateLabel: string;
    timeLabel: string;
    serverRoom: string;
    note: string;
    confirmDirectly?: boolean;
  }) => MatchActionResult;
}

export function useFederationMatches(params: {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialCompetitionId?: string | null;
  initialTab?: string | null;
}): UseFederationMatchesState {
  const {
    federationId,
    initialScenario,
    initialCompetitionId = null,
    initialTab = null,
  } = params;

  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { memberships, activeMembership } = useActiveFederation();

  const liveQueryCompetitionId =
    searchParams.get("competition") ?? initialCompetitionId;
  const liveQueryTab = searchParams.get("tab") ?? initialTab;

  const [resolved, setResolved] = useState<{
    federationId: string;
    isHydrated: boolean;
    scenario: FederationOnboardingScenario | null;
    liveClubs: OnboardingClub[];
    overrides: Record<string, MatchFixture>;
  }>(() => ({
    federationId,
    isHydrated: Boolean(initialScenario),
    scenario: initialScenario,
    liveClubs: initialScenario?.clubs ?? [],
    overrides: {},
  }));

  useEffect(() => {
    const { scenario } = resolveFederationScenarioClient(
      federationId,
      initialScenario,
    );
    if (!scenario) {
      setResolved({
        federationId,
        isHydrated: true,
        scenario: null,
        liveClubs: [],
        overrides: {},
      });
      return;
    }

    const patch = loadStoredOnboardingPatch(scenario.federationId);
    const liveClubs =
      patch && patch.clubs.length > 0 ? patch.clubs : scenario.clubs;
    const overrides = loadPersistedMatchOverrides(scenario.federationId);

    setResolved({
      federationId,
      isHydrated: true,
      scenario,
      liveClubs,
      overrides,
    });
  }, [federationId, initialScenario, memberships]);

  const activeScenario =
    resolved.federationId === federationId
      ? resolved.scenario
      : initialScenario;
  const activeClubs = useMemo(
    () =>
      resolved.federationId === federationId
        ? resolved.liveClubs
        : (initialScenario?.clubs ?? []),
    [resolved.federationId, resolved.liveClubs, federationId, initialScenario],
  );
  const activeOverrides = useMemo(
    () => (resolved.federationId === federationId ? resolved.overrides : {}),
    [resolved.federationId, resolved.overrides, federationId],
  );
  const activeIsHydrated =
    resolved.federationId === federationId
      ? resolved.isHydrated
      : Boolean(initialScenario);

  const membershipForFederation = useMemo(
    () =>
      memberships.find((item) => item.federationId === federationId) ??
      (activeMembership?.federationId === federationId
        ? activeMembership
        : null),
    [memberships, activeMembership, federationId],
  );

  const userClubId = membershipForFederation?.club?.id ?? null;
  const userRole: UserFederationRole =
    membershipForFederation?.role ??
    activeScenario?.initialUserRole ??
    "member";
  const isMemberOfFederation = Boolean(membershipForFederation);

  const actor = useMemo<MatchActionActor>(
    () => ({
      clubId: userClubId,
      displayName: activeScenario?.currentUser.name ?? "Você (Técnico)",
      role: userRole,
    }),
    [userClubId, activeScenario?.currentUser.name, userRole],
  );

  const divisions = useMemo(
    () => activeScenario?.divisions ?? [],
    [activeScenario],
  );
  const cups = useMemo(() => activeScenario?.cups ?? [], [activeScenario]);

  const competitions = useMemo(
    () =>
      buildFederationCompetitionOptions({
        federationId,
        divisions,
        cups,
        clubs: activeClubs,
        userClubId,
        isLiveDraftPending: activeScenario?.isLiveDraftPending ?? false,
      }),
    [
      federationId,
      divisions,
      cups,
      activeClubs,
      userClubId,
      activeScenario?.isLiveDraftPending,
    ],
  );

  const baseDataset = useMemo(
    () =>
      buildFederationMatchesDataset({
        federationId,
        divisions,
        cups,
        clubs: activeClubs,
        userClubId,
        isLiveDraftPending: activeScenario?.isLiveDraftPending ?? false,
        currencySymbol: activeScenario?.currencySymbol ?? "€",
      }),
    [
      federationId,
      divisions,
      cups,
      activeClubs,
      userClubId,
      activeScenario?.isLiveDraftPending,
      activeScenario?.currencySymbol,
    ],
  );

  const matches = useMemo(
    () =>
      baseDataset.matches.map((match) => activeOverrides[match.id] ?? match),
    [baseDataset.matches, activeOverrides],
  );

  const [competitionSelection, setCompetitionSelection] = useState<{
    federationId: string;
    value: string | "all";
  } | null>(null);

  const selectedCompetitionId: string | "all" = useMemo(() => {
    if (
      liveQueryCompetitionId &&
      competitions.some((c) => c.id === liveQueryCompetitionId)
    ) {
      return liveQueryCompetitionId;
    }
    if (
      competitionSelection &&
      competitionSelection.federationId === federationId
    ) {
      if (
        competitionSelection.value === "all" ||
        competitions.some((c) => c.id === competitionSelection.value)
      ) {
        return competitionSelection.value;
      }
    }
    return "all";
  }, [liveQueryCompetitionId, competitionSelection, federationId, competitions]);

  const activeCompetition = useMemo(
    () =>
      selectedCompetitionId === "all"
        ? null
        : (competitions.find((c) => c.id === selectedCompetitionId) ?? null),
    [competitions, selectedCompetitionId],
  );

  const [tabSelection, setTabSelection] = useState<{
    federationId: string;
    tab: MatchesViewTab;
  } | null>(null);

  const activeTab: MatchesViewTab = useMemo(() => {
    if (liveQueryTab && isMatchesViewTab(liveQueryTab)) {
      return liveQueryTab;
    }
    if (tabSelection && tabSelection.federationId === federationId) {
      return tabSelection.tab;
    }
    return userClubId ? "my_agenda" : "calendar";
  }, [liveQueryTab, tabSelection, federationId, userClubId]);

  const syncUrlParams = useCallback(
    (nextCompetition: string | "all", nextTab: MatchesViewTab) => {
      const cleanPath = pathname.split(/[?#]/)[0] ?? pathname;
      const query = new URLSearchParams();
      if (nextCompetition !== "all") {
        query.set("competition", nextCompetition);
      }
      query.set("tab", nextTab);
      router.replace(`${cleanPath}?${query.toString()}`, { scroll: false });
    },
    [pathname, router],
  );

  const [roundSelection, setRoundSelection] = useState<{
    scopeKey: string;
    roundId: string | "all";
  } | null>(null);

  const setSelectedCompetitionId = useCallback(
    (nextId: string | "all") => {
      setCompetitionSelection({ federationId, value: nextId });
      setRoundSelection(null);
      syncUrlParams(nextId, activeTab);
    },
    [federationId, activeTab, syncUrlParams],
  );

  const setActiveTab = useCallback(
    (nextTab: MatchesViewTab) => {
      setTabSelection({ federationId, tab: nextTab });
      syncUrlParams(selectedCompetitionId, nextTab);
    },
    [federationId, selectedCompetitionId, syncUrlParams],
  );

  const [statusFilter, setStatusFilter] = useState<MatchStatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyMyClub, setOnlyMyClub] = useState(false);

  const competitionMatches = useMemo(
    () =>
      selectedCompetitionId === "all"
        ? matches
        : matches.filter((m) => m.competitionId === selectedCompetitionId),
    [matches, selectedCompetitionId],
  );

  const availableRounds = useMemo(
    () =>
      getAvailableRoundsForMatches({
        matches,
        competitionId: selectedCompetitionId,
        currentLeagueRoundByDivisionId:
          baseDataset.currentLeagueRoundByDivisionId,
      }),
    [
      matches,
      selectedCompetitionId,
      baseDataset.currentLeagueRoundByDivisionId,
    ],
  );

  const scopeKey = `${federationId}:${selectedCompetitionId}`;
  const selectedRoundId: string | "all" = useMemo(() => {
    if (roundSelection && roundSelection.scopeKey === scopeKey) {
      if (
        roundSelection.roundId === "all" ||
        availableRounds.some((r) => r.roundId === roundSelection.roundId)
      ) {
        return roundSelection.roundId;
      }
    }
    const currentRound = availableRounds.find((r) => r.isCurrent);
    return currentRound?.roundId ?? availableRounds[0]?.roundId ?? "all";
  }, [roundSelection, scopeKey, availableRounds]);

  const setSelectedRoundId = useCallback(
    (roundId: string | "all") => {
      setRoundSelection({ scopeKey, roundId });
    },
    [scopeKey],
  );

  const filteredCalendarMatches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return competitionMatches.filter((match) => {
      if (selectedRoundId !== "all" && match.roundId !== selectedRoundId) {
        return false;
      }
      if (statusFilter !== "all" && match.status !== statusFilter) {
        return false;
      }
      if (
        onlyMyClub &&
        userClubId &&
        match.homeClub.id !== userClubId &&
        match.awayClub.id !== userClubId
      ) {
        return false;
      }
      if (!query) return true;
      return (
        match.homeClub.name.toLowerCase().includes(query) ||
        match.homeClub.abbreviation.toLowerCase().includes(query) ||
        match.awayClub.name.toLowerCase().includes(query) ||
        match.awayClub.abbreviation.toLowerCase().includes(query) ||
        (match.homeClub.managerName?.toLowerCase().includes(query) ?? false) ||
        (match.awayClub.managerName?.toLowerCase().includes(query) ?? false) ||
        match.competitionName.toLowerCase().includes(query)
      );
    });
  }, [
    competitionMatches,
    selectedRoundId,
    statusFilter,
    onlyMyClub,
    userClubId,
    searchQuery,
  ]);

  const kpiSummary = useMemo(
    () =>
      computeMatchesKpiSummary({
        matches: competitionMatches,
        userClubId,
        actorRole: userRole,
        activeCompetition,
        currentLeagueRoundByDivisionId:
          baseDataset.currentLeagueRoundByDivisionId,
      }),
    [
      competitionMatches,
      userClubId,
      userRole,
      activeCompetition,
      baseDataset.currentLeagueRoundByDivisionId,
    ],
  );

  const [feedback, setFeedback] = useState<MatchFeedbackBanner | null>(null);
  const pushFeedback = useCallback(
    (tone: MatchFeedbackBanner["tone"], message: string) => {
      setFeedback({ id: Date.now(), tone, message });
    },
    [],
  );
  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const [inspectedMatchId, setInspectedMatchId] = useState<string | null>(null);
  const [reportDialogState, setReportDialogState] =
    useState<ReportDialogState | null>(null);
  const [scheduleMatchId, setScheduleMatchId] = useState<string | null>(null);
  const [walkoverMatchId, setWalkoverMatchId] = useState<string | null>(null);

  const persistUpdatedMatch = useCallback(
    (updated: MatchFixture) => {
      const storageFedId = activeScenario?.federationId ?? federationId;
      const nextOverrides: Record<string, MatchFixture> = {
        ...activeOverrides,
        [updated.id]: updated,
      };
      savePersistedMatchOverrides(storageFedId, nextOverrides);
      setResolved((prev) => ({
        ...prev,
        federationId: storageFedId,
        overrides:
          prev.federationId === storageFedId
            ? { ...prev.overrides, [updated.id]: updated }
            : { [updated.id]: updated },
      }));
    },
    [activeScenario?.federationId, federationId, activeOverrides],
  );

  const findMatchById = useCallback(
    (matchId: string) => matches.find((m) => m.id === matchId) ?? null,
    [matches],
  );

  const handleSubmitReport = useCallback(
    (input: {
      matchId: string;
      submission: MatchReportSubmission;
      mode: "report" | "contest";
      contestReason?: string;
      homologateDirectly?: boolean;
    }): MatchActionResult => {
      const target = findMatchById(input.matchId);
      if (!target) {
        return {
          ok: false,
          code: "INVALID_STATUS_TRANSITION",
          message: "Partida não encontrada.",
        };
      }

      const nowIso = new Date().toISOString();
      const result =
        input.mode === "contest"
          ? openMatchConflict({
              match: target,
              counterReport: input.submission,
              reason: input.contestReason ?? input.submission.evidence.note,
              actor,
              nowIso,
            })
          : submitMatchReport({
              match: target,
              submission: input.submission,
              policy: baseDataset.policy,
              actor,
              nowIso,
              homologateDirectly: input.homologateDirectly,
            });

      if (result.ok) {
        persistUpdatedMatch(result.match);
        setReportDialogState(null);
        pushFeedback(
          result.match.status === "conflict" ? "tertiary" : "primary",
          result.message,
        );
      } else {
        pushFeedback("tertiary", result.message);
      }

      return result;
    },
    [findMatchById, actor, baseDataset.policy, persistUpdatedMatch, pushFeedback],
  );

  const handleConfirmPendingReport = useCallback(
    (matchId: string): MatchActionResult => {
      const target = findMatchById(matchId);
      if (!target) {
        return {
          ok: false,
          code: "INVALID_STATUS_TRANSITION",
          message: "Partida não encontrada.",
        };
      }

      const result = confirmPendingMatchReport({
        match: target,
        actor,
        nowIso: new Date().toISOString(),
      });

      if (result.ok) {
        persistUpdatedMatch(result.match);
        pushFeedback("primary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [findMatchById, actor, persistUpdatedMatch, pushFeedback],
  );

  const handleResolveConflict = useCallback(
    (input: {
      matchId: string;
      verdict: ConflictVerdict;
      customHomeScore?: number;
      customAwayScore?: number;
      justification: string;
    }): MatchActionResult => {
      const target = findMatchById(input.matchId);
      if (!target) {
        return {
          ok: false,
          code: "INVALID_STATUS_TRANSITION",
          message: "Conflito não encontrado.",
        };
      }

      const result = resolveMatchConflict({
        match: target,
        policy: baseDataset.policy,
        verdict: input.verdict,
        customHomeScore: input.customHomeScore,
        customAwayScore: input.customAwayScore,
        justification: input.justification,
        actor,
        nowIso: new Date().toISOString(),
      });

      if (result.ok) {
        persistUpdatedMatch(result.match);
        pushFeedback("primary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [findMatchById, baseDataset.policy, actor, persistUpdatedMatch, pushFeedback],
  );

  const handleWalkover = useCallback(
    (input: {
      matchId: string;
      winnerSide: "home" | "away" | "double";
      reason: string;
      screenshotName: string | null;
    }): MatchActionResult => {
      const target = findMatchById(input.matchId);
      if (!target) {
        return {
          ok: false,
          code: "INVALID_STATUS_TRANSITION",
          message: "Partida não encontrada.",
        };
      }

      const result = applyOrRequestWalkover({
        match: target,
        winnerSide: input.winnerSide,
        reason: input.reason,
        screenshotName: input.screenshotName,
        policy: baseDataset.policy,
        actor,
        nowIso: new Date().toISOString(),
      });

      if (result.ok) {
        persistUpdatedMatch(result.match);
        setWalkoverMatchId(null);
        pushFeedback("secondary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [findMatchById, baseDataset.policy, actor, persistUpdatedMatch, pushFeedback],
  );

  const handleUpdateSchedule = useCallback(
    (input: {
      matchId: string;
      dateLabel: string;
      timeLabel: string;
      serverRoom: string;
      note: string;
      confirmDirectly?: boolean;
    }): MatchActionResult => {
      const target = findMatchById(input.matchId);
      if (!target) {
        return {
          ok: false,
          code: "INVALID_STATUS_TRANSITION",
          message: "Partida não encontrada.",
        };
      }

      const result = proposeOrConfirmMatchSchedule({
        match: target,
        dateLabel: input.dateLabel,
        timeLabel: input.timeLabel,
        serverRoom: input.serverRoom,
        note: input.note,
        confirmDirectly: input.confirmDirectly,
        actor,
        nowIso: new Date().toISOString(),
      });

      if (result.ok) {
        persistUpdatedMatch(result.match);
        setScheduleMatchId(null);
        pushFeedback("secondary", result.message);
      } else {
        pushFeedback("tertiary", result.message);
      }
      return result;
    },
    [findMatchById, actor, persistUpdatedMatch, pushFeedback],
  );

  const inspectedMatch = inspectedMatchId
    ? findMatchById(inspectedMatchId)
    : null;
  const reportDialogMatch = reportDialogState
    ? findMatchById(reportDialogState.matchId)
    : null;
  const scheduleMatch = scheduleMatchId
    ? findMatchById(scheduleMatchId)
    : null;
  const walkoverMatch = walkoverMatchId
    ? findMatchById(walkoverMatchId)
    : null;

  return {
    isHydrated: activeIsHydrated,
    scenario: activeScenario,
    competitions,
    selectedCompetitionId,
    activeCompetition,
    setSelectedCompetitionId,
    activeTab,
    setActiveTab,
    matches,
    competitionMatches,
    availableRounds,
    selectedRoundId,
    setSelectedRoundId,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    onlyMyClub,
    setOnlyMyClub,
    filteredCalendarMatches,
    policy: baseDataset.policy,
    hasSeasonStarted: baseDataset.hasSeasonStarted,
    isDraftLocked: baseDataset.isDraftLocked,
    kpiSummary,
    userClubId,
    userRole,
    actor,
    canResolveConflicts: canActorResolveConflict(baseDataset.policy, userRole),
    isMemberOfFederation,
    feedback,
    dismissFeedback,
    inspectedMatch,
    openMatchDetail: (matchId) => setInspectedMatchId(matchId),
    closeMatchDetail: () => setInspectedMatchId(null),
    reportDialog:
      reportDialogMatch && reportDialogState
        ? { match: reportDialogMatch, mode: reportDialogState.mode }
        : null,
    openReportDialog: (matchId, mode = "report") =>
      setReportDialogState({ matchId, mode }),
    closeReportDialog: () => setReportDialogState(null),
    scheduleMatch,
    openScheduleDialog: (matchId) => setScheduleMatchId(matchId),
    closeScheduleDialog: () => setScheduleMatchId(null),
    walkoverMatch,
    openWalkoverDialog: (matchId) => setWalkoverMatchId(matchId),
    closeWalkoverDialog: () => setWalkoverMatchId(null),
    handleSubmitReport,
    handleConfirmPendingReport,
    handleResolveConflict,
    handleWalkover,
    handleUpdateSchedule,
  };
}
