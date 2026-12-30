"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type {
  OnboardingClub,
  OnboardingDivision,
} from "../../../_shared/club-assignment";
import {
  loadStoredOnboardingPatch,
  resolveFederationScenarioClient,
} from "../../../_shared/federation-invites-store";
import type { FederationCatalogMetadata } from "../../../../../../types/federation-dashboard";
import { getPrototypeStandingsCatalogMetadata } from "./standings-prototype-metadata";
import type {
  FederationOnboardingScenario,
  OnboardingCup,
} from "../../onboarding/_components/onboarding-mock-data";
import {
  buildCupStandingsView,
  buildFederationCompetitionOptions,
  type CompetitionOption,
  type CupStandingsView,
} from "./cup-engine";
import {
  buildDivisionIndividualRankings,
  buildDivisionSummaryMetrics,
  buildEnrichedDivisionTable,
  type CompetitionZone,
  type DivisionIndividualRankings,
  type DivisionSummaryMetrics,
  type EnrichedClubStandingRow,
  type StandingNavKey,
} from "./standings-engine";

export interface UseFederationStandingsState {
  isHydrated: boolean;
  scenario: FederationOnboardingScenario | null;
  metadata: FederationCatalogMetadata;
  competitions: readonly CompetitionOption[];
  activeCompetition: CompetitionOption | null;
  selectedCompetitionId: string | null;
  setSelectedCompetitionId: (competitionId: string) => void;
  divisions: readonly OnboardingDivision[];
  cups: readonly OnboardingCup[];
  activeDivision: OnboardingDivision | null;
  activeCupView: CupStandingsView | null;
  rows: EnrichedClubStandingRow[];
  zones: CompetitionZone[];
  summary: DivisionSummaryMetrics;
  rankings: DivisionIndividualRankings;
  userClubId: string | null;
  userClubRow: EnrichedClubStandingRow | null;
  isMemberOfFederation: boolean;
  buildRankingHref: (target: StandingNavKey) => string;
}

export function useFederationStandings(params: {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialCompetitionId?: string | null;
}): UseFederationStandingsState {
  const {
    federationId,
    initialScenario,
    initialCompetitionId = null,
  } = params;
  const pathname = usePathname();
  const router = useRouter();
  const { memberships, activeMembership } = useActiveFederation();

  const [resolved, setResolved] = useState<{
    federationId: string;
    isHydrated: boolean;
    scenario: FederationOnboardingScenario | null;
    liveClubs: OnboardingClub[];
  }>(() => ({
    federationId,
    isHydrated: Boolean(initialScenario),
    scenario: initialScenario,
    liveClubs: initialScenario?.clubs ?? [],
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
      });
      return;
    }

    const patch = loadStoredOnboardingPatch(scenario.federationId);
    const liveClubs =
      patch && patch.clubs.length > 0 ? patch.clubs : scenario.clubs;

    setResolved({
      federationId,
      isHydrated: true,
      scenario,
      liveClubs,
    });
  }, [federationId, initialScenario, memberships]);

  const activeResolvedScenario =
    resolved.federationId === federationId
      ? resolved.scenario
      : initialScenario;
  const activeResolvedClubs = useMemo(
    () =>
      resolved.federationId === federationId
        ? resolved.liveClubs
        : (initialScenario?.clubs ?? []),
    [resolved.federationId, resolved.liveClubs, federationId, initialScenario],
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
  const userClubDivisionId = membershipForFederation?.club?.divisionId ?? null;
  const isMemberOfFederation = Boolean(membershipForFederation);

  const [competitionSelection, setCompetitionSelection] = useState<{
    federationId: string;
    competitionId: string;
  } | null>(null);

  const setSelectedCompetitionId = useCallback(
    (competitionId: string) => {
      setCompetitionSelection({ federationId, competitionId });
      const cleanPath = pathname.split(/[?#]/)[0] ?? pathname;
      router.replace(
        `${cleanPath}?competition=${encodeURIComponent(competitionId)}`,
        { scroll: false },
      );
    },
    [federationId, pathname, router],
  );

  const divisions = useMemo(
    () => activeResolvedScenario?.divisions ?? [],
    [activeResolvedScenario],
  );

  const cups = useMemo(
    () => activeResolvedScenario?.cups ?? [],
    [activeResolvedScenario],
  );

  const competitions = useMemo(
    () =>
      buildFederationCompetitionOptions({
        federationId,
        divisions,
        cups,
        clubs: activeResolvedClubs,
        userClubId,
        isLiveDraftPending: activeResolvedScenario?.isLiveDraftPending ?? false,
      }),
    [
      federationId,
      divisions,
      cups,
      activeResolvedClubs,
      userClubId,
      activeResolvedScenario?.isLiveDraftPending,
    ],
  );

  const selectedCompetitionId = useMemo(() => {
    if (competitions.length === 0) return null;

    if (
      initialCompetitionId &&
      competitions.some((item) => item.id === initialCompetitionId)
    ) {
      return initialCompetitionId;
    }

    if (
      competitionSelection &&
      competitionSelection.federationId === federationId &&
      competitions.some(
        (item) => item.id === competitionSelection.competitionId,
      )
    ) {
      return competitionSelection.competitionId;
    }

    if (
      userClubDivisionId &&
      competitions.some((item) => item.id === userClubDivisionId)
    ) {
      return userClubDivisionId;
    }

    return competitions[0]?.id ?? null;
  }, [
    competitions,
    initialCompetitionId,
    competitionSelection,
    federationId,
    userClubDivisionId,
  ]);

  const activeCompetition = useMemo(
    () =>
      competitions.find((item) => item.id === selectedCompetitionId) ??
      competitions[0] ??
      null,
    [competitions, selectedCompetitionId],
  );

  const activeDivision =
    activeCompetition?.kind === "league" ? activeCompetition.division : null;

  const metadata = useMemo(
    () => getPrototypeStandingsCatalogMetadata(federationId),
    [federationId],
  );

  const leagueTable = useMemo(() => {
    if (!activeResolvedScenario || !activeDivision) {
      return {
        rows: [] as EnrichedClubStandingRow[],
        zones: [] as CompetitionZone[],
      };
    }
    return buildEnrichedDivisionTable({
      federationId: activeResolvedScenario.federationId,
      clubs: activeResolvedClubs,
      division: activeDivision,
      allDivisions: activeResolvedScenario.divisions,
      competitions: metadata.competitions,
    });
  }, [
    activeResolvedScenario,
    activeResolvedClubs,
    activeDivision,
    metadata.competitions,
  ]);

  const activeCupView = useMemo<CupStandingsView | null>(() => {
    if (activeCompetition?.kind !== "cup" || !activeResolvedScenario) {
      return null;
    }
    return buildCupStandingsView({
      federationId: activeResolvedScenario.federationId,
      cup: activeCompetition.cup,
      allCups: cups,
      clubs: activeResolvedClubs,
      userClubId,
      isLiveDraftPending: activeResolvedScenario.isLiveDraftPending,
    });
  }, [
    activeCompetition,
    activeResolvedScenario,
    cups,
    activeResolvedClubs,
    userClubId,
  ]);

  const summary = useMemo(
    () => buildDivisionSummaryMetrics(leagueTable.rows),
    [leagueTable.rows],
  );

  const leagueRankings = useMemo(
    () =>
      buildDivisionIndividualRankings({
        federationId,
        rows: leagueTable.rows,
        isLiveDraftPending: activeResolvedScenario?.isLiveDraftPending ?? false,
      }),
    [federationId, leagueTable.rows, activeResolvedScenario?.isLiveDraftPending],
  );

  const rankings = activeCupView ? activeCupView.rankings : leagueRankings;

  const userClubRow = useMemo(
    () =>
      userClubId
        ? (leagueTable.rows.find((row) => row.club.id === userClubId) ?? null)
        : null,
    [leagueTable.rows, userClubId],
  );

  const buildRankingHref = useCallback(
    (target: StandingNavKey) => {
      const base =
        target === "table"
          ? `/app/federations/${federationId}/standings`
          : `/app/federations/${federationId}/standings/${target}`;

      if (competitions.length > 1 && selectedCompetitionId) {
        return `${base}?competition=${encodeURIComponent(selectedCompetitionId)}`;
      }
      return base;
    },
    [federationId, competitions.length, selectedCompetitionId],
  );

  return {
    isHydrated: activeIsHydrated,
    scenario: activeResolvedScenario,
    metadata,
    competitions,
    activeCompetition,
    selectedCompetitionId,
    setSelectedCompetitionId,
    divisions,
    cups,
    activeDivision,
    activeCupView,
    rows: leagueTable.rows,
    zones: leagueTable.zones,
    summary,
    rankings,
    userClubId,
    userClubRow,
    isMemberOfFederation,
    buildRankingHref,
  };
}
