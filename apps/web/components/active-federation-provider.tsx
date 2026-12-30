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
  ACTIVE_FEDERATION_STORAGE_KEY,
  USER_MEMBERSHIPS_UPDATED_EVENT,
  extractFederationIdFromPathname,
  resolveActiveMembership,
  resolveTargetHrefForSwitch,
  type FederationSwitchNavigationMode,
  type UserFederationMembership,
  type UserPendingJoinRequest,
} from "../app/app/federations/_shared/user-memberships";
import {
  loadActiveFederationId,
  saveActiveFederationId,
} from "../app/app/federations/_shared/user-memberships-store";
import { DRAFT_ROOM_UPDATED_EVENT } from "../lib/draft.api";
import {
  extractOnboardingApiError,
  getMyFederationsClient,
} from "../lib/federations.api";
import { useAuthStore } from "../store/auth.store";

export type { FederationSwitchNavigationMode };

interface ActiveFederationContextValue {
  isHydrated: boolean;
  memberships: UserFederationMembership[];
  pendingJoinRequests: UserPendingJoinRequest[];
  membershipsError: string | null;
  membershipsErrorCode: string | null;
  activeMembership: UserFederationMembership | null;
  selectFederation: (
    federationId: string,
    options?: { navigateTo?: FederationSwitchNavigationMode },
  ) => void;
  refreshMemberships: () => Promise<void>;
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
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);
  const accessToken = useAuthStore((state) => state.accessToken);

  const [isHydrated, setIsHydrated] = useState(false);
  const [memberships, setMemberships] = useState<UserFederationMembership[]>(
    [],
  );
  const [pendingJoinRequests, setPendingJoinRequests] = useState<
    UserPendingJoinRequest[]
  >([]);
  const [membershipsError, setMembershipsError] = useState<string | null>(null);
  const [membershipsErrorCode, setMembershipsErrorCode] = useState<
    string | null
  >(null);
  const [selectedFederationId, setSelectedFederationId] = useState<
    string | null
  >(null);
  const [isJoinInviteOpen, setIsJoinInviteOpen] = useState(false);
  const lastSyncedPathnameRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);

  const refreshMemberships = useCallback(async () => {
    if (!isAuthHydrated) return;

    if (!accessToken) {
      // Regra: A02-13 — limpa seleção persistida no sessionStorage ao sair da sessão
      saveActiveFederationId(null);
      lastSyncedPathnameRef.current = null;
      setMemberships([]);
      setPendingJoinRequests([]);
      setMembershipsError(null);
      setMembershipsErrorCode(null);
      setSelectedFederationId(null);
      setIsHydrated(true);
      return;
    }

    const requestId = ++requestSeqRef.current;

    try {
      const {
        memberships: nextMemberships,
        pendingJoinRequests: nextPendingJoinRequests,
      } = await getMyFederationsClient();
      if (requestId !== requestSeqRef.current) return;

      const validIds = new Set(
        nextMemberships.map((item) => item.federationId),
      );
      const storedActiveId = loadActiveFederationId();

      if (storedActiveId && !validIds.has(storedActiveId)) {
        saveActiveFederationId(null);
      }

      setMemberships(nextMemberships);
      setPendingJoinRequests(nextPendingJoinRequests);
      setMembershipsError(null);
      setMembershipsErrorCode(null);
      setSelectedFederationId((prev) => {
        if (storedActiveId && validIds.has(storedActiveId)) {
          return storedActiveId;
        }
        if (prev && validIds.has(prev)) {
          return prev;
        }
        return null;
      });
    } catch (error: unknown) {
      if (requestId !== requestSeqRef.current) return;
      // Regra: A02-08, estados-de-interface — mapeia erro por code sem descartar payload da API
      const extracted = extractOnboardingApiError(
        error,
        "Não foi possível carregar suas federações no servidor. Verifique sua conexão e tente novamente.",
      );
      setMembershipsError(extracted.message);
      setMembershipsErrorCode(extracted.code);
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsHydrated(true);
      }
    }
  }, [isAuthHydrated, accessToken]);

  useEffect(() => {
    if (!isAuthHydrated) return;

    void refreshMemberships();

    const handleRefresh = () => {
      void refreshMemberships();
    };

    // Regra: A02-13 — ignora escritas irrelevantes em localStorage de outras telas
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== ACTIVE_FEDERATION_STORAGE_KEY) {
        return;
      }
      void refreshMemberships();
    };

    window.addEventListener(USER_MEMBERSHIPS_UPDATED_EVENT, handleRefresh);
    window.addEventListener(DRAFT_ROOM_UPDATED_EVENT, handleRefresh);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener(USER_MEMBERSHIPS_UPDATED_EVENT, handleRefresh);
      window.removeEventListener(DRAFT_ROOM_UPDATED_EVENT, handleRefresh);
      window.removeEventListener("storage", handleStorage);
    };
  }, [isAuthHydrated, refreshMemberships]);

  // Regra: A02-13 — só memoriza lastSyncedPathnameRef após confirmar que o membership já foi carregado (evita race pós-deploy/resgate)
  useEffect(() => {
    if (!isHydrated) return;
    if (lastSyncedPathnameRef.current === pathname) return;

    const routeFederationId = extractFederationIdFromPathname(pathname);
    if (!routeFederationId) {
      lastSyncedPathnameRef.current = pathname;
      return;
    }

    const matchesMembership = memberships.some(
      (item) => item.federationId === routeFederationId,
    );
    if (!matchesMembership) {
      return;
    }

    lastSyncedPathnameRef.current = pathname;
    saveActiveFederationId(routeFederationId);
    setSelectedFederationId((prev) =>
      prev === routeFederationId ? prev : routeFederationId,
    );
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
      const targetMembership = memberships.find(
        (item) => item.federationId === federationId,
      );
      const targetHref = resolveTargetHrefForSwitch(
        federationId,
        pathname,
        mode,
        { targetRole: targetMembership?.role ?? null },
      );
      if (targetHref && targetHref !== pathname) {
        router.push(targetHref);
      }
    },
    [memberships, pathname, router],
  );

  const openJoinInviteModal = useCallback(() => {
    setIsJoinInviteOpen(true);
  }, []);

  const contextValue = useMemo<ActiveFederationContextValue>(
    () => ({
      isHydrated,
      memberships,
      pendingJoinRequests,
      membershipsError,
      membershipsErrorCode,
      activeMembership,
      selectFederation,
      refreshMemberships,
      openJoinInviteModal,
    }),
    [
      isHydrated,
      memberships,
      pendingJoinRequests,
      membershipsError,
      membershipsErrorCode,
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
