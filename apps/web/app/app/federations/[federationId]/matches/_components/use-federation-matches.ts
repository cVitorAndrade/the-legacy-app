"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { SeasonOperationsPublicSummary } from "@repo/contracts";
import {
  useFederationDashboardBridge,
  type FederationDashboardBridgeError,
} from "../../../../../../hooks/use-federation-dashboard-bridge";
import { buildDashboardCompetitionOptions } from "../../../../../../lib/competitions";
import type { CompetitionOption } from "../../../../../../types/competitions";
import type {
  DashboardCupSummary,
  DashboardDivisionSummary,
  FederationOnboardingScenario,
} from "../../../../../../types/federation-dashboard";
import type {
  FederationMatchPolicy,
  MatchesKpiSummary,
} from "../../../../../../types/matches";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import type { UserFederationRole } from "../../../_shared/user-memberships";

export interface UseFederationMatchesState {
  isLoading: boolean;
  isNotFound: boolean;
  loadError: FederationDashboardBridgeError | null;
  retry: () => void;
  scenario: FederationOnboardingScenario | null;
  divisions: readonly DashboardDivisionSummary[];
  cups: readonly DashboardCupSummary[];
  competitions: readonly CompetitionOption[];
  selectedCompetitionId: string | "all";
  activeCompetition: CompetitionOption | null;
  setSelectedCompetitionId: (competitionId: string | "all") => void;
  policy: FederationMatchPolicy;
  operationsSummary: SeasonOperationsPublicSummary;
  kpiSummary: MatchesKpiSummary;
  viewerClub: OnboardingClub | null;
  userClubId: string | null;
  userRole: UserFederationRole;
  hasActiveSeason: boolean;
  isDraftLocked: boolean;
  isSeasonFinished: boolean;
  isMemberOfFederation: boolean;
}

const EMPTY_KPI_SUMMARY: MatchesKpiSummary = {
  totalMatches: 0,
  confirmedCount: 0,
  scheduledCount: 0,
  pendingApprovalCount: 0,
  openConflictsCount: 0,
  urgentDeadlinesCount: 0,
  userPendingActionsCount: 0,
  currentRoundLabel: "Pré-Temporada",
  currentRoundStatusLabel: "Sem rodadas abertas",
  currentRoundProgressPercent: 0,
};

/**
 * Regra: PLT-TEN-01, PLT-TEN-02, A11-07, A18-01, A18-11 —
 * conecta `/matches` ao contexto real de `GET /federations/:id/dashboard`, eliminando
 * `matches-store.ts`, `onboarding-mock-data.ts` e partidas/suspensões fabricadas.
 */
export function useFederationMatches(params: {
  federationId: string;
}): UseFederationMatchesState {
  const { federationId } = params;
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const bridge = useFederationDashboardBridge({
    federationId,
    fallbackErrorMessage:
      "Não foi possível carregar a Central de Jogos desta federação. Tente novamente em instantes.",
  });

  const competitions = useMemo(
    () =>
      buildDashboardCompetitionOptions({
        divisions: bridge.divisions,
        cups: bridge.cups,
        clubs: bridge.clubs,
        userClubId: bridge.viewerClubId,
        isLiveDraftPending: bridge.isDraftLocked,
        seasonStatus: bridge.dashboard?.season?.status ?? null,
      }),
    [
      bridge.divisions,
      bridge.cups,
      bridge.clubs,
      bridge.viewerClubId,
      bridge.isDraftLocked,
      bridge.dashboard?.season?.status,
    ],
  );

  const setSelectedCompetitionId = useCallback(
    (competitionId: string | "all") => {
      const nextParams = new URLSearchParams(searchParams.toString());
      if (competitionId === "all") {
        nextParams.delete("competition");
      } else {
        nextParams.set("competition", competitionId);
      }
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  // Regra: estados-de-interface, A18-11 — URL (`?competition=`) é a fonte única do filtro de competição
  const selectedCompetitionId = useMemo<string | "all">(() => {
    const queryCompetitionId = searchParams.get("competition");
    if (
      queryCompetitionId &&
      competitions.some((item) => item.id === queryCompetitionId)
    ) {
      return queryCompetitionId;
    }

    return "all";
  }, [competitions, searchParams]);

  const activeCompetition = useMemo(
    () =>
      selectedCompetitionId === "all"
        ? null
        : (competitions.find((item) => item.id === selectedCompetitionId) ??
          null),
    [competitions, selectedCompetitionId],
  );

  const policy = useMemo<FederationMatchPolicy>(() => {
    const { operationsSummary } = bridge;
    const { matchReporting } = operationsSummary;

    return {
      registerMode: matchReporting.registerMode,
      autoConfirmMatchingScore: matchReporting.autoConfirmMatchingScore,
      resultDetailLevel: matchReporting.resultDetailLevel,
      requireScoreScreenshot: matchReporting.requireScoreScreenshot,
      approvalMode: matchReporting.approvalMode,
      autoApprovalHours: matchReporting.autoApprovalHours,
      conflictResolver: operationsSummary.conflictResolver,
      woDefaultWinnerGoals: operationsSummary.woDefaultWinnerGoals,
      woFineEnabled: operationsSummary.woFineEnabled,
      woFineAmount: operationsSummary.woFineAmount,
      currencySymbol: bridge.scenario?.currencySymbol ?? "€",
    };
  }, [bridge]);

  return {
    isLoading: bridge.isLoading,
    isNotFound: bridge.isNotFound,
    loadError: bridge.loadError,
    retry: bridge.retry,
    scenario: bridge.scenario,
    divisions: bridge.divisions,
    cups: bridge.cups,
    competitions,
    selectedCompetitionId,
    activeCompetition,
    setSelectedCompetitionId,
    policy,
    operationsSummary: bridge.operationsSummary,
    kpiSummary: EMPTY_KPI_SUMMARY,
    viewerClub: bridge.viewerClub,
    userClubId: bridge.viewerClubId,
    userRole: bridge.viewerRole,
    hasActiveSeason: bridge.hasActiveSeason,
    isDraftLocked: bridge.isDraftLocked,
    isSeasonFinished: bridge.isSeasonFinished,
    isMemberOfFederation: bridge.dashboard !== null,
  };
}
