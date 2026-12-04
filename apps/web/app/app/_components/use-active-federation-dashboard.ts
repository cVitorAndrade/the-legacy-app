"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useActiveFederation } from "../../../components/active-federation-provider";
import type {
  ClubBindingAuditEntry,
  OnboardingClub,
} from "../federations/_shared/club-assignment";
import {
  loadStoredOnboardingPatch,
  resolveFederationScenarioClient,
} from "../federations/_shared/federation-invites-store";
import type { UserFederationMembership } from "../federations/_shared/user-memberships";
import {
  getCatalogOnboardingScenarioById,
  type FederationOnboardingScenario,
} from "../federations/[federationId]/onboarding/_components/onboarding-mock-data";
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
  getFederationCatalogMetadata,
  type ClubFinanceBreakdown,
  type FederationCatalogMetadata,
  type FederationOccupancySummary,
  type UpcomingFixtureItem,
} from "./active-federation-dashboard-utils";

export interface ActiveFederationDashboardState {
  isHydrated: boolean;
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

export function useActiveFederationDashboard(): ActiveFederationDashboardState {
  const {
    isHydrated,
    memberships,
    activeMembership,
    selectFederation,
    openJoinInviteModal,
  } = useActiveFederation();

  const resolvedData = useMemo(() => {
    if (!isHydrated || !activeMembership) {
      return {
        scenario: null as FederationOnboardingScenario | null,
        liveClubs: [] as OnboardingClub[],
        auditLog: [] as ClubBindingAuditEntry[],
      };
    }

    const catalogScenario = getCatalogOnboardingScenarioById(
      activeMembership.federationId,
    );
    const { scenario } = resolveFederationScenarioClient(
      activeMembership.federationId,
      catalogScenario,
    );

    if (!scenario) {
      return {
        scenario: null as FederationOnboardingScenario | null,
        liveClubs: [] as OnboardingClub[],
        auditLog: [] as ClubBindingAuditEntry[],
      };
    }

    const patch = loadStoredOnboardingPatch(scenario.federationId);
    const liveClubs =
      patch && patch.clubs.length > 0 ? patch.clubs : scenario.clubs;
    const auditLog = patch?.auditLog ?? scenario.auditLog;

    return {
      scenario,
      liveClubs,
      auditLog,
    };
  }, [isHydrated, activeMembership]);

  const { scenario, liveClubs, auditLog } = resolvedData;
  const activeClub = activeMembership?.club ?? null;
  const activeFederationId = activeMembership?.federationId ?? null;

  const defaultDivisionId =
    activeClub?.divisionId ?? scenario?.divisions[0]?.id ?? null;

  // Vincula a divisão escolhida ao federationId ativo para evitar flash de divisão antiga ao alternar federações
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

  const metadata = useMemo(
    () =>
      activeMembership
        ? getFederationCatalogMetadata(activeMembership.federationId)
        : getFederationCatalogMetadata(""),
    [activeMembership],
  );

  const occupancy = useMemo(
    () => computeFederationOccupancy(liveClubs),
    [liveClubs],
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

  return {
    isHydrated,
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
