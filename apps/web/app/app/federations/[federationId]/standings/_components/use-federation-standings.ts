"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { SeasonOperationsPublicSummary } from "@repo/contracts";
import {
  useFederationDashboardBridge,
  type FederationDashboardBridgeError,
} from "../../../../../../hooks/use-federation-dashboard-bridge";
import {
  EMPTY_DIVISION_RANKINGS,
  buildDashboardCompetitionOptions,
  buildPreSeasonDivisionTableFromDashboard,
} from "../../../../../../lib/competitions";
import type { CompetitionOption } from "../../../../../../types/competitions";
import type {
  DashboardCupSummary,
  DashboardDivisionSummary,
  FederationCatalogMetadata,
  FederationOnboardingScenario,
} from "../../../../../../types/federation-dashboard";
import type {
  CompetitionZone,
  DivisionIndividualRankings,
  DivisionSummaryMetrics,
  EnrichedClubStandingRow,
  StandingNavKey,
} from "../../../../../../types/standings";

export interface UseFederationStandingsState {
  isLoading: boolean;
  isNotFound: boolean;
  loadError: FederationDashboardBridgeError | null;
  retry: () => void;
  scenario: FederationOnboardingScenario | null;
  metadata: FederationCatalogMetadata;
  competitions: readonly CompetitionOption[];
  activeCompetition: CompetitionOption | null;
  selectedCompetitionId: string | null;
  setSelectedCompetitionId: (competitionId: string) => void;
  divisions: readonly DashboardDivisionSummary[];
  cups: readonly DashboardCupSummary[];
  activeDivision: DashboardDivisionSummary | null;
  activeCupSummary: DashboardCupSummary | null;
  rows: EnrichedClubStandingRow[];
  zones: CompetitionZone[];
  summary: DivisionSummaryMetrics;
  rankings: DivisionIndividualRankings;
  userClubId: string | null;
  userClubRow: EnrichedClubStandingRow | null;
  isMemberOfFederation: boolean;
  hasActiveSeason: boolean;
  isDraftLocked: boolean;
  isSeasonFinished: boolean;
  operationsSummary: SeasonOperationsPublicSummary;
  buildRankingHref: (target: StandingNavKey) => string;
}

const EMPTY_SUMMARY: DivisionSummaryMetrics = {
  hasSeasonStarted: false,
  currentRound: 0,
  totalRounds: 0,
  seasonProgressPercent: 0,
  totalGoals: 0,
  goalsPerMatch: 0,
  bestAttack: null,
  bestDefense: null,
  bestHome: null,
  bestAway: null,
};

/**
 * Regra: PLT-TEN-01, PLT-TEN-02, A11-07, A17-01, A17-11 —
 * conecta `/standings` e `/standings/[ranking]` diretamente ao contexto real de
 * `GET /federations/:id/dashboard`, sem mocks, sem `sessionStorage` e sem fabricar jogos.
 */
export function useFederationStandings(params: {
  federationId: string;
}): UseFederationStandingsState {
  const { federationId } = params;
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const bridge = useFederationDashboardBridge({
    federationId,
    fallbackErrorMessage:
      "Não foi possível carregar a classificação desta federação. Tente novamente em instantes.",
  });

  const userClubId = bridge.viewerClubId;
  const userClubDivisionId = bridge.viewerClub?.divisionId ?? null;
  const isMemberOfFederation = bridge.dashboard !== null;

  const setSelectedCompetitionId = useCallback(
    (competitionId: string) => {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("division");
      nextParams.set("competition", competitionId);
      router.replace(`${pathname}?${nextParams.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const competitions = useMemo(
    () =>
      buildDashboardCompetitionOptions({
        divisions: bridge.divisions,
        cups: bridge.cups,
        clubs: bridge.clubs,
        userClubId,
        isLiveDraftPending: bridge.isDraftLocked,
        seasonStatus: bridge.dashboard?.season?.status ?? null,
      }),
    [
      bridge.divisions,
      bridge.cups,
      bridge.clubs,
      userClubId,
      bridge.isDraftLocked,
      bridge.dashboard?.season?.status,
    ],
  );

  // Regra: estados-de-interface — URL (`?competition=` / `?division=`) é a fonte única da seleção ativa
  const queryCompetitionId =
    searchParams.get("competition") ?? searchParams.get("division");

  const selectedCompetitionId = useMemo(() => {
    if (competitions.length === 0) return null;

    if (
      queryCompetitionId &&
      competitions.some((item) => item.id === queryCompetitionId)
    ) {
      return queryCompetitionId;
    }

    if (
      userClubDivisionId &&
      competitions.some((item) => item.id === userClubDivisionId)
    ) {
      return userClubDivisionId;
    }

    return competitions[0]?.id ?? null;
  }, [competitions, queryCompetitionId, userClubDivisionId]);

  const activeCompetition = useMemo(
    () =>
      competitions.find((item) => item.id === selectedCompetitionId) ??
      competitions[0] ??
      null,
    [competitions, selectedCompetitionId],
  );

  const activeDivision = useMemo(
    () =>
      activeCompetition?.kind === "league"
        ? (bridge.divisions.find((div) => div.id === activeCompetition.id) ??
          null)
        : null,
    [activeCompetition, bridge.divisions],
  );

  const activeCupSummary = useMemo(
    () =>
      activeCompetition?.kind === "cup"
        ? (bridge.cups.find((cup) => cup.id === activeCompetition.id) ?? null)
        : null,
    [activeCompetition, bridge.cups],
  );

  const leagueData = useMemo(() => {
    if (!activeDivision) {
      return {
        rows: [] as EnrichedClubStandingRow[],
        zones: [] as CompetitionZone[],
        summary: EMPTY_SUMMARY,
      };
    }

    return buildPreSeasonDivisionTableFromDashboard({
      division: activeDivision,
      clubs: bridge.clubs,
    });
  }, [activeDivision, bridge.clubs]);

  const userClubRow = useMemo(
    () =>
      userClubId
        ? (leagueData.rows.find((row) => row.club.id === userClubId) ?? null)
        : null,
    [leagueData.rows, userClubId],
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
    isLoading: bridge.isLoading,
    isNotFound: bridge.isNotFound,
    loadError: bridge.loadError,
    retry: bridge.retry,
    scenario: bridge.scenario,
    metadata: bridge.metadata,
    competitions,
    activeCompetition,
    selectedCompetitionId,
    setSelectedCompetitionId,
    divisions: bridge.divisions,
    cups: bridge.cups,
    activeDivision,
    activeCupSummary,
    rows: leagueData.rows,
    zones: leagueData.zones,
    summary: leagueData.summary,
    rankings: EMPTY_DIVISION_RANKINGS,
    userClubId,
    userClubRow,
    isMemberOfFederation,
    hasActiveSeason: bridge.hasActiveSeason,
    isDraftLocked: bridge.isDraftLocked,
    isSeasonFinished: bridge.isSeasonFinished,
    operationsSummary: bridge.operationsSummary,
    buildRankingHref,
  };
}
