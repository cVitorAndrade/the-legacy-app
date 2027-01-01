"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  extractSeasonOperationsPublicSummary,
  type SeasonOperationsPublicSummary,
} from "@repo/contracts";
import type { OnboardingClub } from "../app/app/federations/_shared/club-assignment";
import type { UserFederationRole } from "../app/app/federations/_shared/user-memberships";
import {
  extractOnboardingApiError,
  getFederationDashboardClient,
  mapDashboardApiToScenarioAndMetadata,
  type FederationDashboardApiResponse,
} from "../lib/federations.api";
import { useAuthStore } from "../store/auth.store";
import type {
  DashboardClubFinanceState,
  DashboardCupSummary,
  DashboardDivisionSummary,
  FederationCatalogMetadata,
  FederationOnboardingScenario,
} from "../types/federation-dashboard";

export interface FederationDashboardBridgeError {
  statusCode: number | null;
  code: string | null;
  message: string;
}

export interface UseFederationDashboardBridgeResult {
  isLoading: boolean;
  isNotFound: boolean;
  loadError: FederationDashboardBridgeError | null;
  retry: () => void;
  dashboard: FederationDashboardApiResponse | null;
  scenario: FederationOnboardingScenario | null;
  metadata: FederationCatalogMetadata;
  divisions: readonly DashboardDivisionSummary[];
  cups: readonly DashboardCupSummary[];
  clubs: readonly OnboardingClub[];
  viewerClub: OnboardingClub | null;
  viewerClubId: string | null;
  viewerRole: UserFederationRole;
  viewerClubFinance: DashboardClubFinanceState | null;
  operationsSummary: SeasonOperationsPublicSummary;
  hasActiveSeason: boolean;
  isDraftLocked: boolean;
  isSeasonFinished: boolean;
}

const EMPTY_METADATA: FederationCatalogMetadata = {
  description: null,
  established: null,
  verified: false,
  connectionType: null,
  economyModel: null,
  scheduleCadence: null,
  competitions: [],
  rules: [],
};

const DEFAULT_OPERATIONS_SUMMARY = extractSeasonOperationsPublicSummary(
  undefined,
  undefined,
);

/**
 * Regra: PLT-TEN-01, PLT-TEN-02, estados-de-interface (A11-07, A17-01, A18-01, A19-01) —
 * conecta as rotas `/standings`, `/standings/[ranking]`, `/matches`, `/training` e `/market`
 * diretamente ao contexto real retornado por `GET /federations/:id/dashboard`, tratando
 * `404 FEDERATION_NOT_FOUND` (inclusive outro tenant) como `isNotFound = true` e
 * preservando os 4 estados assíncronos sem nenhum fallback mock ou `sessionStorage`.
 */
export function useFederationDashboardBridge(params: {
  federationId: string;
  fallbackErrorMessage: string;
}): UseFederationDashboardBridgeResult {
  const { federationId, fallbackErrorMessage } = params;
  const authUser = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);

  const [payload, setPayload] = useState<{
    federationId: string;
    data: FederationDashboardApiResponse;
  } | null>(null);
  const [errorState, setErrorState] = useState<{
    federationId: string;
    error: FederationDashboardBridgeError;
  } | null>(null);
  const [isFetching, setIsFetching] = useState(true);
  const [retryNonce, setRetryNonce] = useState(0);
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    if (!isAuthHydrated) {
      return;
    }

    const requestId = ++fetchSeqRef.current;
    setIsFetching(true);
    setErrorState(null);

    getFederationDashboardClient(federationId)
      .then((data) => {
        if (requestId !== fetchSeqRef.current) return;
        setPayload({ federationId, data });
        setErrorState(null);
      })
      .catch((error: unknown) => {
        if (requestId !== fetchSeqRef.current) return;
        const extracted = extractOnboardingApiError(
          error,
          fallbackErrorMessage,
        );
        setPayload(null);
        setErrorState({
          federationId,
          error: {
            statusCode: extracted.statusCode,
            code: extracted.code,
            message: extracted.message,
          },
        });
      })
      .finally(() => {
        if (requestId === fetchSeqRef.current) {
          setIsFetching(false);
        }
      });

    return () => {
      fetchSeqRef.current += 1;
    };
  }, [accessToken, federationId, fallbackErrorMessage, isAuthHydrated, retryNonce]);

  const retry = useCallback(() => {
    setRetryNonce((prev) => prev + 1);
  }, []);

  const dashboard =
    payload && payload.federationId === federationId ? payload.data : null;
  const currentError =
    errorState && errorState.federationId === federationId
      ? errorState.error
      : null;

  const isNotFound =
    currentError !== null &&
    (currentError.statusCode === 404 ||
      currentError.code === "FEDERATION_NOT_FOUND");

  const isLoading =
    !isAuthHydrated ||
    (isFetching && dashboard === null && currentError === null);

  const mapped = useMemo(() => {
    if (!dashboard) {
      return {
        scenario: null as FederationOnboardingScenario | null,
        metadata: EMPTY_METADATA,
      };
    }

    const result = mapDashboardApiToScenarioAndMetadata(dashboard, {
      id: authUser?.id ?? dashboard.membership.memberId,
      name: authUser?.name ?? "Técnico",
      username: authUser?.username ?? "tecnico",
    });
    return {
      scenario: result.scenario,
      metadata: result.metadata,
    };
  }, [authUser?.id, authUser?.name, authUser?.username, dashboard]);

  const clubs = useMemo(
    () => mapped.scenario?.clubs ?? [],
    [mapped.scenario],
  );
  const viewerClubId = dashboard?.membership.clubId ?? null;
  const viewerClub = useMemo(
    () =>
      viewerClubId
        ? (clubs.find((club) => club.id === viewerClubId) ?? null)
        : null,
    [clubs, viewerClubId],
  );

  const operationsSummary =
    dashboard?.season?.operationsSummary ?? DEFAULT_OPERATIONS_SUMMARY;

  return {
    isLoading,
    isNotFound,
    loadError: isNotFound ? null : currentError,
    retry,
    dashboard,
    scenario: mapped.scenario,
    metadata: mapped.metadata,
    divisions: dashboard?.divisions ?? [],
    cups: dashboard?.cups ?? [],
    clubs,
    viewerClub,
    viewerClubId,
    viewerRole: dashboard?.membership.role ?? "member",
    viewerClubFinance: dashboard?.viewerClubFinance ?? null,
    operationsSummary,
    hasActiveSeason: dashboard !== null && dashboard.season !== null,
    isDraftLocked: Boolean(dashboard?.season?.isLiveDraftPending),
    isSeasonFinished: dashboard?.season?.status === "finished",
  };
}
