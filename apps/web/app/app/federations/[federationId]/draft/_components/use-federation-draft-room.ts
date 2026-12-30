"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DEFAULT_FEDERATION_TIMEZONE,
  type ClubAssignmentMode,
} from "@repo/contracts";
import {
  DRAFT_MAX_SHORTLIST_LENGTH,
  computeClubDraftSummaries,
  computeDraftRoomKpis,
  formatDraftRuleViolation,
  moveShortlistPlayer,
  resolveDraftPositionCategory,
  resolveDraftRoomActiveTab,
  toggleShortlistPlayer,
  validateDraftPick,
  validateOpeningAuctionBid,
  type ClubDraftRoomSummary,
  type DraftMode,
  type DraftPickValidationResult,
  type DraftPlayer,
  type DraftRoomClub,
  type DraftRoomKpiSummary,
  type DraftRoomState,
  type DraftRoomViewTab,
  type OpeningAuctionFinancialFeasibilityResult,
  type PendingDraftRoomTabSelection,
  type PositionCategory,
} from "@repo/draft-core";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import { ensureFreshAccessToken } from "../../../../../../lib/api";
import {
  DRAFT_ROOM_UPDATED_EVENT,
  changeLobbyDraftModeApi,
  extractDraftApiError,
  fetchDraftRoom,
  finalizeDraftRoomApi,
  nominateAuctionPlayerApi,
  pauseDraftRoomApi,
  placeAuctionBidApi,
  rerollBalancedDraftApi,
  resolveDraftTimeoutApi,
  resumeDraftRoomApi,
  settleAuctionLotApi,
  startDraftRoomApi,
  submitDraftPickApi,
  updateDraftShortlistApi,
  updateLobbyAuctionConfigApi,
} from "../../../../../../lib/draft.api";
import {
  createDraftRoomSocket,
  type DraftRoomSocketHandle,
  type DraftSocketConnectionStatus,
} from "../../../../../../lib/draft-socket";
import { useAuthStore } from "../../../../../../store/auth.store";
import type {
  DraftRoomApiResponse,
  DraftVacantClubApi,
  DraftViewerRole,
  UpdateLobbyAuctionConfigPayload,
} from "../../../../../../types/draft";
import {
  applyDraftRoomRealtimeDelta,
  applyDraftRoomSyncEvents,
} from "./draft-room-delta";

export type DraftPoolSectorFilter = "ALL" | PositionCategory;

export type DraftPoolSortKey = "overall_desc" | "overall_asc" | "name_asc";

export type DraftConnectionState = DraftSocketConnectionStatus | "syncing";

export interface DraftRoomFeedback {
  id: number;
  tone: "primary" | "secondary" | "tertiary" | "quaternary";
  message: string;
  details?: string[];
}

export interface PendingDraftAction {
  kind:
    | "mode"
    | "lobby_config"
    | "start"
    | "pause"
    | "resume"
    | "pick"
    | "nominate"
    | "bid"
    | "settle"
    | "timeout"
    | "reroll"
    | "finalize";
  playerId?: string;
  label: string;
}

export interface EnrichedPoolPlayer {
  player: DraftPlayer;
  category: PositionCategory;
  isShortlisted: boolean;
  dryRun: DraftPickValidationResult | null;
}

export interface UseFederationDraftRoomResult {
  isLoading: boolean;
  isNotFound: boolean;
  loadError: string | null;
  reloadRoom: () => void;
  reconnectSocket: () => void;
  syncRoomNow: () => void;
  roomState: DraftRoomState | null;
  seasonStatus: "draft" | "active" | "finished" | null;
  federationTimezone: string;
  clubAssignmentMode: ClubAssignmentMode | null;
  clubDrawPending: boolean;
  serverNonce: string | null;
  openingAuctionFeasibility: OpeningAuctionFinancialFeasibilityResult | null;
  vacantClubs: DraftVacantClubApi[];
  allowVacantClubsDraft: boolean;
  setAllowVacantClubsDraft: (allow: boolean) => void;
  activeTab: DraftRoomViewTab;
  setActiveTab: (tab: DraftRoomViewTab) => void;
  viewerRole: DraftViewerRole;
  canControlRoom: boolean;
  isMemberOfFederation: boolean;
  userClubId: string | null;
  operatingClubId: string | null;
  operatingClub: DraftRoomClub | null;
  isOperatingVacantClub: boolean;
  canManageShortlist: boolean;
  userClubSummary: ClubDraftRoomSummary | null;
  viewerOwnClubSummary: ClubDraftRoomSummary | null;
  clubSummaries: ClubDraftRoomSummary[];
  kpis: DraftRoomKpiSummary | null;
  isUsersTurn: boolean;
  connectionState: DraftConnectionState;
  isSyncStale: boolean;
  serverOffsetMs: number;
  pendingAction: PendingDraftAction | null;
  feedback: DraftRoomFeedback | null;
  dismissFeedback: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sectorFilter: DraftPoolSectorFilter;
  setSectorFilter: (sector: DraftPoolSectorFilter) => void;
  onlyEligible: boolean;
  setOnlyEligible: (only: boolean) => void;
  sortKey: DraftPoolSortKey;
  setSortKey: (sort: DraftPoolSortKey) => void;
  filteredPool: EnrichedPoolPlayer[];
  shortlistPlayers: EnrichedPoolPlayer[];
  sectorAvailableCounts: Record<DraftPoolSectorFilter, number>;
  eligiblePoolCount: number;
  candidatePlayer: DraftPlayer | null;
  candidateValidation: DraftPickValidationResult | null;
  candidateSubmitErrors: string[];
  openPickConfirm: (player: DraftPlayer) => void;
  closePickConfirm: () => void;
  handleChangeLobbyMode: (mode: DraftMode) => void;
  handleUpdateLobbyAuctionConfig: (
    payload: UpdateLobbyAuctionConfigPayload,
    onSettled?: (ok: boolean, errorMessages?: string[]) => void,
  ) => void;
  handleStartDraft: () => void;
  handlePauseDraft: () => void;
  handleResumeDraft: () => void;
  handleConfirmPick: (openingBidOverride?: number) => void;
  handlePlaceAuctionBid: (amount: number) => void;
  handleSettleAuctionLot: (expectedLotId?: string) => void;
  handleTimerExpired: () => void;
  handleForceTimeoutAutoPick: (opts?: {
    expectedSlotIndex?: number;
    expectedLotId?: string;
  }) => void;
  handleRerollBalanced: (seedTag?: string) => void;
  handleFinalizeDraft: () => void;
  handleToggleShortlist: (playerId: string) => void;
  handleMoveShortlist: (playerId: string, direction: "up" | "down") => void;
  validateUserBidDryRun: (amount: number) => DraftPickValidationResult | null;
}

const DRAFT_FALLBACK_POLL_INTERVAL_MS = 4_000;
const DRAFT_EVENT_SYNC_MIN_JITTER_MS = 60;
const DRAFT_EVENT_SYNC_MAX_JITTER_MS = 180;
const DRAFT_CLOCK_OFFSET_HYSTERESIS_MS = 250;
const DRAFT_TIMER_EXPIRED_RETRY_DELAYS_MS = [350, 1_500, 3_500] as const;

function createRandomToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function useFederationDraftRoom(params: {
  federationId: string;
  initialTab?: string | null;
}): UseFederationDraftRoomResult {
  const { federationId, initialTab = null } = params;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Lê `isHydrated` e booleano de autenticação (nunca a string do JWT) para que
  // a rotação silenciosa do accessToken não resete modais nem reconecte o Socket.IO.
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);
  const hasAccessToken = useAuthStore((state) => Boolean(state.accessToken));
  const { memberships } = useActiveFederation();

  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [apiData, setApiData] = useState<DraftRoomApiResponse | null>(null);
  const apiDataRef = useRef<DraftRoomApiResponse | null>(null);
  const mountedRef = useRef(true);
  const activeFederationIdRef = useRef(federationId);

  // Estado separado da shortlist do usuário para não invalidar `roomState` / cache WeakMap do solver
  const [shortlistOverride, setShortlistOverride] = useState<{
    clubId: string;
    playerIds: string[];
  } | null>(null);

  const [allowVacantClubsDraft, setAllowVacantClubsDraft] = useState(false);
  const [socketStatus, setSocketStatus] =
    useState<DraftSocketConnectionStatus>("connecting");
  const [isSyncStale, setIsSyncStale] = useState(false);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const serverOffsetCalibratedRef = useRef(false);

  const liveQueryTab = !isLoading
    ? searchParams.get("tab")
    : (searchParams.get("tab") ?? initialTab);
  const [pendingTab, setPendingTab] =
    useState<PendingDraftRoomTabSelection | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [sectorFilter, setSectorFilter] =
    useState<DraftPoolSectorFilter>("ALL");
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [sortKey, setSortKey] = useState<DraftPoolSortKey>("overall_desc");

  const [pendingAction, setPendingAction] = useState<PendingDraftAction | null>(
    null,
  );
  const pendingActionRef = useRef<PendingDraftAction | null>(null);
  const [candidatePlayerId, setCandidatePlayerId] = useState<string | null>(
    null,
  );
  const [candidateSubmitErrors, setCandidateSubmitErrors] = useState<string[]>(
    [],
  );
  const [feedback, setFeedback] = useState<DraftRoomFeedback | null>(null);
  const feedbackSeqRef = useRef(0);

  // Controle de concorrência de ressincronização (AUC-RT-01)
  const refreshInFlightRef = useRef(false);
  const deltaSyncInFlightRef = useRef(false);
  const pendingDeltaSyncRef = useRef(false);
  const deltaCatchUpRetriesRef = useRef(0);
  const shortlistReqSeqRef = useRef(0);
  const loadRequestSeqRef = useRef(0);
  const pendingSilentRefreshRef = useRef(false);
  const highestSeenSequenceRef = useRef(0);
  const socketHandleRef = useRef<DraftRoomSocketHandle | null>(null);
  const silentSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerExpiredRetryTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>(
    [],
  );
  const lastIdempotencyIntentRef = useRef<{
    signature: string;
    key: string;
  } | null>(null);

  const clearScheduledSyncTimers = useCallback(() => {
    if (silentSyncTimerRef.current !== null) {
      clearTimeout(silentSyncTimerRef.current);
      silentSyncTimerRef.current = null;
    }
    for (const timer of timerExpiredRetryTimersRef.current) {
      clearTimeout(timer);
    }
    timerExpiredRetryTimersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    activeFederationIdRef.current = federationId;
    highestSeenSequenceRef.current = 0;
    pendingSilentRefreshRef.current = false;
    serverOffsetCalibratedRef.current = false;
    return () => {
      mountedRef.current = false;
      clearScheduledSyncTimers();
    };
  }, [clearScheduledSyncTimers, federationId]);

  // Evita re-renderizar a árvore inteira e resetar o setInterval do countdown por jitter pequeno de RTT
  const updateServerOffset = useCallback((nextOffsetMs: number) => {
    if (!mountedRef.current || !Number.isFinite(nextOffsetMs)) return;
    if (!serverOffsetCalibratedRef.current) {
      serverOffsetCalibratedRef.current = true;
      setServerOffsetMs(nextOffsetMs);
      return;
    }
    setServerOffsetMs((prev) =>
      Math.abs(nextOffsetMs - prev) >= DRAFT_CLOCK_OFFSET_HYSTERESIS_MS
        ? nextOffsetMs
        : prev,
    );
  }, []);

  const pushFeedback = useCallback(
    (
      tone: DraftRoomFeedback["tone"],
      message: string,
      details?: string[],
    ) => {
      feedbackSeqRef.current += 1;
      setFeedback({
        id: feedbackSeqRef.current,
        tone,
        message,
        ...(details && details.length > 0 ? { details } : {}),
      });
    },
    [],
  );

  const dismissFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  const applyServerSnapshot = useCallback(
    (next: DraftRoomApiResponse, opts?: { forceReplace?: boolean }) => {
      if (
        !mountedRef.current ||
        activeFederationIdRef.current !== federationId
      ) {
        return;
      }

      const prev = apiDataRef.current;
      // Regra: AUC-RT-01 — nunca regredir estado visual por GET silencioso fora de ordem
      if (
        !opts?.forceReplace &&
        prev &&
        prev.sessionId !== null &&
        next.sessionId === prev.sessionId &&
        next.roomState.sequence < prev.roomState.sequence
      ) {
        return;
      }

      const prevStatus = prev?.roomState.status;
      const prevSequence = prev?.roomState.sequence ?? 0;
      apiDataRef.current = next;
      highestSeenSequenceRef.current = Math.max(
        highestSeenSequenceRef.current,
        next.roomState.sequence,
      );
      if (next.roomState.sequence > prevSequence) {
        for (const timer of timerExpiredRetryTimersRef.current) {
          clearTimeout(timer);
        }
        timerExpiredRetryTimersRef.current = [];
      }
      setApiData(next);
      setShortlistOverride(null);
      setIsNotFound(false);
      setLoadError(null);
      setIsSyncStale(false);
      updateServerOffset(next.serverNowMs - Date.now());
      if (next.allowVacantClubs) {
        setAllowVacantClubsDraft(true);
      }
      if (
        prevStatus &&
        prevStatus !== "completed" &&
        next.roomState.status === "completed"
      ) {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent(DRAFT_ROOM_UPDATED_EVENT));
        }
        router.refresh();
      }
    },
    [federationId, router, updateServerOffset],
  );

  const loadRoomFromApi = useCallback(
    async (opts?: { silent?: boolean; forceReplace?: boolean }) => {
      if (!isAuthHydrated) {
        return;
      }
      if (!hasAccessToken) {
        apiDataRef.current = null;
        setApiData(null);
        setIsNotFound(false);
        setLoadError(
          "Sua sessão expirou. Faça login novamente para participar da Sala de Draft.",
        );
        setIsLoading(false);
        return;
      }

      if (opts?.silent && refreshInFlightRef.current) {
        // Não descarta evento em tempo real que chegou durante GET em voo — enfileira resync!
        pendingSilentRefreshRef.current = true;
        return;
      }

      const requestSeq = ++loadRequestSeqRef.current;
      let wasNotFound = false;
      refreshInFlightRef.current = true;
      if (!opts?.silent) {
        setIsLoading(true);
        setLoadError(null);
        setIsNotFound(false);
      }

      try {
        const res = await fetchDraftRoom({ federationId });
        if (requestSeq !== loadRequestSeqRef.current) return;
        applyServerSnapshot(res, { forceReplace: opts?.forceReplace });
      } catch (error) {
        if (
          !mountedRef.current ||
          activeFederationIdRef.current !== federationId ||
          requestSeq !== loadRequestSeqRef.current
        ) {
          return;
        }
        const extracted = extractDraftApiError(error);
        if (extracted.status === 404) {
          wasNotFound = true;
          pendingSilentRefreshRef.current = false;
          setIsNotFound(true);
          setApiData(null);
          apiDataRef.current = null;
          setIsSyncStale(false);
        } else if (!opts?.silent) {
          setLoadError(extracted.message);
        } else {
          setIsSyncStale(true);
        }
      } finally {
        if (requestSeq === loadRequestSeqRef.current) {
          refreshInFlightRef.current = false;
          if (mountedRef.current && !opts?.silent) {
            setIsLoading(false);
          }
          if (
            mountedRef.current &&
            !wasNotFound &&
            pendingSilentRefreshRef.current
          ) {
            const currentSeq = apiDataRef.current?.roomState.sequence ?? 0;
            pendingSilentRefreshRef.current = false;
            if (highestSeenSequenceRef.current > currentSeq || opts?.silent) {
              void loadRoomFromApi({ silent: true });
            }
          }
        }
      }
    },
    [applyServerSnapshot, federationId, hasAccessToken, isAuthHydrated],
  );

  // Carregamento inicial / troca de federação / transição de sessão autenticada
  useEffect(() => {
    if (!isAuthHydrated) return;
    setCandidatePlayerId(null);
    setCandidateSubmitErrors([]);
    setFeedback(null);
    setPendingAction(null);
    pendingActionRef.current = null;
    void loadRoomFromApi({ forceReplace: true });
  }, [federationId, hasAccessToken, isAuthHydrated, loadRoomFromApi]);

  const scheduleSilentSync = useCallback(
    (jitterMs = 0) => {
      if (!mountedRef.current) return;
      if (jitterMs <= 0) {
        if (silentSyncTimerRef.current !== null) {
          clearTimeout(silentSyncTimerRef.current);
          silentSyncTimerRef.current = null;
        }
        void loadRoomFromApi({ silent: true });
        return;
      }

      if (silentSyncTimerRef.current !== null) {
        // Já existe ressincronização coalescida agendada
        return;
      }

      silentSyncTimerRef.current = setTimeout(() => {
        silentSyncTimerRef.current = null;
        if (mountedRef.current) {
          void loadRoomFromApi({ silent: true });
        }
      }, jitterMs);
    },
    [loadRoomFromApi],
  );

  const applyIncrementalState = useCallback(
    (next: DraftRoomApiResponse) => {
      if (
        !mountedRef.current ||
        activeFederationIdRef.current !== federationId
      ) {
        return;
      }
      const prevSequence = apiDataRef.current?.roomState.sequence ?? 0;
      apiDataRef.current = next;
      highestSeenSequenceRef.current = Math.max(
        highestSeenSequenceRef.current,
        next.roomState.sequence,
      );
      if (next.roomState.sequence > prevSequence) {
        for (const timer of timerExpiredRetryTimersRef.current) {
          clearTimeout(timer);
        }
        timerExpiredRetryTimersRef.current = [];
      }
      setApiData(next);
      // Regra: AUC-RT-01 / DRF-TMO-01 — poda atletas já draftados de `shortlistOverride` local
      const draftedSet = new Set(next.roomState.picks.map((p) => p.playerId));
      setShortlistOverride((prevOverride) => {
        if (!prevOverride) return null;
        const filtered = prevOverride.playerIds.filter(
          (id) => !draftedSet.has(id),
        );
        return filtered.length === prevOverride.playerIds.length
          ? prevOverride
          : { ...prevOverride, playerIds: filtered };
      });
      setIsSyncStale(false);
      updateServerOffset(next.serverNowMs - Date.now());
    },
    [federationId, updateServerOffset],
  );

  const attemptSocketCatchUp = useCallback(
    (fallbackJitterMs = 0) => {
      const prev = apiDataRef.current;
      const handle = socketHandleRef.current;
      if (!prev || !prev.sessionId || !handle) {
        scheduleSilentSync(fallbackJitterMs);
        return;
      }
      if (deltaSyncInFlightRef.current) {
        // Regra: AUC-RT-01 — nunca descartar eventos em rajada chegados durante `draft:sync` em voo
        pendingDeltaSyncRef.current = true;
        return;
      }
      deltaSyncInFlightRef.current = true;
      let fellBackToFullSync = false;
      void handle
        .syncEvents(prev.roomState.sequence)
        .then((syncRes) => {
          if (!mountedRef.current) return;
          if (!syncRes) {
            fellBackToFullSync = true;
            scheduleSilentSync(fallbackJitterMs);
            return;
          }
          const latest = apiDataRef.current;
          if (!latest) {
            fellBackToFullSync = true;
            scheduleSilentSync(0);
            return;
          }
          if (typeof syncRes.currentSequence === "number") {
            highestSeenSequenceRef.current = Math.max(
              highestSeenSequenceRef.current,
              syncRes.currentSequence,
            );
          }
          const applied = applyDraftRoomSyncEvents({
            current: latest,
            sessionId: syncRes.sessionId,
            events: syncRes.events,
            currentSequence: syncRes.currentSequence,
            serverNowMs: syncRes.serverNowMs,
          });
          if (applied.applied) {
            deltaCatchUpRetriesRef.current = 0;
            if (!applied.skipped) {
              applyIncrementalState(applied.next);
            } else {
              setIsSyncStale(false);
            }
            return;
          }
          fellBackToFullSync = true;
          scheduleSilentSync(fallbackJitterMs);
        })
        .finally(() => {
          deltaSyncInFlightRef.current = false;
          if (!mountedRef.current || fellBackToFullSync) {
            pendingDeltaSyncRef.current = false;
            return;
          }
          const latestSeq = apiDataRef.current?.roomState.sequence ?? 0;
          const stillBehind = highestSeenSequenceRef.current > latestSeq;
          const shouldReRun = pendingDeltaSyncRef.current || stillBehind;
          pendingDeltaSyncRef.current = false;
          if (shouldReRun) {
            deltaCatchUpRetriesRef.current += 1;
            if (deltaCatchUpRetriesRef.current <= 3) {
              attemptSocketCatchUp(0);
            } else {
              deltaCatchUpRetriesRef.current = 0;
              scheduleSilentSync(0);
            }
          }
        });
    },
    [applyIncrementalState, scheduleSilentSync],
  );

  const isDraftCompleted = apiData?.roomState.status === "completed";

  // Assinatura Socket.IO em tempo real com JWT single-flight, deltas leves (A14-13) e reconexão (AUC-RT-01)
  useEffect(() => {
    if (!isAuthHydrated) {
      return;
    }
    if (!hasAccessToken || isNotFound || isDraftCompleted) {
      socketHandleRef.current = null;
      setSocketStatus("disconnected");
      return;
    }

    const handle = createDraftRoomSocket({
      federationId,
      getAccessToken: () => useAuthStore.getState().accessToken,
      ensureAccessToken: ensureFreshAccessToken,
      handlers: {
        onStatusChange: (status) => {
          if (mountedRef.current) {
            setSocketStatus(status);
          }
        },
        onClockOffset: (offset) => {
          updateServerOffset(offset);
        },
        onConnected: (event) => {
          const prev = apiDataRef.current;
          if (typeof event.currentSequence === "number") {
            highestSeenSequenceRef.current = Math.max(
              highestSeenSequenceRef.current,
              event.currentSequence,
            );
          }
          if (
            !prev ||
            !prev.sessionId ||
            (event.sessionId !== undefined &&
              event.sessionId !== prev.sessionId)
          ) {
            scheduleSilentSync(0);
            return;
          }
          if (
            typeof event.currentSequence === "number" &&
            event.currentSequence > prev.roomState.sequence
          ) {
            attemptSocketCatchUp(0);
          } else {
            setIsSyncStale(false);
          }
        },
        onStateChanged: (event) => {
          const prev = apiDataRef.current;
          const currentSeq = prev?.roomState.sequence ?? 0;
          if (event.sequence > highestSeenSequenceRef.current) {
            highestSeenSequenceRef.current = event.sequence;
          }
          if (event.sequence <= currentSeq) {
            return;
          }

          // Regra: AUC-RT-01 (A14-13) — aplica delta leve diretamente sem refetch dos 5k atletas
          if (prev && event.delta) {
            const applied = applyDraftRoomRealtimeDelta({
              current: prev,
              eventSessionId: event.sessionId,
              delta: event.delta,
              serverNowMs: event.serverNowMs,
            });
            if (applied.applied) {
              if (!applied.skipped) {
                applyIncrementalState(applied.next);
              }
              return;
            }
            if (applied.reason === "sequence_gap") {
              attemptSocketCatchUp(DRAFT_EVENT_SYNC_MIN_JITTER_MS);
              return;
            }
          }

          // Fallback para ações estruturais / encerramento / sessão nova (com jitter anti-manada)
          const jitterMs =
            event.status === "completed"
              ? 0
              : DRAFT_EVENT_SYNC_MIN_JITTER_MS +
                Math.floor(
                  Math.random() *
                    (DRAFT_EVENT_SYNC_MAX_JITTER_MS -
                      DRAFT_EVENT_SYNC_MIN_JITTER_MS),
                );
          scheduleSilentSync(jitterMs);
        },
        onNetworkRecovered: () => {
          attemptSocketCatchUp(0);
        },
        // Fluxo unificado de retorno à aba: aplica deltas via `draft:sync` antes de recorrer a GET completo
        onVisibilityRecovered: (isSocketConnected) => {
          if (isSocketConnected && socketHandleRef.current) {
            attemptSocketCatchUp(0);
          } else {
            scheduleSilentSync(0);
          }
        },
        onFatalError: (code) => {
          if (code === "FEDERATION_NOT_FOUND" || code === "SEASON_NOT_FOUND") {
            scheduleSilentSync(0);
          }
        },
      },
    });
    socketHandleRef.current = handle;

    return () => {
      socketHandleRef.current = null;
      handle.disconnect();
    };
  }, [
    applyIncrementalState,
    attemptSocketCatchUp,
    federationId,
    hasAccessToken,
    isAuthHydrated,
    isDraftCompleted,
    isNotFound,
    scheduleSilentSync,
    updateServerOffset,
  ]);

  // Redundância (fallback polling HTTP) sempre que o canal WebSocket estiver degradado/reconectando
  useEffect(() => {
    if (
      !isAuthHydrated ||
      !hasAccessToken ||
      isNotFound ||
      isDraftCompleted ||
      socketStatus === "connected" ||
      socketStatus === "offline"
    ) {
      return;
    }

    const pollInterval = window.setInterval(() => {
      if (
        !mountedRef.current ||
        (typeof document !== "undefined" &&
          document.visibilityState === "hidden") ||
        (typeof navigator !== "undefined" && !navigator.onLine)
      ) {
        return;
      }
      void loadRoomFromApi({ silent: true });
    }, DRAFT_FALLBACK_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(pollInterval);
    };
  }, [
    hasAccessToken,
    isAuthHydrated,
    isDraftCompleted,
    isNotFound,
    loadRoomFromApi,
    socketStatus,
  ]);

  const reconnectSocket = useCallback(() => {
    socketHandleRef.current?.reconnect();
    scheduleSilentSync(0);
  }, [scheduleSilentSync]);

  const syncRoomNow = useCallback(() => {
    scheduleSilentSync(0);
  }, [scheduleSilentSync]);

  const roomState = apiData?.roomState ?? null;
  const viewerRole: DraftViewerRole = apiData?.viewer.role ?? "member";
  const canControlRoom = apiData?.viewer.canControlRoom ?? false;
  const userClubId = apiData?.viewer.clubId ?? null;
  const vacantClubs = apiData?.vacantClubs ?? [];
  const seasonStatus = apiData?.seasonStatus ?? null;
  const federationTimezone =
    apiData?.timezone?.trim() || DEFAULT_FEDERATION_TIMEZONE;
  const clubAssignmentMode: ClubAssignmentMode | null =
    apiData?.clubAssignmentMode ?? null;
  const clubDrawPending = apiData?.clubDrawPending === true;
  const serverNonce = apiData?.serverNonce ?? null;
  const openingAuctionFeasibility = apiData?.openingAuctionFeasibility ?? null;

  const activeTab = useMemo(
    () =>
      resolveDraftRoomActiveTab({
        federationId,
        liveQueryTab,
        pendingTab,
        roomStatus: roomState?.status ?? null,
        hasSchedule: (roomState?.schedule.length ?? 0) > 0,
      }),
    [
      federationId,
      liveQueryTab,
      pendingTab,
      roomState?.schedule.length,
      roomState?.status,
    ],
  );

  useEffect(() => {
    if (
      pendingTab &&
      (pendingTab.federationId !== federationId ||
        liveQueryTab !== pendingTab.previousQueryTab ||
        liveQueryTab === pendingTab.tab)
    ) {
      setPendingTab(null);
    }
  }, [federationId, liveQueryTab, pendingTab]);

  const setActiveTab = useCallback(
    (tab: DraftRoomViewTab) => {
      if (
        tab === activeTab &&
        (liveQueryTab === tab || pendingTab?.tab === tab)
      ) {
        return;
      }
      setPendingTab({
        federationId,
        tab,
        previousQueryTab: liveQueryTab,
      });
      const cleanPath = pathname.split(/[?#]/)[0] ?? pathname;
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set("tab", tab);
      router.replace(`${cleanPath}?${nextParams.toString()}`, {
        scroll: false,
      });
    },
    [
      activeTab,
      federationId,
      liveQueryTab,
      pathname,
      pendingTab?.tab,
      router,
      searchParams,
    ],
  );

  const isMemberOfFederation = useMemo(
    () => memberships.some((item) => item.federationId === federationId),
    [memberships, federationId],
  );

  const clubSummaries = useMemo(
    () => (roomState ? computeClubDraftSummaries(roomState) : []),
    [roomState],
  );

  const kpis = useMemo(
    () => (roomState ? computeDraftRoomKpis(roomState, clubSummaries) : null),
    [roomState, clubSummaries],
  );

  // Regra: FED-MEM-08 / DRF-AUT-01 — se o turno ativo pertence a um clube vago,
  // a sala foi aberta com `allowVacantClubs = true` e o usuário é owner/admin,
  // ele pode operar diretamente a escolha/nomeação daquele clube.
  const activeSlot = roomState
    ? (roomState.schedule[roomState.currentSlotIndex] ?? null)
    : null;
  const activeClub =
    roomState && activeSlot
      ? (roomState.clubs.find((c) => c.id === activeSlot.clubId) ?? null)
      : null;

  const isOperatingVacantClub = Boolean(
    canControlRoom &&
      apiData?.allowVacantClubs &&
      roomState?.status === "live" &&
      activeSlot?.status === "active" &&
      activeClub &&
      activeClub.managerId === null &&
      !(
        roomState.config.draftMode === "opening_auction" &&
        roomState.activeAuction !== null
      ),
  );

  const operatingClubId = isOperatingVacantClub
    ? (activeClub?.id ?? userClubId)
    : userClubId;

  const operatingClub = useMemo<DraftRoomClub | null>(
    () =>
      operatingClubId && roomState
        ? (roomState.clubs.find((club) => club.id === operatingClubId) ?? null)
        : null,
    [operatingClubId, roomState],
  );

  const canManageShortlist = Boolean(userClubId) && !isOperatingVacantClub;

  const userClubSummary = useMemo(
    () =>
      operatingClubId
        ? (clubSummaries.find((item) => item.club.id === operatingClubId) ??
          null)
        : null,
    [clubSummaries, operatingClubId],
  );

  const viewerOwnClubSummary = useMemo(
    () =>
      userClubId
        ? (clubSummaries.find((item) => item.club.id === userClubId) ?? null)
        : null,
    [clubSummaries, userClubId],
  );

  const isUsersTurn = useMemo(() => {
    if (!roomState || roomState.status !== "live" || !operatingClubId) {
      return false;
    }
    if (roomState.config.draftMode === "balanced_auto") return false;
    if (
      roomState.config.draftMode === "opening_auction" &&
      roomState.activeAuction
    ) {
      return false;
    }
    return Boolean(
      activeSlot &&
        activeSlot.status === "active" &&
        activeSlot.clubId === operatingClubId,
    );
  }, [activeSlot, operatingClubId, roomState]);

  const getOrCreateIntentKey = useCallback(
    (prefix: string, signature: string): string => {
      if (lastIdempotencyIntentRef.current?.signature === signature) {
        return lastIdempotencyIntentRef.current.key;
      }
      const key = `${prefix}:${createRandomToken()}`;
      lastIdempotencyIntentRef.current = { signature, key };
      return key;
    },
    [],
  );

  /**
   * Executor sem UI otimista (frontend.md): exibe estado pendente até o servidor confirmar.
   * Exibe TODAS as violações retornadas pelo servidor (`DRF-VAL-01`).
   */
  const runServerMutation = useCallback(
    async (
      action: PendingDraftAction,
      requestFn: () => Promise<DraftRoomApiResponse>,
      successMessage: (res: DraftRoomApiResponse) => string,
      onSettled?: (ok: boolean, errorMessages?: string[]) => void,
    ) => {
      if (!hasAccessToken || pendingActionRef.current !== null) {
        return;
      }
      pendingActionRef.current = action;
      setPendingAction(action);

      try {
        const res = await requestFn();
        lastIdempotencyIntentRef.current = null;
        applyServerSnapshot(res);
        pushFeedback(
          res.roomState.status === "completed" ? "primary" : "secondary",
          successMessage(res),
        );
        onSettled?.(true);
      } catch (error) {
        const extracted = extractDraftApiError(error);
        const violationDetails = extracted.violations.map(
          (v) => formatDraftRuleViolation(v).detail,
        );
        const primaryMessage = violationDetails[0] ?? extracted.message;
        const extraDetails =
          violationDetails.length > 1 ? violationDetails.slice(1) : undefined;
        pushFeedback("tertiary", primaryMessage, extraDetails);
        onSettled?.(
          false,
          violationDetails.length > 0 ? violationDetails : [extracted.message],
        );
        if (extracted.status === 409) {
          lastIdempotencyIntentRef.current = null;
          void loadRoomFromApi({ silent: true });
        }
      } finally {
        pendingActionRef.current = null;
        if (mountedRef.current) {
          setPendingAction(null);
        }
      }
    },
    [applyServerSnapshot, hasAccessToken, loadRoomFromApi, pushFeedback],
  );

  const poolSnapshotNowMs = roomState?.turnStartedAtMs ?? 0;
  // Regra: A14-13 — pausa a reavaliação da pool (5k jogadores) enquanto houver lote aberto
  // no Leilão de Abertura, evitando recomputar o solver a cada lance recebido.
  const shouldEvaluatePoolDryRun =
    activeTab === "live" &&
    Boolean(operatingClubId) &&
    roomState !== null &&
    roomState.status !== "completed" &&
    !(
      roomState.config.draftMode === "balanced_auto" &&
      roomState.status === "live"
    ) &&
    !(
      roomState.config.draftMode === "opening_auction" &&
      roomState.activeAuction !== null
    );

  // Separa a filtragem estática (pool × picks) da avaliação de dry-run para manter custo O(1)
  // durante lances sucessivos em `opening_auction` (pool e picks permanecem intactos).
  const roomPool = roomState?.pool ?? null;
  const roomPicks = roomState?.picks ?? null;
  const staticAvailablePool = useMemo<
    Array<{
      player: DraftPlayer;
      category: PositionCategory;
      dryRun: DraftPickValidationResult | null;
    }>
  >(() => {
    if (!roomPool || !roomPicks || activeTab !== "live") return [];
    const draftedIds = new Set(roomPicks.map((pick) => pick.playerId));
    const list: Array<{
      player: DraftPlayer;
      category: PositionCategory;
      dryRun: DraftPickValidationResult | null;
    }> = [];

    for (const player of roomPool) {
      if (draftedIds.has(player.id)) continue;
      const category = resolveDraftPositionCategory(player.position);
      if (!category) continue;
      list.push({ player, category, dryRun: null });
    }
    return list;
  }, [activeTab, roomPicks, roomPool]);

  const baseAvailablePool = useMemo<
    Array<{
      player: DraftPlayer;
      category: PositionCategory;
      dryRun: DraftPickValidationResult | null;
    }>
  >(() => {
    if (!shouldEvaluatePoolDryRun || !operatingClubId || !roomState) {
      return staticAvailablePool;
    }
    return staticAvailablePool.map((item) => ({
      ...item,
      dryRun: validateDraftPick(roomState, {
        clubId: operatingClubId,
        playerId: item.player.id,
        nowMs: poolSnapshotNowMs,
        ignoreTurnCheck: true,
        ignoreRoomStatus: true,
      }),
    }));
  }, [
    operatingClubId,
    poolSnapshotNowMs,
    roomState,
    shouldEvaluatePoolDryRun,
    staticAvailablePool,
  ]);

  const userShortlistIds = useMemo(() => {
    if (!userClubId) return [];
    const rawIds =
      shortlistOverride && shortlistOverride.clubId === userClubId
        ? shortlistOverride.playerIds
        : roomState
          ? (roomState.shortlistsByClubId[userClubId] ?? [])
          : [];
    if (!roomPicks || roomPicks.length === 0) return rawIds;
    const draftedIds = new Set(roomPicks.map((pick) => pick.playerId));
    return rawIds.filter((id) => !draftedIds.has(id));
  }, [roomPicks, roomState, shortlistOverride, userClubId]);

  const availablePoolEnriched = useMemo<EnrichedPoolPlayer[]>(() => {
    const shortlistSet = new Set(userShortlistIds);
    return baseAvailablePool.map((item) => ({
      ...item,
      isShortlisted: canManageShortlist && shortlistSet.has(item.player.id),
    }));
  }, [baseAvailablePool, canManageShortlist, userShortlistIds]);

  const sectorAvailableCounts = useMemo<
    Record<DraftPoolSectorFilter, number>
  >(() => {
    const counts: Record<DraftPoolSectorFilter, number> = {
      ALL: availablePoolEnriched.length,
      GK: 0,
      DEF: 0,
      MID: 0,
      FWD: 0,
    };
    for (const entry of availablePoolEnriched) {
      counts[entry.category] += 1;
    }
    return counts;
  }, [availablePoolEnriched]);

  const eligiblePoolCount = useMemo(() => {
    if (!operatingClubId || roomState?.status === "completed") return 0;
    let count = 0;
    for (const entry of availablePoolEnriched) {
      if (!entry.dryRun || entry.dryRun.valid) {
        count += 1;
      }
    }
    return count;
  }, [availablePoolEnriched, operatingClubId, roomState?.status]);

  const filteredPool = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const list = availablePoolEnriched.filter((entry) => {
      if (sectorFilter !== "ALL" && entry.category !== sectorFilter) {
        return false;
      }
      if (onlyEligible && entry.dryRun && !entry.dryRun.valid) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        entry.player.name.toLowerCase().includes(normalizedQuery) ||
        entry.player.position.toLowerCase().includes(normalizedQuery) ||
        entry.player.nationality.toLowerCase().includes(normalizedQuery) ||
        entry.player.originalClub.toLowerCase().includes(normalizedQuery)
      );
    });

    return [...list].sort((a, b) => {
      if (sortKey === "overall_desc") {
        if (b.player.overall !== a.player.overall) {
          return b.player.overall - a.player.overall;
        }
        return a.player.name.localeCompare(b.player.name, "pt-BR");
      }
      if (sortKey === "overall_asc") {
        if (a.player.overall !== b.player.overall) {
          return a.player.overall - b.player.overall;
        }
        return a.player.name.localeCompare(b.player.name, "pt-BR");
      }
      return a.player.name.localeCompare(b.player.name, "pt-BR");
    });
  }, [availablePoolEnriched, onlyEligible, searchQuery, sectorFilter, sortKey]);

  const shortlistPlayers = useMemo<EnrichedPoolPlayer[]>(() => {
    if (!canManageShortlist) return [];
    const map = new Map(
      availablePoolEnriched.map((entry) => [entry.player.id, entry]),
    );
    const items: EnrichedPoolPlayer[] = [];
    for (const id of userShortlistIds) {
      const found = map.get(id);
      if (found) items.push(found);
    }
    return items;
  }, [availablePoolEnriched, canManageShortlist, userShortlistIds]);

  const candidatePlayer = useMemo(
    () =>
      candidatePlayerId && roomState
        ? (roomState.pool.find((p) => p.id === candidatePlayerId) ?? null)
        : null,
    [candidatePlayerId, roomState],
  );

  const candidateValidation = useMemo(() => {
    if (!roomState || !candidatePlayer || !operatingClubId) return null;
    return validateDraftPick(roomState, {
      clubId: operatingClubId,
      playerId: candidatePlayer.id,
      nowMs: Date.now() + serverOffsetMs,
    });
  }, [candidatePlayer, operatingClubId, roomState, serverOffsetMs]);

  const openPickConfirm = useCallback((player: DraftPlayer) => {
    setCandidateSubmitErrors([]);
    setCandidatePlayerId(player.id);
  }, []);

  const closePickConfirm = useCallback(() => {
    setCandidateSubmitErrors([]);
    setCandidatePlayerId(null);
  }, []);

  const handleChangeLobbyMode = useCallback(
    (mode: DraftMode) => {
      if (!canControlRoom) return;
      void runServerMutation(
        { kind: "mode", label: "Atualizando formato da Sala de Draft..." },
        () =>
          changeLobbyDraftModeApi({
            federationId,
            payload: { mode },
          }),
        () => "Formato do Lobby atualizado no servidor.",
      );
    },
    [canControlRoom, federationId, runServerMutation],
  );

  const handleUpdateLobbyAuctionConfig = useCallback(
    (
      payload: UpdateLobbyAuctionConfigPayload,
      onSettled?: (ok: boolean, errorMessages?: string[]) => void,
    ) => {
      if (!canControlRoom) return;
      void runServerMutation(
        {
          kind: "lobby_config",
          label: "Salvando ajustes do Leilão de Abertura e orçamentos...",
        },
        () =>
          updateLobbyAuctionConfigApi({
            federationId,
            payload,
          }),
        (res) =>
          res.openingAuctionFeasibility?.feasible === false
            ? "Ajustes salvos no Lobby. Ainda há clubes com orçamento abaixo do mínimo exigido."
            : "Ajustes do Leilão de Abertura e orçamentos salvos! Viabilidade confirmada.",
        onSettled,
      );
    },
    [canControlRoom, federationId, runServerMutation],
  );

  const handleStartDraft = useCallback(() => {
    if (!canControlRoom) return;
    void runServerMutation(
      { kind: "start", label: "Abrindo Sala de Draft e travando snapshot..." },
      () =>
        startDraftRoomApi({
          federationId,
          payload: { allowVacantClubs: allowVacantClubsDraft },
        }),
      () => "Sala de Draft aberta! Snapshot travado e relógio oficial ativo.",
    );
  }, [allowVacantClubsDraft, canControlRoom, federationId, runServerMutation]);

  const handlePauseDraft = useCallback(() => {
    if (!canControlRoom) return;
    void runServerMutation(
      { kind: "pause", label: "Pausando relógio oficial..." },
      () => pauseDraftRoomApi({ federationId }),
      () => "Relógio oficial do draft pausado.",
    );
  }, [canControlRoom, federationId, runServerMutation]);

  const handleResumeDraft = useCallback(() => {
    if (!canControlRoom) return;
    void runServerMutation(
      { kind: "resume", label: "Retomando relógio oficial..." },
      () => resumeDraftRoomApi({ federationId }),
      () => "Relógio oficial retomado.",
    );
  }, [canControlRoom, federationId, runServerMutation]);

  const handleConfirmPick = useCallback(
    (openingBidOverride?: number) => {
      const latest = apiDataRef.current?.roomState;
      if (!latest || !candidatePlayer || !operatingClubId) return;

      const isAuctionMode = latest.config.draftMode === "opening_auction";
      const safeOverride =
        isAuctionMode &&
        typeof openingBidOverride === "number" &&
        Number.isSafeInteger(openingBidOverride) &&
        openingBidOverride >= 1
          ? openingBidOverride
          : undefined;
      const idempotencyKey = getOrCreateIntentKey(
        isAuctionMode ? "draft-nom" : "draft-pick",
        `${latest.config.draftMode}:${latest.currentSlotIndex}:${operatingClubId}:${candidatePlayer.id}:${safeOverride ?? "base"}`,
      );

      void runServerMutation(
        {
          kind: isAuctionMode ? "nominate" : "pick",
          playerId: candidatePlayer.id,
          label: isAuctionMode
            ? `Nomeando ${candidatePlayer.name} para o Leilão de Abertura...`
            : `Confirmando escolha de ${candidatePlayer.name} no servidor...`,
        },
        () =>
          isAuctionMode
            ? nominateAuctionPlayerApi({
                federationId,
                payload: {
                  playerId: candidatePlayer.id,
                  clubId: operatingClubId,
                  ...(safeOverride !== undefined
                    ? { openingBidOverride: safeOverride }
                    : {}),
                  idempotencyKey,
                },
              })
            : submitDraftPickApi({
                federationId,
                payload: {
                  playerId: candidatePlayer.id,
                  clubId: operatingClubId,
                  idempotencyKey,
                },
              }),
        (res) =>
          res.roomState.status === "completed"
            ? "Draft encerrado! Elencos, prancheta PES 6 e temporada liberados."
            : isAuctionMode
              ? `${candidatePlayer.name} nomeado para o Leilão de Abertura!`
              : `Escolha confirmada: ${candidatePlayer.name}.`,
        (ok, errMessages) => {
          if (ok) {
            setCandidatePlayerId(null);
            setCandidateSubmitErrors([]);
          } else if (errMessages && errMessages.length > 0) {
            setCandidateSubmitErrors(errMessages);
          }
        },
      );
    },
    [
      candidatePlayer,
      federationId,
      getOrCreateIntentKey,
      operatingClubId,
      runServerMutation,
    ],
  );

  const handlePlaceAuctionBid = useCallback(
    (amount: number) => {
      const lotId = apiDataRef.current?.roomState.activeAuction?.id ?? "";
      if (!userClubId || !lotId) return;
      const idempotencyKey = getOrCreateIntentKey(
        "draft-bid",
        `${lotId}:${userClubId}:${amount}`,
      );
      void runServerMutation(
        {
          kind: "bid",
          label: "Validando lance e reservando escrow no servidor...",
        },
        () =>
          placeAuctionBidApi({
            federationId,
            payload: {
              amount,
              clubId: userClubId,
              idempotencyKey,
            },
          }),
        () => "Lance confirmado no servidor com escrow atualizado!",
      );
    },
    [federationId, getOrCreateIntentKey, runServerMutation, userClubId],
  );

  const handleSettleAuctionLot = useCallback(
    (explicitExpectedLotId?: string) => {
      if (!canControlRoom) return;
      const expectedLotId =
        explicitExpectedLotId ?? apiDataRef.current?.roomState.activeAuction?.id;
      void runServerMutation(
        { kind: "settle", label: "Liquidando lote de leilão no servidor..." },
        () => settleAuctionLotApi({ federationId, expectedLotId }),
        (res) =>
          res.roomState.status === "completed"
            ? "Último lote liquidado! Draft concluído e temporada liberada."
            : "Lote liquidado! Jogador transferido e caixa debitado atomicamente.",
      );
    },
    [canControlRoom, federationId, runServerMutation],
  );

  /**
   * Regra: AUC-AUT-01 / DRF-TMO-01 / AUC-RT-01 — quando o relógio visual zera no navegador
   * (para QUALQUER papel, inclusive owner/admin), o cliente NUNCA dispara mutação destrutiva
   * automaticamente; prioriza catch-up leve (`draft:sync`) com jitter anti-manada antes de
   * recorrer ao snapshot completo enquanto o worker BullMQ processa e commita no servidor.
   */
  const handleTimerExpired = useCallback(() => {
    const baselineSequence = apiDataRef.current?.roomState.sequence ?? 0;
    for (const timer of timerExpiredRetryTimersRef.current) {
      clearTimeout(timer);
    }
    const jitterOffsetMs = Math.floor(Math.random() * 250);
    timerExpiredRetryTimersRef.current = DRAFT_TIMER_EXPIRED_RETRY_DELAYS_MS.map(
      (delayMs, idx) =>
        setTimeout(() => {
          if (!mountedRef.current) return;
          const latest = apiDataRef.current?.roomState;
          if (
            !latest ||
            latest.status !== "live" ||
            latest.sequence > baselineSequence
          ) {
            return;
          }
          if (idx < 2 && socketHandleRef.current) {
            attemptSocketCatchUp(DRAFT_EVENT_SYNC_MIN_JITTER_MS);
          } else {
            void loadRoomFromApi({ silent: true });
          }
        }, delayMs + jitterOffsetMs),
    );
  }, [attemptSocketCatchUp, loadRoomFromApi]);

  /**
   * Ação administrativa explícita (acionada somente após confirmação manual do organizador).
   * Recebe `expectedSlotIndex`/`expectedLotId` capturados ao abrir o diálogo (evita TOCTOU).
   */
  const handleForceTimeoutAutoPick = useCallback(
    (opts?: { expectedSlotIndex?: number; expectedLotId?: string }) => {
      if (!canControlRoom) return;
      const latest = apiDataRef.current?.roomState;
      const expectedLotId =
        opts?.expectedLotId ??
        (opts?.expectedSlotIndex === undefined
          ? latest?.activeAuction?.id
          : undefined);
      const expectedSlotIndex =
        opts?.expectedSlotIndex ??
        (latest && !expectedLotId ? latest.currentSlotIndex : undefined);

      void runServerMutation(
        {
          kind: "timeout",
          label: "Executando auto-pick / liquidação de timeout...",
        },
        () =>
          resolveDraftTimeoutApi({
            federationId,
            forceAutoPick: true,
            expectedSlotIndex,
            expectedLotId,
          }),
        () => "Timeout processado oficialmente pelo servidor.",
      );
    },
    [canControlRoom, federationId, runServerMutation],
  );

  const handleRerollBalanced = useCallback(
    (seedTag?: string) => {
      if (!canControlRoom) return;
      void runServerMutation(
        {
          kind: "reroll",
          label: "Gerando novo sorteio balanceado com entropia do servidor...",
        },
        () =>
          rerollBalancedDraftApi({
            federationId,
            seedTag,
          }),
        (res) => `Novo sorteio gerado com seed ${res.roomState.config.seed}.`,
      );
    },
    [canControlRoom, federationId, runServerMutation],
  );

  const handleFinalizeDraft = useCallback(() => {
    if (!canControlRoom) return;
    void runServerMutation(
      {
        kind: "finalize",
        label: "Gravando elencos, táticas PES 6 e liberando temporada...",
      },
      () => finalizeDraftRoomApi({ federationId }),
      () =>
        "Draft oficialmente concluído! Elencos, prancheta tática e temporada liberados.",
    );
  }, [canControlRoom, federationId, runServerMutation]);

  const persistShortlist = useCallback(
    async (nextIds: string[]) => {
      if (!hasAccessToken || !userClubId || !canManageShortlist) return;
      const reqSeq = ++shortlistReqSeqRef.current;
      try {
        const res = await updateDraftShortlistApi({
          federationId,
          clubId: userClubId,
          playerIds: nextIds,
        });
        if (!mountedRef.current || reqSeq !== shortlistReqSeqRef.current) {
          return;
        }
        // Atualiza estado separado sem clonar `roomState`, preservando cache WeakMap do solver
        setShortlistOverride({
          clubId: res.clubId,
          playerIds: res.playerIds,
        });
      } catch (error) {
        if (!mountedRef.current || reqSeq !== shortlistReqSeqRef.current) {
          return;
        }
        const extracted = extractDraftApiError(error);
        pushFeedback("tertiary", extracted.message);
      }
    },
    [canManageShortlist, federationId, hasAccessToken, pushFeedback, userClubId],
  );

  const handleToggleShortlist = useCallback(
    (playerId: string) => {
      if (!roomState || !userClubId || !canManageShortlist) return;
      const isAlreadyListed = userShortlistIds.includes(playerId);
      if (
        !isAlreadyListed &&
        userShortlistIds.length >= DRAFT_MAX_SHORTLIST_LENGTH
      ) {
        pushFeedback(
          "quaternary",
          `A Fila de Prioridades suporta no máximo ${DRAFT_MAX_SHORTLIST_LENGTH} atletas. Remova um atleta antes de adicionar outro.`,
        );
        return;
      }
      const stateWithShortlist: DraftRoomState = {
        ...roomState,
        shortlistsByClubId: {
          ...roomState.shortlistsByClubId,
          [userClubId]: userShortlistIds,
        },
      };
      const next = toggleShortlistPlayer(
        stateWithShortlist,
        userClubId,
        playerId,
      );
      const nextIds = next.shortlistsByClubId[userClubId] ?? [];
      void persistShortlist(nextIds);
    },
    [
      canManageShortlist,
      persistShortlist,
      pushFeedback,
      roomState,
      userClubId,
      userShortlistIds,
    ],
  );

  const handleMoveShortlist = useCallback(
    (playerId: string, direction: "up" | "down") => {
      if (!roomState || !userClubId || !canManageShortlist) return;
      const stateWithShortlist: DraftRoomState = {
        ...roomState,
        shortlistsByClubId: {
          ...roomState.shortlistsByClubId,
          [userClubId]: userShortlistIds,
        },
      };
      const next = moveShortlistPlayer(
        stateWithShortlist,
        userClubId,
        playerId,
        direction,
      );
      const nextIds = next.shortlistsByClubId[userClubId] ?? [];
      void persistShortlist(nextIds);
    },
    [
      canManageShortlist,
      persistShortlist,
      roomState,
      userClubId,
      userShortlistIds,
    ],
  );

  // Leitura pura do estado `roomState` (sem acessar `ref.current` durante render no React 19)
  const validateUserBidDryRun = useCallback(
    (amount: number): DraftPickValidationResult | null => {
      if (!roomState || !userClubId) return null;
      return validateOpeningAuctionBid(roomState, {
        clubId: userClubId,
        amount,
        nowMs: Date.now() + serverOffsetMs,
      });
    },
    [roomState, serverOffsetMs, userClubId],
  );

  const connectionState: DraftConnectionState =
    pendingAction !== null ? "syncing" : socketStatus;

  const reloadRoom = useCallback(() => {
    void loadRoomFromApi({ forceReplace: true });
  }, [loadRoomFromApi]);

  return {
    isLoading,
    isNotFound,
    loadError,
    reloadRoom,
    reconnectSocket,
    syncRoomNow,
    roomState,
    seasonStatus,
    federationTimezone,
    clubAssignmentMode,
    clubDrawPending,
    serverNonce,
    openingAuctionFeasibility,
    vacantClubs,
    allowVacantClubsDraft,
    setAllowVacantClubsDraft,
    activeTab,
    setActiveTab,
    viewerRole,
    canControlRoom,
    isMemberOfFederation,
    userClubId,
    operatingClubId,
    operatingClub,
    isOperatingVacantClub,
    canManageShortlist,
    userClubSummary,
    viewerOwnClubSummary,
    clubSummaries,
    kpis,
    isUsersTurn,
    connectionState,
    isSyncStale,
    serverOffsetMs,
    pendingAction,
    feedback,
    dismissFeedback,
    searchQuery,
    setSearchQuery,
    sectorFilter,
    setSectorFilter,
    onlyEligible,
    setOnlyEligible,
    sortKey,
    setSortKey,
    filteredPool,
    shortlistPlayers,
    sectorAvailableCounts,
    eligiblePoolCount,
    candidatePlayer,
    candidateValidation,
    candidateSubmitErrors,
    openPickConfirm,
    closePickConfirm,
    handleChangeLobbyMode,
    handleUpdateLobbyAuctionConfig,
    handleStartDraft,
    handlePauseDraft,
    handleResumeDraft,
    handleConfirmPick,
    handlePlaceAuctionBid,
    handleSettleAuctionLot,
    handleTimerExpired,
    handleForceTimeoutAutoPick,
    handleRerollBalanced,
    handleFinalizeDraft,
    handleToggleShortlist,
    handleMoveShortlist,
    validateUserBidDryRun,
  };
}
