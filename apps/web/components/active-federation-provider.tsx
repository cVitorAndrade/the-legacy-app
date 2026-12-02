"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { JoinByInviteDialog } from "../app/app/federations/_components/join-by-invite-dialog";
import {
  USER_MEMBERSHIPS_UPDATED_EVENT,
  extractFederationIdFromPathname,
  resolveActiveMembership,
  type UserFederationMembership,
} from "../app/app/federations/_shared/user-memberships";
import {
  loadActiveFederationId,
  loadAllUserMembershipsClient,
  saveActiveFederationId,
} from "../app/app/federations/_shared/user-memberships-store";

export type FederationSwitchNavigationMode =
  | "hub"
  | "preserve_subroute"
  | "none";

interface ActiveFederationContextValue {
  isHydrated: boolean;
  memberships: UserFederationMembership[];
  activeMembership: UserFederationMembership | null;
  selectFederation: (
    federationId: string,
    options?: { navigateTo?: FederationSwitchNavigationMode },
  ) => void;
  refreshMemberships: () => void;
  openJoinInviteModal: () => void;
}

const ActiveFederationContext =
  createContext<ActiveFederationContextValue | null>(null);

function resolveTargetHrefForSwitch(
  federationId: string,
  currentPathname: string,
  mode: FederationSwitchNavigationMode,
): string | null {
  if (mode === "none") return null;
  if (mode === "hub") {
    return `/app/federations/${federationId}`;
  }

  if (/^\/app\/league\/[^/]+\/market(?:\/|$)/.test(currentPathname)) {
    return `/app/league/${federationId}/market`;
  }
  if (/^\/app\/federations\/[^/]+\/onboarding(?:\/|$)/.test(currentPathname)) {
    return `/app/federations/${federationId}/onboarding`;
  }
  if (/^\/app\/federations\/[^/]+\/invites(?:\/|$)/.test(currentPathname)) {
    return `/app/federations/${federationId}/invites`;
  }
  return `/app/federations/${federationId}`;
}

export function ActiveFederationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [isHydrated, setIsHydrated] = useState(false);
  const [memberships, setMemberships] = useState<UserFederationMembership[]>(
    [],
  );
  const [selectedFederationId, setSelectedFederationId] = useState<
    string | null
  >(null);
  const [isJoinInviteOpen, setIsJoinInviteOpen] = useState(false);

  const refreshMemberships = useCallback(() => {
    const nextMemberships = loadAllUserMembershipsClient();
    const storedActiveId = loadActiveFederationId();
    setMemberships(nextMemberships);
    setSelectedFederationId((prev) => storedActiveId ?? prev);
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    refreshMemberships();

    const handleRefresh = () => {
      refreshMemberships();
    };

    window.addEventListener(USER_MEMBERSHIPS_UPDATED_EVENT, handleRefresh);
    window.addEventListener("storage", handleRefresh);

    return () => {
      window.removeEventListener(USER_MEMBERSHIPS_UPDATED_EVENT, handleRefresh);
      window.removeEventListener("storage", handleRefresh);
    };
  }, [refreshMemberships]);

  // Quando o usuário navega para dentro de uma federação específica, sincroniza a seleção ativa
  useEffect(() => {
    if (!isHydrated) return;
    const routeFederationId = extractFederationIdFromPathname(pathname);
    if (!routeFederationId) return;

    const matchesMembership = memberships.some(
      (item) => item.federationId === routeFederationId,
    );
    if (matchesMembership && routeFederationId !== selectedFederationId) {
      setSelectedFederationId(routeFederationId);
      saveActiveFederationId(routeFederationId);
    }
  }, [isHydrated, pathname, memberships, selectedFederationId]);

  const activeMembership = useMemo(
    () =>
      resolveActiveMembership({
        memberships,
        selectedFederationId,
        pathname,
      }),
    [memberships, selectedFederationId, pathname],
  );

  const selectFederation = useCallback(
    (
      federationId: string,
      options?: { navigateTo?: FederationSwitchNavigationMode },
    ) => {
      setSelectedFederationId(federationId);
      saveActiveFederationId(federationId);

      const mode = options?.navigateTo ?? "hub";
      const targetHref = resolveTargetHrefForSwitch(
        federationId,
        pathname,
        mode,
      );
      if (targetHref && targetHref !== pathname) {
        router.push(targetHref);
      }
    },
    [pathname, router],
  );

  const openJoinInviteModal = useCallback(() => {
    setIsJoinInviteOpen(true);
  }, []);

  const contextValue = useMemo<ActiveFederationContextValue>(
    () => ({
      isHydrated,
      memberships,
      activeMembership,
      selectFederation,
      refreshMemberships,
      openJoinInviteModal,
    }),
    [
      isHydrated,
      memberships,
      activeMembership,
      selectFederation,
      refreshMemberships,
      openJoinInviteModal,
    ],
  );

  return (
    <ActiveFederationContext.Provider value={contextValue}>
      {children}
      <JoinByInviteDialog
        open={isJoinInviteOpen}
        onOpenChange={setIsJoinInviteOpen}
      />
    </ActiveFederationContext.Provider>
  );
}

export function useActiveFederation(): ActiveFederationContextValue {
  const context = useContext(ActiveFederationContext);
  if (!context) {
    throw new Error(
      "useActiveFederation deve ser usado dentro de ActiveFederationProvider.",
    );
  }
  return context;
}
