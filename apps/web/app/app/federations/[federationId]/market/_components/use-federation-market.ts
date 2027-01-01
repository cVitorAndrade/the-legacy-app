"use client";

import type { SeasonOperationsPublicSummary } from "@repo/contracts";
import {
  useFederationDashboardBridge,
  type FederationDashboardBridgeError,
} from "../../../../../../hooks/use-federation-dashboard-bridge";
import type {
  DashboardClubFinanceState,
  FederationOnboardingScenario,
} from "../../../../../../types/federation-dashboard";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import type {
  FederationMarketWindowStatus,
  UserFederationRole,
} from "../../../_shared/user-memberships";

export interface UseFederationMarketResult {
  isLoading: boolean;
  isNotFound: boolean;
  loadError: FederationDashboardBridgeError | null;
  retry: () => void;
  scenario: FederationOnboardingScenario | null;
  activeClub: OnboardingClub | null;
  viewerClubFinance: DashboardClubFinanceState | null;
  viewerRole: UserFederationRole;
  operationsSummary: SeasonOperationsPublicSummary;
  marketStatus: FederationMarketWindowStatus;
  hasActiveSeason: boolean;
  isDraftLocked: boolean;
  isSeasonFinished: boolean;
  isMemberOfFederation: boolean;
}

/**
 * Regra: PLT-TEN-01, PLT-TEN-02, FIN-LED-05 (A11-07, A19-01, A19-05) —
 * conecta `/market` diretamente a `GET /federations/:id/dashboard`, eliminando
 * o fallback falso de `€ 85M`, os 12 leilões fictícios, o fallback de clube alheio
 * (`effectiveClubs[0]`) e a leitura de `sessionStorage`.
 */
export function useFederationMarket(params: {
  federationId: string;
}): UseFederationMarketResult {
  const { federationId } = params;

  const bridge = useFederationDashboardBridge({
    federationId,
    fallbackErrorMessage:
      "Não foi possível carregar o Mercado desta federação. Tente novamente em instantes.",
  });

  const marketStatus: FederationMarketWindowStatus =
    bridge.dashboard?.season?.marketStatus ?? "closed";

  return {
    isLoading: bridge.isLoading,
    isNotFound: bridge.isNotFound,
    loadError: bridge.loadError,
    retry: bridge.retry,
    scenario: bridge.scenario,
    activeClub: bridge.viewerClub,
    viewerClubFinance: bridge.viewerClubFinance,
    viewerRole: bridge.viewerRole,
    operationsSummary: bridge.operationsSummary,
    marketStatus,
    hasActiveSeason: bridge.hasActiveSeason,
    isDraftLocked: bridge.isDraftLocked,
    isSeasonFinished: bridge.isSeasonFinished,
    isMemberOfFederation: bridge.dashboard !== null,
  };
}
