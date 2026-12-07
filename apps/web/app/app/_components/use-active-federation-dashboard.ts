"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useActiveFederation } from "../../../components/active-federation-provider";
import {
  getFederationDashboardClient,
  mapDashboardApiToScenarioAndMetadata,
  type FederationDashboardApiResponse,
} from "../../../lib/federations.api";
import { useAuthStore } from "../../../store/auth.store";
import type {
  ClubBindingAuditEntry,
  OnboardingClub,
} from "../federations/_shared/club-assignment";
import type { UserFederationMembership } from "../federations/_shared/user-memberships";
import type { FederationOnboardingScenario } from "../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import {
  CLUB_FINANCES_UPDATED_EVENT,
  loadLiveClubFinanceSnapshot,
} from "../federations/[federationId]/finances/_components/finance-store";
import {
  buildDivisionStandings,
  buildUpcomingFixtures,
  computeClubFinanceBreakdown,
  computeClubWinRate,
  computeFederationOccupancy,
  type ClubFinanceBreakdown,
  type FederationCatalogMetadata,
  type FederationOccupancySummary,
  type UpcomingFixtureItem,
} from "./active-federation-dashboard-utils";

export interface ActiveFederationDashboardState {
  isHydrated: boolean;
  dashboardError: string | null;
  retryDashboard: () => void;
  memberships: UserFederationMembership[];
  activeMembership: UserFederationMembership | null;
  scenario: FederationOnboardingScenario | null;
  liveClubs: OnboardingClub[];
  auditLog: ClubBindingAuditEntry[];
  metadata: FederationCatalogMetadata;
  occupancy: FederationOccupancySummary;
  upcomingFixtures: UpcomingFixtureItem[];
  finance: ClubFinanceBreakdown | null;
  winRate: number | null;
  selectedDivisionId: string | null;
  setSelectedDivisionId: (divisionId: string) => void;
  divisionStandings: OnboardingClub[];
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
  const {
    isHydrated: isMembershipsHydrated,
    memberships,
    membershipsError,
    activeMembership,
    selectFederation,
    refreshMemberships,
    openJoinInviteModal,
  } = useActiveFederation();
  const authUser = useAuthStore((state) => state.user);

  const activeFederationId = activeMembership?.federationId ?? null;
  const activeClub = activeMembership?.club ?? null;

  const [dashboardPayload, setDashboardPayload] = useState<{
    federationId: string;
    data: FederationDashboardApiResponse;
  } | null>(null);
  const [dashboardFetchError, setDashboardFetchError] = useState<string | null>(
    null,
  );
  const [retryNonce, setRetryNonce] = useState(0);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    if (!isMembershipsHydrated) return;

    if (!activeFederationId) {
      setDashboardPayload(null);
      setDashboardFetchError(null);
      setIsLoadingDashboard(false);
      return;
    }

    const requestId = ++fetchSeqRef.current;
    setIsLoadingDashboard(true);
    setDashboardFetchError(null);

    getFederationDashboardClient(activeFederationId)
      .then((data) => {
        if (requestId !== fetchSeqRef.current) return;
        setDashboardPayload({ federationId: activeFederationId, data });
        setDashboardFetchError(null);
      })
      .catch(() => {
        if (requestId !== fetchSeqRef.current) return;
        setDashboardPayload(null);
        setDashboardFetchError(
          "Não foi possível carregar os dados do painel da federação. Verifique sua conexão e tente novamente.",
        );
      })
      .finally(() => {
        if (requestId === fetchSeqRef.current) {
          setIsLoadingDashboard(false);
        }
      });
  }, [isMembershipsHydrated, activeFederationId, retryNonce]);

  const retryDashboard = useCallback(() => {
    if (!activeFederationId) {
      void refreshMemberships();
      return;
    }
    setRetryNonce((prev) => prev + 1);
  }, [activeFederationId, refreshMemberships]);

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
  const liveClubs = useMemo(
    () => currentDashboard?.clubs ?? [],
    [currentDashboard],
  );

  const defaultDivisionId =
    activeClub?.divisionId ?? scenario?.divisions[0]?.id ?? null;

  const [divisionSelection, setDivisionSelection] = useState<{
    federationId: string;
    divisionId: string;
  } | null>(null);

  const setSelectedDivisionId = useCallback(
    (divisionId: string) => {
      if (!activeFederationId) return;
      setDivisionSelection({ federationId: activeFederationId, divisionId });
    },
    [activeFederationId],
  );

  const effectiveDivisionId = useMemo(() => {
    if (!scenario || !activeFederationId) return null;
    if (
      divisionSelection &&
      divisionSelection.federationId === activeFederationId &&
      scenario.divisions.some((div) => div.id === divisionSelection.divisionId)
    ) {
      return divisionSelection.divisionId;
    }
    return defaultDivisionId;
  }, [scenario, activeFederationId, divisionSelection, defaultDivisionId]);

  const occupancy = useMemo(
    () =>
      currentDashboard?.occupancy ?? computeFederationOccupancy(liveClubs),
    [currentDashboard, liveClubs],
  );

  const upcomingFixtures = useMemo(
    () =>
      activeClub && !scenario?.isLiveDraftPending
        ? buildUpcomingFixtures(activeClub, liveClubs, 4)
        : [],
    [activeClub, liveClubs, scenario?.isLiveDraftPending],
  );

  const [financeRevision, setFinanceRevision] = useState(0);

  useEffect(() => {
    const onFinanceUpdated = () => {
      setFinanceRevision((prev) => prev + 1);
    };
    window.addEventListener(CLUB_FINANCES_UPDATED_EVENT, onFinanceUpdated);
    return () => {
      window.removeEventListener(CLUB_FINANCES_UPDATED_EVENT, onFinanceUpdated);
    };
  }, []);

  const finance = useMemo(() => {
    void financeRevision;
    if (!activeClub || !activeFederationId) return null;
    const liveSnapshot = loadLiveClubFinanceSnapshot(
      activeFederationId,
      activeClub.id,
    );
    return computeClubFinanceBreakdown(
      liveSnapshot ? liveSnapshot.accountingBalance : activeClub.budget,
    );
  }, [activeClub, activeFederationId, financeRevision]);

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
      selectFederation(federationId, { navigateTo: "none" });
    },
    [selectFederation],
  );

  const dashboardError =
    dashboardFetchError ?? (memberships.length === 0 ? membershipsError : null);

  const isHydrated =
    isMembershipsHydrated && (!activeFederationId || !isLoadingDashboard);

  return {
    isHydrated,
    dashboardError,
    retryDashboard,
    memberships,
    activeMembership,
    scenario,
    liveClubs,
    auditLog,
    metadata,
    occupancy,
    upcomingFixtures,
    finance,
    winRate,
    selectedDivisionId: effectiveDivisionId,
    setSelectedDivisionId,
    divisionStandings,
    switchFederationInPlace,
    openJoinInviteModal,
  };
}
