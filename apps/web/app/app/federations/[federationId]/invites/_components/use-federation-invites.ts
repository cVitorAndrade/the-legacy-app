"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import {
  createFederationInviteClient,
  extractOnboardingApiError,
  listFederationInvitesClient,
  revokeFederationInviteClient,
  rotateFederationInviteClient,
  type ListFederationInvitesApiResponse,
} from "../../../../../../lib/federations.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import {
  canManageFederationInvites,
  type UserFederationRole,
} from "../../../_shared/user-memberships";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import {
  buildInviteSharePath,
  getEffectiveInviteStatus,
  validateCreateInviteInput,
  type CreateInviteInput,
  type CreateInviteViolation,
  type FederationInvite,
  type InviteAuditEntry,
} from "../../../_shared/federation-invites";

export type InviteFilterKey =
  | "all"
  | "active"
  | "club_locked"
  | "staff"
  | "inactive";

interface FederationInvitesFeedback {
  tone: "success" | "error" | "info";
  text: string;
}

interface CopiedState {
  inviteId: string;
  kind: "code" | "link";
}

export interface InvitesFederationHeader {
  federationId: string;
  federationName: string;
  slug: string;
  logo?: string;
  patchLabel: string;
  seasonLabel: string;
  timezone: string;
  policy: ListFederationInvitesApiResponse["federation"]["policy"];
}

interface FederationInvitesState {
  isHydrated: boolean;
  isLoading: boolean;
  isMutating: boolean;
  loadError: string | null;
  loadErrorCode: string | null;
  nowIso: string;
  actorRole: UserFederationRole | null;
  canManageInvites: boolean;
  federation: InvitesFederationHeader | null;
  clubs: OnboardingClub[];
  invites: FederationInvite[];
  auditLog: InviteAuditEntry[];
  filter: InviteFilterKey;
  searchQuery: string;
  isCreateModalOpen: boolean;
  pendingRevokeInviteId: string | null;
  feedback: FederationInvitesFeedback | null;
  copiedState: CopiedState | null;
}

type FederationInvitesAction =
  | { type: "LOAD_START" }
  | {
      type: "LOAD_SUCCESS";
      nowIso: string;
      actorRole: UserFederationRole;
      canManageInvites: boolean;
      federation: InvitesFederationHeader;
      clubs: OnboardingClub[];
      invites: FederationInvite[];
      auditLog: InviteAuditEntry[];
    }
  | { type: "LOAD_ERROR"; message: string; code: string | null }
  | { type: "SET_MUTATING"; isMutating: boolean }
  | { type: "SYNC_CLUBS"; clubs: OnboardingClub[] }
  | { type: "SET_FILTER"; filter: InviteFilterKey }
  | { type: "SET_SEARCH"; searchQuery: string }
  | { type: "SET_CREATE_MODAL"; open: boolean }
  | { type: "SET_PENDING_REVOKE"; inviteId: string | null }
  | { type: "SET_FEEDBACK"; feedback: FederationInvitesFeedback | null }
  | { type: "SET_COPIED"; copiedState: CopiedState | null };

function createInitialState(
  externalClubs?: readonly OnboardingClub[],
): FederationInvitesState {
  return {
    isHydrated: false,
    isLoading: true,
    isMutating: false,
    loadError: null,
    loadErrorCode: null,
    nowIso: "",
    actorRole: null,
    canManageInvites: false,
    federation: null,
    clubs: externalClubs ? [...externalClubs] : [],
    invites: [],
    auditLog: [],
    filter: "all",
    searchQuery: "",
    isCreateModalOpen: false,
    pendingRevokeInviteId: null,
    feedback: null,
    copiedState: null,
  };
}

function federationInvitesReducer(
  state: FederationInvitesState,
  action: FederationInvitesAction,
): FederationInvitesState {
  switch (action.type) {
    case "LOAD_START":
      return {
        ...state,
        isLoading: true,
        loadError: null,
        loadErrorCode: null,
      };
    case "LOAD_SUCCESS":
      return {
        ...state,
        isHydrated: true,
        isLoading: false,
        loadError: null,
        loadErrorCode: null,
        nowIso: action.nowIso,
        actorRole: action.actorRole,
        canManageInvites: action.canManageInvites,
        federation: action.federation,
        clubs: action.clubs,
        invites: action.invites,
        auditLog: action.auditLog,
      };
    case "LOAD_ERROR":
      return {
        ...state,
        isHydrated: true,
        isLoading: false,
        actorRole: null,
        canManageInvites: false,
        federation: null,
        clubs: [],
        invites: [],
        auditLog: [],
        pendingRevokeInviteId: null,
        feedback: null,
        loadError: action.message,
        loadErrorCode: action.code,
      };
    case "SET_MUTATING":
      return {
        ...state,
        isMutating: action.isMutating,
      };
    case "SYNC_CLUBS":
      return {
        ...state,
        clubs: action.clubs,
      };
    case "SET_FILTER":
      return {
        ...state,
        filter: action.filter,
      };
    case "SET_SEARCH":
      return {
        ...state,
        searchQuery: action.searchQuery,
      };
    case "SET_CREATE_MODAL":
      return {
        ...state,
        isCreateModalOpen: action.open,
      };
    case "SET_PENDING_REVOKE":
      return {
        ...state,
        pendingRevokeInviteId: action.inviteId,
      };
    case "SET_FEEDBACK":
      return {
        ...state,
        feedback: action.feedback,
      };
    case "SET_COPIED":
      return {
        ...state,
        copiedState: action.copiedState,
      };
    default:
      return state;
  }
}

export interface UseFederationInvitesOptions {
  federationId: string;
  externalClubs?: readonly OnboardingClub[];
  onInvitesMutated?: () => void;
}

export function useFederationInvites({
  federationId,
  externalClubs,
  onInvitesMutated,
}: UseFederationInvitesOptions) {
  const isAuthHydrated = useAuthStore((s) => s.isHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);

  const [state, dispatch] = useReducer(
    federationInvitesReducer,
    externalClubs,
    createInitialState,
  );

  const isMountedRef = useRef(true);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeqRef = useRef(0);
  const isMutatingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const fetchInvites = useCallback(async () => {
    if (!isAuthHydrated) return;
    if (!accessToken) {
      dispatch({
        type: "LOAD_ERROR",
        code: "UNAUTHENTICATED",
        message: "Faça login para gerenciar os convites desta federação.",
      });
      return;
    }

    const reqId = ++requestSeqRef.current;
    dispatch({ type: "LOAD_START" });

    try {
      const response = await listFederationInvitesClient(federationId);
      if (!isMountedRef.current || reqId !== requestSeqRef.current) return;

      const resolvedActorRole = response.actorRole;
      const resolvedCanManageInvites =
        typeof response.canManageInvites === "boolean"
          ? response.canManageInvites
          : canManageFederationInvites(resolvedActorRole);

      dispatch({
        type: "LOAD_SUCCESS",
        nowIso: response.nowIso,
        actorRole: resolvedActorRole,
        canManageInvites: resolvedCanManageInvites,
        federation: {
          federationId: response.federation.id,
          federationName: response.federation.name,
          slug: response.federation.slug,
          logo: response.federation.logo,
          patchLabel: response.federation.patchLabel,
          seasonLabel: response.federation.seasonLabel,
          timezone: response.federation.timezone ?? "America/Sao_Paulo",
          policy: response.federation.policy,
        },
        clubs: response.clubs,
        invites: response.invites,
        auditLog: response.auditLog,
      });
    } catch (error) {
      if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
      const parsed = extractOnboardingApiError(
        error,
        "Não foi possível carregar os convites desta federação.",
      );
      dispatch({
        type: "LOAD_ERROR",
        code: parsed.code,
        message: parsed.message,
      });
    }
  }, [federationId, isAuthHydrated, accessToken]);

  useEffect(() => {
    void fetchInvites();
  }, [fetchInvites]);

  useEffect(() => {
    if (!externalClubs || !state.isHydrated || externalClubs.length === 0) {
      return;
    }
    dispatch({ type: "SYNC_CLUBS", clubs: [...externalClubs] });
  }, [externalClubs, state.isHydrated]);

  const nowIso = state.nowIso;

  const invitesWithStatus = useMemo(() => {
    return state.invites.map((invite) => ({
      invite,
      effectiveStatus: getEffectiveInviteStatus({
        invite,
        clubs: state.clubs,
        nowIso,
      }),
    }));
  }, [state.invites, state.clubs, nowIso]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let clubLockedActiveCount = 0;
    let totalRedemptions = 0;
    let inactiveCount = 0;

    for (const item of invitesWithStatus) {
      totalRedemptions += item.invite.usedCount;
      if (item.effectiveStatus === "active") {
        activeCount += 1;
        if (item.invite.kind === "club_locked") {
          clubLockedActiveCount += 1;
        }
      } else {
        inactiveCount += 1;
      }
    }

    return {
      totalCount: invitesWithStatus.length,
      activeCount,
      clubLockedActiveCount,
      totalRedemptions,
      inactiveCount,
    };
  }, [invitesWithStatus]);

  const vacantClubs = useMemo(
    () =>
      state.clubs.filter(
        (club) => club.managerId === null && club.isOccupied !== true,
      ),
    [state.clubs],
  );

  const clubsWithActiveInviteIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of invitesWithStatus) {
      if (
        item.invite.kind === "club_locked" &&
        item.invite.targetClubId &&
        item.effectiveStatus === "active"
      ) {
        ids.add(item.invite.targetClubId);
      }
    }
    return ids;
  }, [invitesWithStatus]);

  const filteredInvites = useMemo(() => {
    const query = state.searchQuery.trim().toLowerCase();

    return invitesWithStatus.filter(({ invite, effectiveStatus }) => {
      if (state.filter === "active" && effectiveStatus !== "active") {
        return false;
      }
      if (state.filter === "club_locked" && invite.kind !== "club_locked") {
        return false;
      }
      if (state.filter === "staff" && invite.kind !== "staff") {
        return false;
      }
      if (state.filter === "inactive" && effectiveStatus === "active") {
        return false;
      }

      if (!query) return true;

      return (
        invite.code.toLowerCase().includes(query) ||
        invite.label.toLowerCase().includes(query) ||
        (invite.targetClubName?.toLowerCase().includes(query) ?? false) ||
        (invite.targetDivisionName?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [invitesWithStatus, state.filter, state.searchQuery]);

  const pendingRevokeInvite = useMemo(
    () =>
      state.invites.find((item) => item.id === state.pendingRevokeInviteId) ??
      null,
    [state.invites, state.pendingRevokeInviteId],
  );

  const handleCreateInvite = useCallback(
    async (
      input: CreateInviteInput,
    ): Promise<
      | { ok: true; invite: FederationInvite }
      | { ok: false; violations: CreateInviteViolation[] }
    > => {
      if (!state.federation) {
        return {
          ok: false,
          violations: [
            {
              field: "label",
              code: "CLUB_NOT_FOUND",
              message: "Federação não carregada.",
            },
          ],
        };
      }

      const clientValidation = validateCreateInviteInput({
        input,
        clubs: state.clubs,
        existingInvites: state.invites,
        nowIso: state.nowIso || new Date().toISOString(),
      });
      if (!clientValidation.isValid) {
        return { ok: false, violations: clientValidation.violations };
      }

      if (isMutatingRef.current) {
        return {
          ok: false,
          violations: [
            {
              field: "form",
              code: "BUSY",
              message: "Aguarde a conclusão da operação em andamento.",
            },
          ],
        };
      }
      isMutatingRef.current = true;
      dispatch({ type: "SET_MUTATING", isMutating: true });
      try {
        const { invite } = await createFederationInviteClient(
          federationId,
          input,
        );
        if (!isMountedRef.current) {
          return { ok: true, invite };
        }
        dispatch({ type: "SET_CREATE_MODAL", open: false });
        dispatch({
          type: "SET_FEEDBACK",
          feedback: {
            tone: "success",
            text: `Convite ${invite.code} criado e pronto para compartilhamento.`,
          },
        });
        await fetchInvites();
        onInvitesMutated?.();
        return { ok: true, invite };
      } catch (error) {
        const parsed = extractOnboardingApiError(
          error,
          "Não foi possível emitir o convite.",
        );
        const field: CreateInviteViolation["field"] =
          parsed.code === "CLUB_REQUIRED" ||
          parsed.code === "CLUB_NOT_FOUND" ||
          parsed.code === "CLUB_ALREADY_OCCUPIED" ||
          parsed.code === "CLUB_ALREADY_HAS_ACTIVE_INVITE"
            ? "targetClubId"
            : parsed.code === "INVALID_STAFF_ROLE"
              ? "targetRole"
              : parsed.code === "INVALID_MAX_USES"
                ? "maxUses"
                : parsed.code === "INVALID_EXPIRY_HOURS"
                  ? "expiresInHours"
                  : "form";

        return {
          ok: false,
          violations: [
            {
              field,
              code: parsed.code ?? "API_ERROR",
              message: parsed.message,
            },
          ],
        };
      } finally {
        isMutatingRef.current = false;
        if (isMountedRef.current) {
          dispatch({ type: "SET_MUTATING", isMutating: false });
        }
      }
    },
    [federationId, state.federation, state.clubs, state.invites, state.nowIso, fetchInvites, onInvitesMutated],
  );

  const handleConfirmRevokeInvite = useCallback(
    async (inviteId: string) => {
      if (isMutatingRef.current) return;
      const target = state.invites.find((item) => item.id === inviteId);
      isMutatingRef.current = true;
      dispatch({ type: "SET_MUTATING", isMutating: true });
      try {
        const result = await revokeFederationInviteClient(
          federationId,
          inviteId,
          target?.version,
        );
        if (!isMountedRef.current) return;
        dispatch({ type: "SET_PENDING_REVOKE", inviteId: null });
        dispatch({
          type: "SET_FEEDBACK",
          feedback: {
            tone: "info",
            text: `Convite ${result.code} revogado. Novos resgates por este código serão bloqueados.`,
          },
        });
        await fetchInvites();
        onInvitesMutated?.();
      } catch (error) {
        if (!isMountedRef.current) return;
        const parsed = extractOnboardingApiError(
          error,
          "Não foi possível revogar o convite.",
        );
        dispatch({ type: "SET_PENDING_REVOKE", inviteId: null });
        dispatch({
          type: "SET_FEEDBACK",
          feedback: { tone: "error", text: parsed.message },
        });
        await fetchInvites();
      } finally {
        isMutatingRef.current = false;
        if (isMountedRef.current) {
          dispatch({ type: "SET_MUTATING", isMutating: false });
        }
      }
    },
    [federationId, state.invites, fetchInvites, onInvitesMutated],
  );

  const handleRotateInvite = useCallback(
    async (inviteId: string) => {
      if (isMutatingRef.current) return;
      const target = state.invites.find((item) => item.id === inviteId);
      isMutatingRef.current = true;
      dispatch({ type: "SET_MUTATING", isMutating: true });
      try {
        const result = await rotateFederationInviteClient(
          federationId,
          inviteId,
          target?.version,
        );
        if (!isMountedRef.current) return;
        dispatch({
          type: "SET_FEEDBACK",
          feedback: {
            tone: "success",
            text: `Novo código ${result.invite.code} emitido e código anterior revogado automaticamente.`,
          },
        });
        await fetchInvites();
        onInvitesMutated?.();
      } catch (error) {
        if (!isMountedRef.current) return;
        const parsed = extractOnboardingApiError(
          error,
          "Não foi possível rotacionar o convite.",
        );
        dispatch({
          type: "SET_FEEDBACK",
          feedback: { tone: "error", text: parsed.message },
        });
        await fetchInvites();
      } finally {
        isMutatingRef.current = false;
        if (isMountedRef.current) {
          dispatch({ type: "SET_MUTATING", isMutating: false });
        }
      }
    },
    [federationId, state.invites, fetchInvites, onInvitesMutated],
  );

  const copyToClipboard = useCallback(
    async (invite: FederationInvite, kind: "code" | "link") => {
      const sharePath = buildInviteSharePath(invite.code);
      const valueToCopy =
        kind === "code"
          ? invite.code
          : typeof window !== "undefined"
            ? `${window.location.origin}${sharePath}`
            : sharePath;

      if (
        typeof navigator === "undefined" ||
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText !== "function"
      ) {
        dispatch({
          type: "SET_FEEDBACK",
          feedback: {
            tone: "error",
            text: "A área de transferência não está disponível neste navegador. Copie o código manualmente.",
          },
        });
        return;
      }

      try {
        await navigator.clipboard.writeText(valueToCopy);
        if (!isMountedRef.current) return;

        dispatch({
          type: "SET_COPIED",
          copiedState: { inviteId: invite.id, kind },
        });

        if (copyTimerRef.current) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            dispatch({ type: "SET_COPIED", copiedState: null });
          }
        }, 2000);
      } catch {
        if (!isMountedRef.current) return;
        dispatch({
          type: "SET_FEEDBACK",
          feedback: {
            tone: "error",
            text: "Não foi possível copiar automaticamente. Copie o código manualmente.",
          },
        });
      }
    },
    [],
  );

  return {
    isHydrated: state.isHydrated,
    isLoading: state.isLoading,
    isMutating: state.isMutating,
    loadError: state.loadError,
    loadErrorCode: state.loadErrorCode,
    actorRole: state.actorRole,
    canManageInvites: state.canManageInvites,
    federation: state.federation,
    clubs: state.clubs,
    vacantClubs,
    clubsWithActiveInviteIds,
    invites: state.invites,
    filteredInvites,
    auditLog: state.auditLog,
    filter: state.filter,
    searchQuery: state.searchQuery,
    isCreateModalOpen: state.isCreateModalOpen,
    pendingRevokeInvite,
    feedback: state.feedback,
    copiedState: state.copiedState,
    stats,
    nowIso,
    retryLoad: fetchInvites,
    setFilter: useCallback(
      (filter: InviteFilterKey) => dispatch({ type: "SET_FILTER", filter }),
      [],
    ),
    setSearchQuery: useCallback(
      (searchQuery: string) => dispatch({ type: "SET_SEARCH", searchQuery }),
      [],
    ),
    setCreateModalOpen: useCallback(
      (open: boolean) => dispatch({ type: "SET_CREATE_MODAL", open }),
      [],
    ),
    setPendingRevokeInviteId: useCallback(
      (inviteId: string | null) =>
        dispatch({ type: "SET_PENDING_REVOKE", inviteId }),
      [],
    ),
    dismissFeedback: useCallback(
      () => dispatch({ type: "SET_FEEDBACK", feedback: null }),
      [],
    ),
    createInvite: handleCreateInvite,
    confirmRevokeInvite: handleConfirmRevokeInvite,
    rotateInvite: handleRotateInvite,
    copyInviteCode: useCallback(
      (invite: FederationInvite) => {
        void copyToClipboard(invite, "code");
      },
      [copyToClipboard],
    ),
    copyInviteLink: useCallback(
      (invite: FederationInvite) => {
        void copyToClipboard(invite, "link");
      },
      [copyToClipboard],
    ),
  };
}
