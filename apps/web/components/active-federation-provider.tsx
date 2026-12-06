"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { JoinByInviteDialog } from "../app/app/federations/_components/join-by-invite-dialog";
import {
  USER_MEMBERSHIPS_UPDATED_EVENT,
  extractFederationIdFromPathname,
  resolveActiveMembership,
  resolveTargetHrefForSwitch,
  type FederationSwitchNavigationMode,
  type UserFederationMembership,
} from "../app/app/federations/_shared/user-memberships";
import {
  loadActiveFederationId,
  loadAllUserMembershipsClient,
  saveActiveFederationId,
} from "../app/app/federations/_shared/user-memberships-store";
import { DRAFT_ROOM_UPDATED_EVENT } from "../app/app/federations/[federationId]/draft/_components/draft-room-store";

export type { FederationSwitchNavigationMode };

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
  const lastSyncedPathnameRef = useRef<string | null>(null);

  const refreshMemberships = useCallback(() => {
    const nextMemberships = loadAllUserMembershipsClient();
    const validIds = new Set(nextMemberships.map((item) => item.federationId));
    const storedActiveId = loadActiveFederationId();

    if (storedActiveId && !validIds.has(storedActiveId)) {
      saveActiveFederationId(null);
    }

    setMemberships(nextMemberships);
    setSelectedFederationId((prev) => {
      if (storedActiveId && validIds.has(storedActiveId)) {
        return storedActiveId;
      }
      if (prev && validIds.has(prev)) {
        return prev;
      }
      return null;
    });
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    refreshMemberships();

    const handleRefresh = () => {
      refreshMemberships();
    };

    window.addEventListener(USER_MEMBERSHIPS_UPDATED_EVENT, handleRefresh);
    window.addEventListener(DRAFT_ROOM_UPDATED_EVENT, handleRefresh);
    window.addEventListener("storage", handleRefresh);

    return () => {
      window.removeEventListener(USER_MEMBERSHIPS_UPDATED_EVENT, handleRefresh);
      window.removeEventListener(DRAFT_ROOM_UPDATED_EVENT, handleRefresh);
      window.removeEventListener("storage", handleRefresh);
    };
  }, [refreshMemberships]);

  // Quando o usuário navega para dentro de uma rota escopada de federação, sincroniza a seleção ativa apenas na mudança de pathname
  useEffect(() => {
    if (!isHydrated) return;
    if (lastSyncedPathnameRef.current === pathname) return;
    lastSyncedPathnameRef.current = pathname;

    const routeFederationId = extractFederationIdFromPathname(pathname);
    if (!routeFederationId) return;

    const matchesMembership = memberships.some(
      (item) => item.federationId === routeFederationId,
    );
    if (!matchesMembership) return;

    setSelectedFederationId((prev) => {
      if (prev === routeFederationId) return prev;
      saveActiveFederationId(routeFederationId);
      return routeFederationId;
    });
  }, [isHydrated, pathname, memberships]);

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

      const mode = options?.navigateTo ?? "dashboard";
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
