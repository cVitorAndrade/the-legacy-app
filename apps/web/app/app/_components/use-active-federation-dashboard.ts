"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActiveFederation } from "../../../components/active-federation-provider";
import {
  extractOnboardingApiError,
  getFederationDashboardClient,
  mapDashboardApiToScenarioAndMetadata,
  type FederationDashboardApiResponse,
} from "../../../lib/federations.api";
import { useAuthStore } from "../../../store/auth.store";
import type {
  DashboardClubFinanceState,
  DashboardCupSummary,
  DashboardDivisionSummary,
  FederationCatalogMetadata,
  FederationOccupancySummary,
} from "../../../types/federation-dashboard";
import type { ClubBindingAuditEntry } from "../federations/_shared/club-assignment";
import type {
  UserFederationClubSummary,
  UserFederationMembership,
} from "../federations/_shared/user-memberships";
import type { FederationOnboardingScenario } from "../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import {
  buildDivisionStandings,
  computeClubWinRate,
  computeFederationOccupancy,
} from "./active-federation-dashboard-utils";

export interface ActiveFederationDashboardState {
  isHydrated: boolean;
  dashboardError: string | null;
  dashboardErrorCode: string | null;
  retryDashboard: () => void;
  memberships: UserFederationMembership[];
  activeMembership: UserFederationMembership | null;
  activeClub: UserFederationClubSummary | null;
  scenario: FederationOnboardingScenario | null;
  divisions: DashboardDivisionSummary[];
  cups: DashboardCupSummary[];
  liveClubs: UserFederationClubSummary[];
  auditLog: ClubBindingAuditEntry[];
  metadata: FederationCatalogMetadata;
  federationTimezone: string | undefined;
  seasonStatus: string | null;
  adminPendingActionsCount: number;
  occupancy: FederationOccupancySummary;
  finance: DashboardClubFinanceState | null;
  winRate: number | null;
  selectedDivisionId: string | null;
  setSelectedDivisionId: (divisionId: string) => void;
  divisionStandings: UserFederationClubSummary[];
  switchFederationInPlace: (federationId: string) => void;
  openJoinInviteModal: () => void;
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

export function useActiveFederationDashboard(): ActiveFederationDashboardState {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const {
    isHydrated: isMembershipsHydrated,
    memberships,
    membershipsError,
    membershipsErrorCode,
    activeMembership,
    selectFederation,
    refreshMemberships,
    openJoinInviteModal,
  } = useActiveFederation();
  const authUser = useAuthStore((state) => state.user);

  const activeFederationId = activeMembership?.federationId ?? null;

  const [dashboardPayload, setDashboardPayload] = useState<{
    federationId: string;
    data: FederationDashboardApiResponse;
  } | null>(null);
  const [dashboardFetchError, setDashboardFetchError] = useState<string | null>(
    null,
  );
  const [dashboardFetchErrorCode, setDashboardFetchErrorCode] = useState<
    string | null
  >(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    if (!isMembershipsHydrated) return;

    if (!activeFederationId) {
      setDashboardPayload(null);
      setDashboardFetchError(null);
      setDashboardFetchErrorCode(null);
      setIsLoadingDashboard(false);
      return;
    }

    const requestId = ++fetchSeqRef.current;
    setIsLoadingDashboard(true);
    setDashboardFetchError(null);
    setDashboardFetchErrorCode(null);

    getFederationDashboardClient(activeFederationId)
      .then((data) => {
        if (requestId !== fetchSeqRef.current) return;
        setDashboardPayload({ federationId: activeFederationId, data });
        setDashboardFetchError(null);
        setDashboardFetchErrorCode(null);
      })
      .catch((error: unknown) => {
        if (requestId !== fetchSeqRef.current) return;
        // Regra: A02-08, estados-de-interface — trata erros da API pelo code retornado
        const extracted = extractOnboardingApiError(
          error,
          "Não foi possível carregar os dados do painel da federação. Verifique sua conexão e tente novamente.",
        );
        setDashboardPayload(null);
        setDashboardFetchError(extracted.message);
        setDashboardFetchErrorCode(extracted.code);
      })
      .finally(() => {
        if (requestId === fetchSeqRef.current) {
          setIsLoadingDashboard(false);
        }
      });
  }, [isMembershipsHydrated, activeFederationId, retryNonce]);

  const retryDashboard = useCallback(() => {
    if (!activeFederationId || dashboardFetchErrorCode === "FEDERATION_NOT_FOUND") {
      void refreshMemberships();
    }
    if (activeFederationId) {
      setRetryNonce((prev) => prev + 1);
    }
  }, [activeFederationId, dashboardFetchErrorCode, refreshMemberships]);

  const currentDashboard =
    dashboardPayload && dashboardPayload.federationId === activeFederationId
      ? dashboardPayload.data
      : null;

  const mapped = useMemo(() => {
    if (!currentDashboard) {
      return {
        scenario: null as FederationOnboardingScenario | null,
        metadata: EMPTY_METADATA,
        auditLog: [] as ClubBindingAuditEntry[],
      };
    }

    return mapDashboardApiToScenarioAndMetadata(currentDashboard, {
      id: authUser?.id ?? "current-user",
      name: authUser?.name ?? "Você",
      username: authUser?.username ?? "tecnico",
    });
  }, [currentDashboard, authUser?.id, authUser?.name, authUser?.username]);

  const { scenario, metadata, auditLog } = mapped;
  const divisions = useMemo(
    () => currentDashboard?.divisions ?? [],
    [currentDashboard],
  );
  const cups = useMemo(
    () => currentDashboard?.cups ?? [],
    [currentDashboard],
  );
  const liveClubs = useMemo(
    () => currentDashboard?.clubs ?? [],
    [currentDashboard],
  );

  // Regra: A02-14 — deriva o clube ativo diretamente de currentDashboard.clubs (fonte única viva da tela)
  const activeClub = useMemo<UserFederationClubSummary | null>(() => {
    if (currentDashboard) {
      const boundClubId = currentDashboard.membership.clubId;
      if (!boundClubId) return null;
      return (
        currentDashboard.clubs.find((club) => club.id === boundClubId) ?? null
      );
    }
    return activeMembership?.club ?? null;
  }, [currentDashboard, activeMembership]);

  const defaultDivisionId =
    activeClub?.divisionId ?? divisions[0]?.id ?? null;

  // Regra: A02-15, estados-de-interface — divisão selecionada sincronizada na URL (?division=)
  const urlDivisionId = searchParams.get("division");

  const setSelectedDivisionId = useCallback(
    (divisionId: string) => {
      if (!activeFederationId) return;
      const nextParams = new URLSearchParams(searchParams.toString());
      if (divisionId === defaultDivisionId) {
        nextParams.delete("division");
      } else {
        nextParams.set("division", divisionId);
      }
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [activeFederationId, defaultDivisionId, pathname, router, searchParams],
  );

  const effectiveDivisionId = useMemo(() => {
    if (!activeFederationId || divisions.length === 0) return null;
    if (urlDivisionId && divisions.some((div) => div.id === urlDivisionId)) {
      return urlDivisionId;
    }
    return defaultDivisionId;
  }, [activeFederationId, divisions, urlDivisionId, defaultDivisionId]);

  // Limpa ?division= obsoleto da URL quando a federação ativa muda via TeamSwitcher / Alt+1..9
  useEffect(() => {
    if (!currentDashboard || !urlDivisionId) return;
    const isValidDivision = divisions.some((div) => div.id === urlDivisionId);
    if (!isValidDivision) {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("division");
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    }
  }, [currentDashboard, divisions, pathname, router, searchParams, urlDivisionId]);

  const occupancy = useMemo(
    () =>
      currentDashboard?.occupancy ?? computeFederationOccupancy(liveClubs),
    [currentDashboard, liveClubs],
  );

  // Regra: FIN-LED-05 (A02-01) — usa dados financeiros reais da API (sem finance-store.ts e sem heurística 18%)
  const finance = useMemo<DashboardClubFinanceState | null>(() => {
    if (currentDashboard?.viewerClubFinance) {
      return currentDashboard.viewerClubFinance;
    }
    if (!activeClub) return null;
    return {
      clubId: activeClub.id,
      accountingBalance: activeClub.budget,
      availableBalance: activeClub.availableBalance ?? activeClub.budget,
      escrowReserved: activeClub.escrowReserved ?? 0,
      estimatedRoundPayroll: 0,
      salariesEnabled: false,
      isEconomyFrozen: activeClub.isEconomyFrozen,
      currencySymbol: activeClub.currencySymbol,
    };
  }, [currentDashboard, activeClub]);

  const winRate = useMemo(
    () => (activeClub ? computeClubWinRate(activeClub.standing) : null),
    [activeClub],
  );

  const divisionStandings = useMemo(
    () => buildDivisionStandings(liveClubs, effectiveDivisionId),
    [liveClubs, effectiveDivisionId],
  );

  const switchFederationInPlace = useCallback(
    (federationId: string) => {
      if (searchParams.has("division")) {
        const nextParams = new URLSearchParams(searchParams.toString());
        nextParams.delete("division");
        const query = nextParams.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, {
          scroll: false,
        });
      }
      selectFederation(federationId, { navigateTo: "none" });
    },
    [pathname, router, searchParams, selectFederation],
  );

  const dashboardError =
    dashboardFetchError ?? (memberships.length === 0 ? membershipsError : null);
  const dashboardErrorCode =
    dashboardFetchErrorCode ??
    (memberships.length === 0 ? membershipsErrorCode : null);

  // Regra: estados-de-interface — garante que nunca há flash de estado vazio antes do fetch da federação ativa liquidar
  const hasSettledCurrentFederation =
    !activeFederationId ||
    currentDashboard !== null ||
    dashboardFetchError !== null;
  const isHydrated =
    isMembershipsHydrated && !isLoadingDashboard && hasSettledCurrentFederation;

  return {
    isHydrated,
    dashboardError,
    dashboardErrorCode,
    retryDashboard,
    memberships,
    activeMembership,
    activeClub,
    scenario,
    divisions,
    cups,
    liveClubs,
    auditLog,
    metadata,
    federationTimezone:
      currentDashboard?.federation.timezone ?? activeMembership?.timezone,
    seasonStatus:
      currentDashboard?.season?.status ?? activeMembership?.seasonStatus ?? null,
    adminPendingActionsCount:
      currentDashboard?.membership.adminPendingActionsCount ??
      activeMembership?.adminPendingActionsCount ??
      0,
    occupancy,
    finance,
    winRate,
    selectedDivisionId: effectiveDivisionId,
    setSelectedDivisionId,
    divisionStandings,
    switchFederationInPlace,
    openJoinInviteModal,
  };
}
