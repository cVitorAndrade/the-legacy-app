"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import {
  buildInviteSharePath,
  createFederationInvite,
  getEffectiveInviteStatus,
  revokeFederationInvite,
  rotateFederationInvite,
  type CreateInviteInput,
  type CreateInviteViolation,
  type FederationInvite,
  type InviteAuditEntry,
} from "../../../_shared/federation-invites";
import {
  buildSeededInvitesForScenario,
  loadLiveClubsForFederation,
  loadPersistedFederationInvites,
  resolveFederationScenarioClient,
  savePersistedFederationInvites,
} from "../../../_shared/federation-invites-store";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";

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

interface FederationInvitesState {
  isHydrated: boolean;
  nowIso: string;
  scenario: FederationOnboardingScenario | null;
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
  | {
      type: "HYDRATE";
      nowIso: string;
      scenario: FederationOnboardingScenario | null;
      clubs: OnboardingClub[];
      invites: FederationInvite[];
      auditLog: InviteAuditEntry[];
    }
  | { type: "SYNC_CLUBS"; clubs: OnboardingClub[] }
  | { type: "SET_FILTER"; filter: InviteFilterKey }
  | { type: "SET_SEARCH"; searchQuery: string }
  | { type: "SET_CREATE_MODAL"; open: boolean }
  | { type: "SET_PENDING_REVOKE"; inviteId: string | null }
  | {
      type: "ADD_INVITE";
      nowIso: string;
      invite: FederationInvite;
      auditEntry: InviteAuditEntry;
    }
  | {
      type: "REPLACE_INVITES";
      nowIso: string;
      invites: FederationInvite[];
      auditEntry: InviteAuditEntry;
      feedback: FederationInvitesFeedback;
    }
  | { type: "SET_FEEDBACK"; feedback: FederationInvitesFeedback | null }
  | { type: "SET_COPIED"; copiedState: CopiedState | null };

function createInitialState(
  initialScenario: FederationOnboardingScenario | null,
  externalClubs?: readonly OnboardingClub[],
): FederationInvitesState {
  if (!initialScenario) {
    return {
      isHydrated: false,
      nowIso: "",
      scenario: null,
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

  const seeded = buildSeededInvitesForScenario(initialScenario);

  return {
    isHydrated: false,
    nowIso: "",
    scenario: initialScenario,
    clubs: externalClubs ? [...externalClubs] : initialScenario.clubs,
    invites: seeded.invites,
    auditLog: seeded.auditLog,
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
    case "HYDRATE":
      return {
        ...state,
        isHydrated: true,
        nowIso: action.nowIso,
        scenario: action.scenario,
        clubs: action.clubs,
        invites: action.invites,
        auditLog: action.auditLog,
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
    case "ADD_INVITE":
      return {
        ...state,
        nowIso: action.nowIso,
        invites: [action.invite, ...state.invites],
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 50),
        isCreateModalOpen: false,
        feedback: {
          tone: "success",
          text: `Convite ${action.invite.code} criado e pronto para compartilhamento.`,
        },
      };
    case "REPLACE_INVITES":
      return {
        ...state,
        nowIso: action.nowIso,
        invites: action.invites,
        auditLog: [action.auditEntry, ...state.auditLog].slice(0, 50),
        pendingRevokeInviteId: null,
        feedback: action.feedback,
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
  initialScenario: FederationOnboardingScenario | null;
  externalClubs?: readonly OnboardingClub[];
}

export function useFederationInvites({
  federationId,
  initialScenario,
  externalClubs,
}: UseFederationInvitesOptions) {
  const [state, dispatch] = useReducer(
    federationInvitesReducer,
    { initialScenario, externalClubs },
    ({ initialScenario: init, externalClubs: clubs }) =>
      createInitialState(init, clubs),
  );

  const isMountedRef = useRef(true);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const { scenario, primaryInviteCodeOverride } =
      resolveFederationScenarioClient(federationId, initialScenario);
    const hydratedNowIso = new Date().toISOString();

    if (!scenario) {
      dispatch({
        type: "HYDRATE",
        nowIso: hydratedNowIso,
        scenario: null,
        clubs: [],
        invites: [],
        auditLog: [],
      });
      return;
    }

    const liveClubs = externalClubs
      ? [...externalClubs]
      : loadLiveClubsForFederation(scenario.federationId, scenario.clubs);

    const persisted = loadPersistedFederationInvites(scenario.federationId);
    const payload =
      persisted ??
      buildSeededInvitesForScenario(scenario, primaryInviteCodeOverride);

    dispatch({
      type: "HYDRATE",
      nowIso: hydratedNowIso,
      scenario,
      clubs: liveClubs,
      invites: payload.invites,
      auditLog: payload.auditLog,
    });
  }, [federationId, initialScenario]); // eslint-disable-line react-hooks/exhaustive-deps -- externalClubs sincronizado em efeito dedicado abaixo

  useEffect(() => {
    if (!externalClubs || !state.isHydrated) return;
    dispatch({ type: "SYNC_CLUBS", clubs: [...externalClubs] });
  }, [externalClubs, state.isHydrated]);

  useEffect(() => {
    if (
      !state.isHydrated ||
      !state.scenario ||
      state.scenario.federationId !== federationId
    ) {
      return;
    }
    savePersistedFederationInvites(state.scenario.federationId, {
      invites: state.invites,
      auditLog: state.auditLog,
    });
  }, [
    federationId,
    state.isHydrated,
    state.scenario,
    state.invites,
    state.auditLog,
  ]);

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
    () => state.clubs.filter((club) => club.managerId === null),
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
    (
      input: CreateInviteInput,
    ):
      | { ok: true; invite: FederationInvite }
      | { ok: false; violations: CreateInviteViolation[] } => {
      if (!state.scenario) {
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

      const actionNowIso = new Date().toISOString();
      const result = createFederationInvite({
        federationId: state.scenario.federationId,
        federationSlug: state.scenario.slug,
        input,
        clubs: state.clubs,
        existingInvites: state.invites,
        actorName: state.scenario.organizerName,
        nowIso: actionNowIso,
      });

      if (!result.ok) {
        return { ok: false, violations: result.violations };
      }

      dispatch({
        type: "ADD_INVITE",
        nowIso: actionNowIso,
        invite: result.invite,
        auditEntry: result.auditEntry,
      });

      return { ok: true, invite: result.invite };
    },
    [state.scenario, state.clubs, state.invites],
  );

  const handleConfirmRevokeInvite = useCallback(
    (inviteId: string) => {
      if (!state.scenario) return;

      const actionNowIso = new Date().toISOString();
      const result = revokeFederationInvite({
        invites: state.invites,
        inviteId,
        actorName: state.scenario.organizerName,
        nowIso: actionNowIso,
      });

      if (!result.ok) {
        dispatch({
          type: "SET_FEEDBACK",
          feedback: { tone: "error", text: result.message },
        });
        dispatch({ type: "SET_PENDING_REVOKE", inviteId: null });
        return;
      }

      dispatch({
        type: "REPLACE_INVITES",
        nowIso: actionNowIso,
        invites: result.updatedInvites,
        auditEntry: result.auditEntry,
        feedback: {
          tone: "info",
          text: `Convite ${result.revokedInvite.code} revogado. Novos resgates por este código serão bloqueados.`,
        },
      });
    },
    [state.scenario, state.invites],
  );

  const handleRotateInvite = useCallback(
    (inviteId: string) => {
      if (!state.scenario) return;

      const actionNowIso = new Date().toISOString();
      const result = rotateFederationInvite({
        invites: state.invites,
        clubs: state.clubs,
        inviteId,
        federationSlug: state.scenario.slug,
        actorName: state.scenario.organizerName,
        nowIso: actionNowIso,
      });

      if (!result.ok) {
        dispatch({
          type: "SET_FEEDBACK",
          feedback: { tone: "error", text: result.message },
        });
        return;
      }

      dispatch({
        type: "REPLACE_INVITES",
        nowIso: actionNowIso,
        invites: result.updatedInvites,
        auditEntry: result.auditEntry,
        feedback: {
          tone: "success",
          text: `Novo código ${result.replacementInvite.code} emitido e código anterior revogado automaticamente.`,
        },
      });
    },
    [state.scenario, state.invites, state.clubs],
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
    scenario: state.scenario,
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
