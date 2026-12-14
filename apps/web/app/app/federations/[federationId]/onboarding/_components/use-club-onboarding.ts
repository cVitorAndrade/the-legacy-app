"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  assignClubToMemberClient,
  cancelMyClubChangeRequestClient,
  cancelMyClubPreferenceClient,
  cancelMyJoinRequestClient,
  claimClubClient,
  enterWithoutClubClient,
  extractOnboardingApiError,
  getFederationOnboardingClient,
  joinFederationClient,
  joinWaitlistClient,
  leaveWaitlistClient,
  lockClubDrawClient,
  mapOnboardingApiToScenario,
  reviewClubChangeRequestClient,
  reviewClubPreferenceClient,
  reviewJoinRequestClient,
  submitClubChangeRequestClient,
  submitClubPreferenceClient,
  submitJoinRequestClient,
  toggleClubDrawCheckinClient,
  unassignMemberClubClient,
  updateClubDrawSeedClient,
  type FederationOnboardingApiResponse,
  type OnboardingClubChangeRequestItem,
  type OnboardingJoinRequestItem,
} from "../../../../../../lib/federations.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import {
  DEFAULT_CLUB_DRAW_SEED,
  simulateClubDraw,
  validatePreferenceRequest,
  type ClubAssignmentPolicy,
  type ClubBindingAuditEntry,
  type ClubDrawParticipant,
  type ClubDrawSimulationResult,
  type ClubPreferenceRequest,
  type OnboardingClub,
  type PreferenceViolation,
  type WaitlistEntry,
} from "../../../_shared/club-assignment";
import { saveActiveFederationId } from "../../../_shared/user-memberships-store";
import type { FederationOnboardingScenario } from "./onboarding-mock-data";

export type OnboardingPerspective = "member" | "admin";

export type BindingOrigin =
  | "self_pick"
  | "admin_assign"
  | "club_draw"
  | "club_invite"
  | null;

export type GrantedStaffRole = "admin" | "commissioner" | null;

export interface OnboardingFeedbackMessage {
  tone: "success" | "error" | "info";
  text: string;
}

const DEFAULT_POLICY: ClubAssignmentPolicy = {
  mode: "self_pick",
  allowPreferenceList: true,
  hidePreDrawnRoster: true,
  respectDivisionsOnDraw: true,
  allowWaitlistWhenFull: true,
  allowSpectatorOrAdminWithoutClub: true,
};

export function useClubOnboarding(federationId: string) {
  const isAuthHydrated = useAuthStore((s) => s.isHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const authUser = useAuthStore((s) => s.user);
  const { refreshMemberships } = useActiveFederation();

  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [loadError, setLoadError] = useState<{
    code: string | null;
    message: string;
  } | null>(null);
  const [response, setResponse] =
    useState<FederationOnboardingApiResponse | null>(null);
  const [perspective, setPerspective] =
    useState<OnboardingPerspective>("member");
  const [pendingClaimClubId, setPendingClaimClubId] = useState<string | null>(
    null,
  );
  const [enteredWithoutClubSession, setEnteredWithoutClubSession] =
    useState(false);
  const [feedbackMessage, setFeedbackMessage] =
    useState<OnboardingFeedbackMessage | null>(null);

  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const isMutatingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setResponse(null);
    setPendingClaimClubId(null);
    setEnteredWithoutClubSession(false);
    setFeedbackMessage(null);
    setPerspective("member");
  }, [federationId]);

  const fetchOnboarding = useCallback(async () => {
    if (!isAuthHydrated) return;
    if (!accessToken) {
      setIsLoading(false);
      setResponse(null);
      setLoadError({
        code: "UNAUTHENTICATED",
        message: "Faça login para acessar o lobby desta federação.",
      });
      return;
    }

    const reqId = ++requestSeqRef.current;
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await getFederationOnboardingClient(federationId);
      if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
      setResponse(data);
    } catch (error) {
      if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
      const parsed = extractOnboardingApiError(
        error,
        "Não foi possível carregar o lobby de vínculo desta federação.",
      );
      setResponse(null);
      setLoadError({ code: parsed.code, message: parsed.message });
    } finally {
      if (isMountedRef.current && reqId === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [federationId, isAuthHydrated, accessToken]);

  useEffect(() => {
    void fetchOnboarding();
  }, [fetchOnboarding]);

  const syncAfterMutation = useCallback(async () => {
    saveActiveFederationId(federationId);
    await fetchOnboarding();
    await refreshMemberships();
  }, [federationId, fetchOnboarding, refreshMemberships]);

  const scenario = useMemo<FederationOnboardingScenario | null>(() => {
    if (!response) return null;
    return mapOnboardingApiToScenario(response, {
      id: authUser?.id ?? "me",
      name: authUser?.name ?? "Técnico",
      username: authUser?.username ?? "tecnico",
    });
  }, [response, authUser]);

  const policy: ClubAssignmentPolicy =
    response?.federation.policy ?? DEFAULT_POLICY;
  const clubs: OnboardingClub[] = useMemo(
    () => response?.clubs ?? [],
    [response],
  );
  const preferenceRequests: ClubPreferenceRequest[] = useMemo(
    () => response?.preferenceRequests ?? [],
    [response],
  );
  const clubChangeRequests: OnboardingClubChangeRequestItem[] = useMemo(
    () => response?.clubChangeRequests ?? [],
    [response],
  );
  const joinRequests: OnboardingJoinRequestItem[] = useMemo(
    () => response?.joinRequests ?? [],
    [response],
  );
  const waitlist: WaitlistEntry[] = useMemo(
    () => response?.waitlist ?? [],
    [response],
  );
  const auditLog: ClubBindingAuditEntry[] = useMemo(
    () => response?.auditLog ?? [],
    [response],
  );

  const membership = response?.membership ?? null;
  const canManageAdmin =
    membership?.role === "owner" || membership?.role === "admin";
  const canAccessInvites =
    canManageAdmin || membership?.role === "commissioner";

  // Garante que não-admins jamais fiquem em perspectiva "admin"
  const effectivePerspective: OnboardingPerspective = canManageAdmin
    ? perspective
    : "member";

  const currentMemberId = membership?.memberId ?? null;
  const currentMemberClubId = membership?.clubId ?? null;
  const bindingOrigin: BindingOrigin =
    (membership?.bindingOrigin as BindingOrigin) ?? null;

  const grantedStaffRole: GrantedStaffRole =
    membership &&
    membership.clubId === null &&
    (membership.role === "admin" || membership.role === "commissioner")
      ? membership.role
      : null;

  const enteredWithoutClub =
    enteredWithoutClubSession ||
    (membership !== null &&
      membership.clubId === null &&
      membership.status === "staff");

  const currentMemberClub = useMemo(
    () => clubs.find((club) => club.id === currentMemberClubId) ?? null,
    [clubs, currentMemberClubId],
  );

  const pendingClaimClub = useMemo(
    () => clubs.find((club) => club.id === pendingClaimClubId) ?? null,
    [clubs, pendingClaimClubId],
  );

  const currentUserPendingRequest = useMemo(
    () =>
      preferenceRequests.find(
        (req) => req.memberId === currentMemberId && req.status === "pending",
      ) ?? null,
    [preferenceRequests, currentMemberId],
  );

  const currentUserPendingChangeRequest = useMemo(
    () =>
      clubChangeRequests.find(
        (req) => req.memberId === currentMemberId && req.status === "pending",
      ) ?? null,
    [clubChangeRequests, currentMemberId],
  );

  const currentUserWaitlistEntry = useMemo(
    () => waitlist.find((entry) => entry.memberId === currentMemberId) ?? null,
    [waitlist, currentMemberId],
  );

  const drawSeed = response?.drawSession?.seed ?? DEFAULT_CLUB_DRAW_SEED;
  const drawParticipants: ClubDrawParticipant[] = useMemo(
    () => response?.drawSession?.participants ?? [],
    [response],
  );
  const isDrawLocked = response?.drawSession?.status === "locked";

  const drawSimulation = useMemo<ClubDrawSimulationResult | null>(() => {
    if (!response?.drawSession) return null;
    if (isDrawLocked) {
      return {
        seed: response.drawSession.seed,
        fingerprint: response.drawSession.fingerprint ?? "",
        respectDivisions: response.drawSession.respectDivisions,
        pairs: response.drawSession.pairs,
        unassignedClubIds: [],
        unassignedMemberIds: [],
        isCompleteForParticipants: true,
        isDryRun: true,
      };
    }

    return simulateClubDraw({
      clubs,
      participants: drawParticipants,
      seed: drawSeed,
      respectDivisions: response.drawSession.respectDivisions,
    });
  }, [response, isDrawLocked, clubs, drawParticipants, drawSeed]);

  const stats = useMemo(() => {
    const totalClubs = clubs.length;
    const occupiedClubs = clubs.filter((club) => club.managerId !== null).length;
    const vacantClubs = Math.max(0, totalClubs - occupiedClubs);
    const pendingRequestsCount = preferenceRequests.filter(
      (req) => req.status === "pending",
    ).length;
    const pendingJoinRequestsCount = joinRequests.filter(
      (req) => req.status === "pending",
    ).length;
    const pendingChangeRequestsCount = clubChangeRequests.filter(
      (req) => req.status === "pending",
    ).length;
    const checkedInCount = drawParticipants.filter((p) => p.checkedIn).length;
    const occupancyPercent =
      totalClubs > 0 ? Math.round((occupiedClubs / totalClubs) * 100) : 0;

    return {
      totalClubs,
      occupiedClubs,
      vacantClubs,
      eligibleClubsCount: vacantClubs,
      pendingRequestsCount,
      pendingJoinRequestsCount,
      pendingChangeRequestsCount,
      checkedInCount,
      checkedInDrawCount: checkedInCount,
      waitlistCount: waitlist.length,
      occupancyPercent,
      isFull: totalClubs > 0 && vacantClubs === 0,
    };
  }, [clubs, preferenceRequests, joinRequests, clubChangeRequests, drawParticipants, waitlist]);

  const runMutation = useCallback(
    async <T,>(
      action: () => Promise<T>,
      successFeedback?: OnboardingFeedbackMessage | null,
      errorFallback = "Não foi possível concluir a operação.",
    ): Promise<{ ok: true; data: T } | { ok: false; message: string; code: string | null }> => {
      if (isMutatingRef.current) {
        return {
          ok: false,
          code: "BUSY",
          message: "Aguarde a conclusão da operação em andamento.",
        };
      }
      isMutatingRef.current = true;
      setIsMutating(true);
      setFeedbackMessage(null);
      try {
        const data = await action();
        await syncAfterMutation();
        if (isMountedRef.current && successFeedback) {
          setFeedbackMessage(successFeedback);
        }
        return { ok: true, data };
      } catch (error) {
        const parsed = extractOnboardingApiError(error, errorFallback);
        if (isMountedRef.current) {
          setFeedbackMessage({ tone: "error", text: parsed.message });
        }
        await fetchOnboarding();
        return { ok: false, message: parsed.message, code: parsed.code };
      } finally {
        isMutatingRef.current = false;
        if (isMountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [syncAfterMutation, fetchOnboarding],
  );

  // =========================================================================
  // Filiação & Pedidos de Entrada
  // =========================================================================

  const handleJoinFederation = useCallback(async () => {
    await runMutation(
      () => joinFederationClient(federationId),
      {
        tone: "success",
        text: "Filiação confirmada! Agora conclua a etapa de vínculo ao clube.",
      },
      "Não foi possível ingressar na federação.",
    );
  }, [federationId, runMutation]);

  const handleSubmitJoinRequest = useCallback(
    async (message?: string) => {
      return runMutation(
        () => submitJoinRequestClient(federationId, message),
        {
          tone: "success",
          text: "Pedido de entrada enviado à comissão organizadora.",
        },
        "Não foi possível enviar seu pedido de entrada.",
      );
    },
    [federationId, runMutation],
  );

  const handleCancelJoinRequest = useCallback(async () => {
    await runMutation(
      () => cancelMyJoinRequestClient(federationId),
      {
        tone: "info",
        text: "Seu pedido de entrada foi cancelado.",
      },
      "Não foi possível cancelar o pedido de entrada.",
    );
  }, [federationId, runMutation]);

  const handleReviewJoinRequest = useCallback(
    async (requestId: string, decision: "approve" | "reject") => {
      await runMutation(
        () => reviewJoinRequestClient(federationId, requestId, decision),
        {
          tone: decision === "approve" ? "success" : "info",
          text:
            decision === "approve"
              ? "Pedido de entrada aprovado! O técnico agora pode escolher/solicitar clube."
              : "Pedido de entrada recusado.",
        },
        "Não foi possível revisar o pedido de entrada.",
      );
    },
    [federationId, runMutation],
  );

  // =========================================================================
  // Escolha Livre (`self_pick`)
  // =========================================================================

  const handleConfirmClaimClub = useCallback(async () => {
    if (!pendingClaimClub) return;
    const clubName = pendingClaimClub.name;
    const clubId = pendingClaimClub.id;
    const expectedVersion = pendingClaimClub.version;

    try {
      await runMutation(
        () => claimClubClient(federationId, clubId, expectedVersion),
        {
          tone: "success",
          text: `Você assumiu oficialmente o comando de ${clubName}!`,
        },
        "Não foi possível assumir este clube.",
      );
    } finally {
      if (isMountedRef.current) {
        setPendingClaimClubId(null);
      }
    }
  }, [federationId, pendingClaimClub, runMutation]);

  // =========================================================================
  // Preferências & Atribuição pelo Admin (`admin_assign`)
  // =========================================================================

  const handleSubmitPreferenceRequest = useCallback(
    async (params: {
      preferredClubIds: string[];
      anyAvailableClub: boolean;
      note: string;
    }): Promise<
      { ok: true } | { ok: false; violations: PreferenceViolation[] }
    > => {
      const validation = validatePreferenceRequest({
        policy,
        clubs,
        preferredClubIds: params.preferredClubIds,
        anyAvailableClub: params.anyAvailableClub,
        note: params.note,
        currentMemberClubId,
      });

      if (!validation.isValid) {
        return { ok: false, violations: validation.violations };
      }

      const result = await runMutation(
        () => submitClubPreferenceClient(federationId, params),
        {
          tone: "success",
          text: "Pedido de preferências enviado à comissão organizadora.",
        },
        "Não foi possível enviar suas preferências de clube.",
      );

      if (!result.ok) {
        return {
          ok: false,
          violations: [
            {
              code: "PREFERENCE_CLUB_INELIGIBLE",
              message: result.message,
            },
          ],
        };
      }

      return { ok: true };
    },
    [federationId, policy, clubs, currentMemberClubId, runMutation],
  );

  const handleCancelCurrentUserRequest = useCallback(async () => {
    await runMutation(
      () => cancelMyClubPreferenceClient(federationId),
      {
        tone: "info",
        text: "Pedido de vínculo cancelado. Você pode escolher novas preferências.",
      },
      "Não foi possível cancelar seu pedido de preferências.",
    );
  }, [federationId, runMutation]);

  const handleAssignClubAsAdmin = useCallback(
    async (params: {
      clubId: string;
      targetMember: { id: string; name: string; username: string };
      requestId?: string;
    }) => {
      await runMutation<unknown>(
        () =>
          params.requestId
            ? reviewClubPreferenceClient(federationId, params.requestId, {
                decision: "approve",
                clubId: params.clubId,
              })
            : assignClubToMemberClient(
                federationId,
                params.targetMember.id,
                params.clubId,
              ),
        {
          tone: "success",
          text: `Clube vinculado com sucesso a ${params.targetMember.name}.`,
        },
        "Não foi possível vincular este clube ao técnico.",
      );
    },
    [federationId, runMutation],
  );

  const handleRejectRequestAsAdmin = useCallback(
    async (requestId: string) => {
      await runMutation(
        () =>
          reviewClubPreferenceClient(federationId, requestId, {
            decision: "reject",
          }),
        {
          tone: "info",
          text: "Solicitação de preferências recusada.",
        },
        "Não foi possível recusar a solicitação.",
      );
    },
    [federationId, runMutation],
  );

  // =========================================================================
  // Sorteio de Clubes (`club_draw`)
  // =========================================================================

  const handleToggleDrawCheckin = useCallback(async () => {
    await runMutation(
      () => toggleClubDrawCheckinClient(federationId),
      null,
      "Não foi possível atualizar sua presença no lobby do sorteio.",
    );
  }, [federationId, runMutation]);

  const handleApplyDrawSeed = useCallback(
    async (seed: string) => {
      const trimmed = seed.trim();
      if (!trimmed) return;
      await runMutation(
        () => updateClubDrawSeedClient(federationId, { seed: trimmed }),
        { tone: "info", text: `Seed atualizada para ${trimmed}.` },
        "Não foi possível atualizar a seed do sorteio.",
      );
    },
    [federationId, runMutation],
  );

  const handleRerollDrawSeed = useCallback(async () => {
    await runMutation(
      () => updateClubDrawSeedClient(federationId, { reroll: true }),
      null,
      "Não foi possível gerar nova seed para o sorteio.",
    );
  }, [federationId, runMutation]);

  const handleLockClubDraw = useCallback(async () => {
    await runMutation(
      () => lockClubDrawClient(federationId, drawSimulation?.fingerprint),
      {
        tone: "success",
        text: "Sorteio oficial executado e travado com sucesso!",
      },
      "Não foi possível executar o sorteio oficial de clubes.",
    );
  }, [federationId, drawSimulation?.fingerprint, runMutation]);

  // =========================================================================
  // Fila de Espera & Navegação Sem Clube
  // =========================================================================

  const handleJoinWaitlist = useCallback(async () => {
    await runMutation(
      () => joinWaitlistClient(federationId),
      {
        tone: "success",
        text: "Você entrou na fila de espera FIFO da federação.",
      },
      "Não foi possível entrar na fila de espera.",
    );
  }, [federationId, runMutation]);

  const handleLeaveWaitlist = useCallback(async () => {
    await runMutation(
      () => leaveWaitlistClient(federationId),
      { tone: "info", text: "Você saiu da fila de espera." },
      "Não foi possível sair da fila de espera.",
    );
  }, [federationId, runMutation]);

  const handleEnterWithoutClub = useCallback(async () => {
    const res = await runMutation(
      () => enterWithoutClubClient(federationId),
      {
        tone: "info",
        text: "Acesso sem clube confirmado. Você pode navegar pela federação normalmente.",
      },
      "Não foi possível ativar acesso sem clube.",
    );
    if (res.ok && isMountedRef.current) {
      setEnteredWithoutClubSession(true);
    }
  }, [federationId, runMutation]);

  const handleExitWithoutClub = useCallback(() => {
    setEnteredWithoutClubSession(false);
  }, []);

  // =========================================================================
  // Solicitação de Troca ou Liberação de Clube (`FED-MEM-10`)
  // =========================================================================

  const handleSubmitClubChangeRequest = useCallback(
    async (payload: { requestedClubId?: string | null; reason?: string }) => {
      return runMutation(
        () => submitClubChangeRequestClient(federationId, payload),
        {
          tone: "success",
          text: payload.requestedClubId
            ? "Solicitação de troca de clube enviada à comissão."
            : "Solicitação de liberação de clube enviada à comissão.",
        },
        "Não foi possível enviar a solicitação de troca/liberação.",
      );
    },
    [federationId, runMutation],
  );

  const handleCancelClubChangeRequest = useCallback(async () => {
    await runMutation(
      () => cancelMyClubChangeRequestClient(federationId),
      {
        tone: "info",
        text: "Solicitação de troca/liberação cancelada.",
      },
      "Não foi possível cancelar a solicitação.",
    );
  }, [federationId, runMutation]);

  const handleReviewClubChangeRequest = useCallback(
    async (requestId: string, decision: "approve" | "reject") => {
      await runMutation(
        () => reviewClubChangeRequestClient(federationId, requestId, decision),
        {
          tone: decision === "approve" ? "success" : "info",
          text:
            decision === "approve"
              ? "Solicitação aprovada e vínculo atualizado com histórico de mandato registrado."
              : "Solicitação de troca/liberação recusada.",
        },
        "Não foi possível revisar a solicitação de troca/liberação.",
      );
    },
    [federationId, runMutation],
  );

  const handleUnassignMemberClub = useCallback(
    async (memberId: string) => {
      await runMutation(
        () => unassignMemberClubClient(federationId, memberId),
        {
          tone: "info",
          text: "Técnico desvinculado do clube e economia congelada até nova ocupação.",
        },
        "Não foi possível desvincular este técnico.",
      );
    },
    [federationId, runMutation],
  );

  return {
    isLoading,
    isMutating,
    loadError,
    accessState: response?.accessState ?? null,
    visibility: response?.federation.visibility ?? "public",
    pendingJoinRequest: response?.pendingJoinRequest ?? null,
    scenario,
    canManageAdmin,
    canAccessInvites,
    perspective: effectivePerspective,
    policy,
    clubs,
    currentMemberClub,
    bindingOrigin,
    enteredWithoutClub,
    canExitWithoutClub: enteredWithoutClubSession,
    grantedStaffRole,
    preferenceRequests,
    currentUserPendingRequest,
    clubChangeRequests,
    currentUserPendingChangeRequest,
    joinRequests,
    waitlist,
    currentUserWaitlistEntry,
    drawSeed,
    drawParticipants,
    drawSimulation,
    isDrawLocked,
    auditLog,
    pendingClaimClub,
    feedbackMessage,
    stats,
    retryLoad: fetchOnboarding,
    setPerspective,
    openClaimDialog: setPendingClaimClubId,
    confirmClaimClub: handleConfirmClaimClub,
    joinFederation: handleJoinFederation,
    submitJoinRequest: handleSubmitJoinRequest,
    cancelJoinRequest: handleCancelJoinRequest,
    reviewJoinRequest: handleReviewJoinRequest,
    submitPreferenceRequest: handleSubmitPreferenceRequest,
    cancelCurrentUserRequest: handleCancelCurrentUserRequest,
    assignClubAsAdmin: handleAssignClubAsAdmin,
    rejectRequestAsAdmin: handleRejectRequestAsAdmin,
    toggleCurrentUserDrawCheckin: handleToggleDrawCheckin,
    applyDrawSeed: handleApplyDrawSeed,
    rerollDrawSeed: handleRerollDrawSeed,
    lockClubDraw: handleLockClubDraw,
    joinWaitlist: handleJoinWaitlist,
    leaveWaitlist: handleLeaveWaitlist,
    enterWithoutClub: handleEnterWithoutClub,
    exitWithoutClub: handleExitWithoutClub,
    submitClubChangeRequest: handleSubmitClubChangeRequest,
    cancelClubChangeRequest: handleCancelClubChangeRequest,
    reviewClubChangeRequest: handleReviewClubChangeRequest,
    unassignMemberClub: handleUnassignMemberClub,
    dismissFeedback: useCallback(() => setFeedbackMessage(null), []),
  };
}
