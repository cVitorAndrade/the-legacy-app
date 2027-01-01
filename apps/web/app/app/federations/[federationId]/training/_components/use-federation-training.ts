"use client";

import { useMemo } from "react";
import type { SeasonOperationsPublicSummary } from "@repo/contracts";
import {
  useFederationDashboardBridge,
  type FederationDashboardBridgeError,
} from "../../../../../../hooks/use-federation-dashboard-bridge";
import type { FederationOnboardingScenario } from "../../../../../../types/federation-dashboard";
import type {
  DeployModalState,
  FederationTrainingPolicy,
  SquadAvailabilityFilter,
  SquadPositionFilter,
} from "../../../../../../types/training";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import type { UserFederationRole } from "../../../_shared/user-memberships";

export type {
  DeployModalState,
  SquadAvailabilityFilter,
  SquadPositionFilter,
};

export interface UseFederationTrainingState {
  isLoading: boolean;
  isNotFound: boolean;
  loadError: FederationDashboardBridgeError | null;
  retry: () => void;
  scenario: FederationOnboardingScenario | null;
  policy: FederationTrainingPolicy;
  operationsSummary: SeasonOperationsPublicSummary;
  activeClub: OnboardingClub | null;
  userRole: UserFederationRole;
  isMemberOfFederation: boolean;
  hasActiveSeason: boolean;
  isDraftLocked: boolean;
  isSeasonFinished: boolean;
}

/**
 * Regra: PLT-TEN-01, PLT-TEN-02, TRN-EVO-01 (A11-07, A19-01, A19-04) —
 * conecta `/training` diretamente a `GET /federations/:id/dashboard`, eliminando
 * `training-store.ts`, `onboarding-mock-data.ts`, a armadilha `"PES 6 Vanilla"`
 * e sessões/evoluções simuladas em `sessionStorage`.
 */
export function useFederationTraining(params: {
  federationId: string;
}): UseFederationTrainingState {
  const { federationId } = params;

  const bridge = useFederationDashboardBridge({
    federationId,
    fallbackErrorMessage:
      "Não foi possível carregar o Centro de Treinos desta federação. Tente novamente em instantes.",
  });

  const policy = useMemo<FederationTrainingPolicy>(() => {
    const ops = bridge.operationsSummary;
    return {
      trainingEnabled: ops.trainingEnabled,
      progressBy: "closed_round",
      allowStats: ops.trainingAllowStats,
      allowSpecialSkills: ops.trainingAllowSpecialSkills,
      allowPositions: ops.trainingAllowPositions,
      durationMultiplier: ops.trainingDurationMultiplier,
      clubSlotLimit: ops.trainingClubSlotLimit,
      maxAttributeCap: ops.maxAttributeCap,
      disabledReason: ops.trainingEnabled
        ? undefined
        : "A comissão organizadora manteve a evolução por treinos desativada nesta temporada.",
    };
  }, [bridge.operationsSummary]);

  return {
    isLoading: bridge.isLoading,
    isNotFound: bridge.isNotFound,
    loadError: bridge.loadError,
    retry: bridge.retry,
    scenario: bridge.scenario,
    policy,
    operationsSummary: bridge.operationsSummary,
    activeClub: bridge.viewerClub,
    userRole: bridge.viewerRole,
    isMemberOfFederation: bridge.dashboard !== null,
    hasActiveSeason: bridge.hasActiveSeason,
    isDraftLocked: bridge.isDraftLocked,
    isSeasonFinished: bridge.isSeasonFinished,
  };
}
