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
  openClubDrawRoundClient,
  reviewClubChangeRequestClient,
  reviewClubPreferenceClient,
  reviewJoinRequestClient,
  setClubDrawParticipantCheckinClient,
  setClubDrawParticipantPotClient,
  submitClubChangeRequestClient,
  submitClubPreferenceClient,
  submitJoinRequestClient,
  toggleClubDrawCheckinClient,
  unassignMemberClubClient,
  updateClubDrawModeClient,
  type FederationOnboardingApiResponse,
  type OnboardingClubChangeRequestItem,
  type OnboardingJoinRequestItem,
} from "../../../../../../lib/federations.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import {
  validatePreferenceRequest,
  type ClubAssignmentPolicy,
  type ClubBindingAuditEntry,
  type ClubDrawMode,
  type ClubDrawParticipant,
  type ClubDrawPotValidationResult,
  type ClubPreferenceRequest,
  type LockedClubDrawRound,
  type OnboardingClub,
  type OnboardingUnassignedMember,
  type PreferenceViolation,
  type WaitlistEntry,
} from "../../../_shared/club-assignment";
import {
  canManageFederationInvites,
  isFederationStaffRole,
  type UserFederationRole,
} from "../../../_shared/user-memberships";
import { saveActiveFederationId } from "../../../_shared/user-memberships-store";
import type { FederationOnboardingScenario } from "../../../../../../types/federation-dashboard";

export type OnboardingPerspective = "member" | "admin";

export type BindingOrigin =
  | "self_pick"
  | "admin_assign"
  | "club_draw"
  | "club_invite"
  | null;

export type GrantedStaffRole = "owner" | "admin" | "commissioner" | null;

export interface OnboardingFeedbackMessage {
  tone: "success" | "error" | "info";
  text: string;
}

const DEFAULT_POLICY: ClubAssignmentPolicy = {
  mode: "self_pick",
  allowPreferenceList: true,
  hidePreDrawnRoster: true,
  respectDivisionsOnDraw: false,
  allowWaitlistWhenFull: true,
  allowSpectatorOrAdminWithoutClub: true,
};

const LOBBY_POLLING_INTERVAL_MS = 12_000;

export function useClubOnboarding(federationId: string) {
  const isAuthHydrated = useAuthStore((s) => s.isHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const authUser = useAuthStore((s) => s.user);
  const { refreshMemberships } = useActiveFederation();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshingLobby, setIsRefreshingLobby] = useState(false);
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
    setLoadError(null);
    setIsRefreshingLobby(false);
    setPendingClaimClubId(null);
    setFeedbackMessage(null);
    setPerspective("member");
  }, [federationId]);

  const fetchOnboarding = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;

      if (!isAuthHydrated) return;
      if (!accessToken) {
        if (!silent) {
          setIsLoading(false);
          setResponse(null);
          setLoadError({
            code: "UNAUTHENTICATED",
            message: "Faça login para acessar o lobby desta federação.",
          });
        }
        return;
      }

      const reqId = ++requestSeqRef.current;
      if (silent) {
        setIsRefreshingLobby(true);
      } else {
        setIsLoading(true);
        setLoadError(null);
      }

      try {
        const data = await getFederationOnboardingClient(federationId);
        if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
        setResponse(data);
        setLoadError(null);
      } catch (error) {
        if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
        if (!silent) {
          const parsed = extractOnboardingApiError(
            error,
            "Não foi possível carregar o lobby de vínculo desta federação.",
          );
          setResponse(null);
          setLoadError({ code: parsed.code, message: parsed.message });
        }
      } finally {
        if (isMountedRef.current && reqId === requestSeqRef.current) {
          setIsRefreshingLobby(false);
          if (!silent) {
            setIsLoading(false);
          }
        }
      }
    },
    [federationId, isAuthHydrated, accessToken],
  );

  useEffect(() => {
    void fetchOnboarding();
  }, [fetchOnboarding]);

  const syncAfterMutation = useCallback(async () => {
    saveActiveFederationId(federationId);
    await fetchOnboarding({ silent: true });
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
  const timezone = response?.federation.timezone ?? "America/Sao_Paulo";
  const hasActiveDraftSession =
    response?.season?.hasActiveDraftSession ?? false;

  const clubs: OnboardingClub[] = useMemo(
    () => response?.clubs ?? [],
    [response],
  );
  const unassignedMembers: OnboardingUnassignedMember[] = useMemo(
    () => response?.unassignedMembers ?? [],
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
  const currentUserRole: UserFederationRole | null = membership?.role ?? null;
  // Regra: FED-INV-03, T05-04 (A12-01) — apenas owner e admin gerenciam admin/convites
  const canManageAdmin = canManageFederationInvites(currentUserRole);
  const canAccessInvites = canManageFederationInvites(currentUserRole);
  const isStaffMember = isFederationStaffRole(currentUserRole);

  // Garante que não-admins jamais fiquem em perspectiva "admin"
  const effectivePerspective: OnboardingPerspective = canManageAdmin
    ? perspective
    : "member";

  const currentMemberId = membership?.memberId ?? null;
  const currentMemberClubId = membership?.clubId ?? null;
  const bindingOrigin: BindingOrigin =
    (membership?.bindingOrigin as BindingOrigin) ?? null;

  // Regra: FED-MEM-09 (A12-07) — inclui owner, admin e commissioner quando sem clube
  const grantedStaffRole: GrantedStaffRole =
    membership &&
    membership.clubId === null &&
    isFederationStaffRole(membership.role)
      ? (membership.role as Exclude<UserFederationRole, "member">)
      : null;

  // Regra: FED-MEM-09 (A12-07) — estado persistido no banco (`spectator` ou `staff`), sobrevive a F5
  const enteredWithoutClub =
    membership !== null &&
    membership.clubId === null &&
    (membership.status === "spectator" || membership.status === "staff");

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

  // Regra: FED-MEM-05 (A13-01..04, A13-10) — sorteio 100% cego pré-lock (zero dry-run client-side)
  const drawSession = response?.drawSession ?? null;
  const drawRounds: LockedClubDrawRound[] = useMemo(
    () => response?.drawRounds ?? [],
    [response],
  );
  const drawParticipants: ClubDrawParticipant[] = useMemo(
    () => drawSession?.participants ?? [],
    [drawSession],
  );
  const isDrawLocked = drawSession?.status === "locked";
  const drawMode: ClubDrawMode =
    drawSession?.drawMode ??
    policy.drawMode ??
    ((response?.divisions.length ?? 0) <= 1
      ? "random_all"
      : policy.respectDivisionsOnDraw
        ? "division_pots"
        : "top_down_divisions");
  const drawRoundNumber = drawSession?.roundNumber ?? 1;
  const potValidation: ClubDrawPotValidationResult | null =
    drawSession?.potValidation ?? null;
  const latestLockedDrawRound = useMemo<LockedClubDrawRound | null>(
    () =>
      drawRounds.reduce<LockedClubDrawRound | null>(
        (latest, round) =>
          !latest || round.roundNumber > latest.roundNumber ? round : latest,
        null,
      ),
    [drawRounds],
  );
  const latestLockedDrawSeed =
    latestLockedDrawRound?.seed ?? drawSession?.seed ?? "";

  // Regra: A13-09 — polling leve somente enquanto o usuário está no lobby aberto do sorteio (ou na visão Organizador)
  const shouldPollDrawLobby =
    response?.accessState === "member" &&
    response?.season !== null &&
    policy.mode === "club_draw" &&
    !isDrawLocked &&
    (currentMemberClubId === null || effectivePerspective === "admin");

  useEffect(() => {
    if (!shouldPollDrawLobby || typeof window === "undefined") return;

    const timer = window.setInterval(() => {
      if (
        isMutatingRef.current ||
        (typeof document !== "undefined" &&
          document.visibilityState === "hidden")
      ) {
        return;
      }
      void fetchOnboarding({ silent: true });
    }, LOBBY_POLLING_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [shouldPollDrawLobby, fetchOnboarding]);

  const stats = useMemo(() => {
    const totalClubs = clubs.length;
    const occupiedClubs = clubs.filter(
      (club) => club.managerId !== null || club.isOccupied === true,
    ).length;
    const vacantClubs = Math.max(0, totalClubs - occupiedClubs);
    const reservedByInviteCount = clubs.filter(
      (club) =>
        club.managerId === null &&
        club.isOccupied !== true &&
        club.isReservedByInvite === true,
    ).length;
    const eligibleVacantClubsCount = Math.max(
      0,
      vacantClubs - reservedByInviteCount,
    );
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
      eligibleClubsCount: eligibleVacantClubsCount,
      reservedByInviteCount,
      pendingRequestsCount,
      pendingJoinRequestsCount,
      pendingChangeRequestsCount,
      checkedInCount,
      checkedInDrawCount: checkedInCount,
      waitlistCount: waitlist.length,
      occupancyPercent,
      isFull: totalClubs > 0 && vacantClubs === 0,
    };
  }, [
    clubs,
    preferenceRequests,
    joinRequests,
    clubChangeRequests,
    drawParticipants,
    waitlist,
  ]);

  const runMutation = useCallback(
    async <T,>(
      action: () => Promise<T>,
      successFeedback?:
        | OnboardingFeedbackMessage
        | ((data: T) => OnboardingFeedbackMessage | null)
        | null,
      errorFallback = "Não foi possível concluir a operação.",
    ): Promise<
      | { ok: true; data: T }
      | { ok: false; message: string; code: string | null }
    > => {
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
          const resolvedFeedback =
            typeof successFeedback === "function"
              ? successFeedback(data)
              : successFeedback;
          if (resolvedFeedback) {
            setFeedbackMessage(resolvedFeedback);
          }
        }
        return { ok: true, data };
      } catch (error) {
        const parsed = extractOnboardingApiError(error, errorFallback);
        if (isMountedRef.current) {
          setFeedbackMessage({ tone: "error", text: parsed.message });
        }
        await fetchOnboarding({ silent: true });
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
  // Preferências & Atribuição pelo Admin (`admin_assign` / Direta)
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
  // Sorteio de Clubes Cego Multi-Rodada (`club_draw` — FED-MEM-05)
  // =========================================================================

  const handleToggleDrawCheckin = useCallback(async () => {
    await runMutation(
      () => toggleClubDrawCheckinClient(federationId),
      (res) => ({
        tone: "info",
        text: res.checkedIn
          ? `Presença confirmada na Rodada #${res.roundNumber} do Sorteio de Clubes.`
          : `Sua presença foi removida da Rodada #${res.roundNumber}.`,
      }),
      "Não foi possível atualizar sua presença no lobby do sorteio.",
    );
  }, [federationId, runMutation]);

  const handleOpenNewDrawRound = useCallback(
    async (nextMode?: ClubDrawMode) => {
      await runMutation(
        () => openClubDrawRoundClient(federationId, nextMode),
        (res) => ({
          tone: "success",
          text: `Rodada #${res.roundNumber} do Sorteio de Clubes aberta em lobby!`,
        }),
        "Não foi possível abrir uma nova rodada do sorteio.",
      );
    },
    [federationId, runMutation],
  );

  const handleUpdateDrawMode = useCallback(
    async (nextMode: ClubDrawMode) => {
      await runMutation(
        () => updateClubDrawModeClient(federationId, nextMode),
        {
          tone: "info",
          text: "Modo de sorteio da rodada atualizado com sucesso.",
        },
        "Não foi possível alterar o modo do sorteio.",
      );
    },
    [federationId, runMutation],
  );

  const handleSetDrawParticipantCheckin = useCallback(
    async (
      memberId: string,
      checkedIn: boolean,
      potDivisionId?: string | null,
    ) => {
      await runMutation(
        () =>
          setClubDrawParticipantCheckinClient(federationId, memberId, {
            checkedIn,
            potDivisionId,
          }),
        {
          tone: "info",
          text: checkedIn
            ? "Presença do participante confirmada no lobby."
            : "Participante removido do check-in desta rodada.",
        },
        "Não foi possível atualizar o check-in do participante.",
      );
    },
    [federationId, runMutation],
  );

  const handleSetDrawParticipantPot = useCallback(
    async (memberId: string, potDivisionId: string | null) => {
      await runMutation(
        () =>
          setClubDrawParticipantPotClient(
            federationId,
            memberId,
            potDivisionId,
          ),
        {
          tone: "info",
          text: potDivisionId
            ? "Pote de divisão do técnico atualizado."
            : 'Técnico movido para "Sem pote" (preenchimento top-down).',
        },
        "Não foi possível atualizar o pote do participante.",
      );
    },
    [federationId, runMutation],
  );

  const handleLockClubDraw = useCallback(
    async (adminTag?: string) => {
      await runMutation(
        () => lockClubDrawClient(federationId, adminTag),
        (res) => ({
          tone: "success",
          text:
            res.migratedToWaitlist.length > 0
              ? `Rodada #${res.roundNumber} travada! ${res.pairs.length} clube(s) sorteado(s) (Hash ${res.fingerprint}) e ${res.migratedToWaitlist.length} excedente(s) enviados à Fila FIFO.`
              : `Rodada #${res.roundNumber} travada com sucesso! ${res.pairs.length} clube(s) sorteado(s) • Hash ${res.fingerprint}.`,
        }),
        "Não foi possível executar o sorteio oficial de clubes.",
      );
    },
    [federationId, runMutation],
  );

  const handleRefreshLobby = useCallback(async () => {
    await fetchOnboarding({ silent: true });
  }, [fetchOnboarding]);

  // =========================================================================
  // Fila de Espera & Navegação Sem Clube (`spectator`)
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
    await runMutation(
      () => enterWithoutClubClient(federationId),
      {
        tone: "info",
        text: "Modo espectador / acesso sem clube salvo. Você pode navegar pelo Painel da Federação normalmente.",
      },
      "Não foi possível ativar acesso sem clube.",
    );
  }, [federationId, runMutation]);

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
    isRefreshingLobby,
    isMutating,
    loadError,
    accessState: response?.accessState ?? null,
    visibility: response?.federation.visibility ?? "public",
    timezone,
    hasActiveDraftSession,
    pendingJoinRequest: response?.pendingJoinRequest ?? null,
    scenario,
    currentUserRole,
    currentMemberId,
    canManageAdmin,
    canAccessInvites,
    isStaffMember,
    perspective: effectivePerspective,
    policy,
    clubs,
    unassignedMembers,
    currentMemberClub,
    bindingOrigin,
    enteredWithoutClub,
    grantedStaffRole,
    preferenceRequests,
    currentUserPendingRequest,
    clubChangeRequests,
    currentUserPendingChangeRequest,
    joinRequests,
    waitlist,
    currentUserWaitlistEntry,
    drawSession,
    drawRounds,
    drawMode,
    drawRoundNumber,
    drawParticipants,
    potValidation,
    isDrawLocked,
    latestLockedDrawSeed,
    auditLog,
    pendingClaimClub,
    feedbackMessage,
    stats,
    retryLoad: () => fetchOnboarding(),
    refreshLobby: handleRefreshLobby,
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
    openNewDrawRound: handleOpenNewDrawRound,
    updateDrawMode: handleUpdateDrawMode,
    setDrawParticipantCheckin: handleSetDrawParticipantCheckin,
    setDrawParticipantPot: handleSetDrawParticipantPot,
    lockClubDraw: handleLockClubDraw,
    joinWaitlist: handleJoinWaitlist,
    leaveWaitlist: handleLeaveWaitlist,
    enterWithoutClub: handleEnterWithoutClub,
    submitClubChangeRequest: handleSubmitClubChangeRequest,
    cancelClubChangeRequest: handleCancelClubChangeRequest,
    reviewClubChangeRequest: handleReviewClubChangeRequest,
    unassignMemberClub: handleUnassignMemberClub,
    dismissFeedback: useCallback(() => setFeedbackMessage(null), []),
  };
}
