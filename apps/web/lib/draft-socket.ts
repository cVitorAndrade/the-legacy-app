"use client";

import { io, type ManagerOptions, type SocketOptions } from "socket.io-client";
import type { EnsureAccessTokenResult } from "./api";
import type {
  DraftSocketConnectedEvent,
  DraftSocketStateChangedEvent,
  DraftSocketSyncResponse,
} from "../types/draft";

export type DraftSocketConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline"
  | "disconnected";

export type DraftSocketServerErrorCode =
  | "UNAUTHENTICATED"
  | "RATE_LIMITED"
  | "FEDERATION_NOT_FOUND"
  | "SEASON_NOT_FOUND"
  | "HANDSHAKE_FAILED";

export type DraftSocketErrorCategory =
  | "fatal"
  | "auth"
  | "rate_limited"
  | "transient";

export interface DraftSocketHandlers {
  onStatusChange: (status: DraftSocketConnectionStatus) => void;
  onClockOffset: (offsetMs: number) => void;
  onStateChanged: (event: DraftSocketStateChangedEvent) => void;
  onConnected: (event: DraftSocketConnectedEvent) => void;
  onNetworkRecovered?: () => void;
  onVisibilityRecovered?: (isSocketConnected: boolean) => void;
  onFatalError?: (code: DraftSocketServerErrorCode) => void;
}

export interface DraftRoomSocketHandle {
  disconnect: () => void;
  reconnect: () => void;
  syncEvents: (
    afterSequence?: number,
  ) => Promise<DraftSocketSyncResponse | null>;
}

/** Contrato mínimo de socket aceito pela camada cliente (facilita testes determinísticos). */
export interface DraftSocketLike {
  readonly connected: boolean;
  /** No Socket.IO v4, indica se o Manager tentará reconectar automaticamente (`false` após erro de middleware ou `io server disconnect`). */
  readonly active?: boolean;
  connect: () => unknown;
  disconnect: () => unknown;
  on: (event: string, listener: (...args: unknown[]) => void) => unknown;
  removeAllListeners: () => unknown;
  timeout: (ms: number) => {
    emit: (event: string, ...args: unknown[]) => unknown;
  };
  io: {
    on: (event: string, listener: (...args: unknown[]) => void) => unknown;
    off: (event: string, listener: (...args: unknown[]) => void) => unknown;
  };
}

export interface DraftSocketRuntimeDeps {
  createSocket?: (
    url: string,
    opts: Partial<ManagerOptions & SocketOptions>,
  ) => DraftSocketLike;
  isNavigatorOnline?: () => boolean;
  isDocumentVisible?: () => boolean;
  nowMs?: () => number;
  random?: () => number;
  pingIntervalMs?: number;
  pingTimeoutMs?: number;
  handshakeAckTimeoutMs?: number;
  addWindowListener?: (type: string, listener: () => void) => () => void;
  addVisibilityListener?: (listener: () => void) => () => void;
}

const KNOWN_SERVER_ERROR_CODES = new Set<string>([
  "UNAUTHENTICATED",
  "RATE_LIMITED",
  "FEDERATION_NOT_FOUND",
  "SEASON_NOT_FOUND",
  "HANDSHAKE_FAILED",
]);

const DEFAULT_PING_INTERVAL_MS = 20_000;
const DEFAULT_PING_TIMEOUT_MS = 5_000;
const DEFAULT_HANDSHAKE_ACK_TIMEOUT_MS = 6_000;
const MAX_AUTH_REFRESH_ATTEMPTS = 3;

export function resolveDraftSocketEndpoint(configuredUrl?: string): {
  namespaceUrl: string;
  path?: string;
} {
  const raw = (configuredUrl ?? process.env.NEXT_PUBLIC_API_URL ?? "").trim();
  const fallbackOrigin = "http://localhost:3333";

  if (!raw) {
    return { namespaceUrl: `${fallbackOrigin}/draft` };
  }

  try {
    const parsed = new URL(raw);
    const trimmedPath = parsed.pathname.replace(/\/+$/, "");
    return {
      namespaceUrl: `${parsed.origin}/draft`,
      ...(trimmedPath.length > 0
        ? { path: `${trimmedPath}/socket.io` }
        : {}),
    };
  } catch {
    return { namespaceUrl: `${raw.replace(/\/+$/, "")}/draft` };
  }
}

export function computeClockOffsetFromPing(params: {
  sentAtMs: number;
  receivedAtMs: number;
  serverNowMs: number;
}): number {
  const rttHalf = Math.round(
    Math.max(0, params.receivedAtMs - params.sentAtMs) / 2,
  );
  const estimatedServerNow = params.serverNowMs + rttHalf;
  return estimatedServerNow - params.receivedAtMs;
}

export function extractDraftSocketErrorCode(
  error: unknown,
): DraftSocketServerErrorCode | null {
  if (!error || typeof error !== "object") {
    if (typeof error === "string" && KNOWN_SERVER_ERROR_CODES.has(error)) {
      return error as DraftSocketServerErrorCode;
    }
    return null;
  }

  const record = error as {
    code?: unknown;
    message?: unknown;
    data?: { code?: unknown };
  };

  const candidates = [record.data?.code, record.code, record.message];
  for (const candidate of candidates) {
    if (
      typeof candidate === "string" &&
      KNOWN_SERVER_ERROR_CODES.has(candidate.trim())
    ) {
      return candidate.trim() as DraftSocketServerErrorCode;
    }
  }
  return null;
}

export function classifyDraftSocketError(
  code: DraftSocketServerErrorCode | null,
): DraftSocketErrorCategory {
  if (code === "FEDERATION_NOT_FOUND" || code === "SEASON_NOT_FOUND") {
    return "fatal";
  }
  if (code === "UNAUTHENTICATED") {
    return "auth";
  }
  if (code === "RATE_LIMITED") {
    return "rate_limited";
  }
  return "transient";
}

export function computeReconnectBackoffMs(params: {
  attempt: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  randomValue?: number;
}): number {
  const baseDelayMs = Math.max(100, params.baseDelayMs ?? 1_000);
  const maxDelayMs = Math.max(baseDelayMs, params.maxDelayMs ?? 15_000);
  const clampedAttempt = Math.max(0, Math.min(params.attempt, 6));
  const rawDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** clampedAttempt);
  const rand =
    typeof params.randomValue === "number" && Number.isFinite(params.randomValue)
      ? Math.max(0, Math.min(1, params.randomValue))
      : Math.random();
  // Jitter de ±25% para evitar reconexão em manada (thundering herd)
  const jitterMultiplier = 0.75 + rand * 0.5;
  return Math.round(rawDelay * jitterMultiplier);
}

/**
 * Cliente Socket.IO resiliente para a Sala de Draft ao Vivo (`/draft`):
 * - Renova JWT proativamente via `ensureAccessToken` (single-flight) antes do handshake/reconexão;
 * - Só considera a sala conectada após confirmação explícita `draft:connected` (força reconexão se o ack expirar);
 * - Heartbeat `draft:ping` com timeout que detecta conexões half-open/zumbi e força reconexão;
 * - Dinâmica completa de reconexão após `io server disconnect`, `connect_error` (`UNAUTHENTICATED`/`RATE_LIMITED`/`HANDSHAKE_FAILED`),
 *   quedas de rede (`offline` → `online`) e retorno de aba em background (`visibilitychange`), sempre com
 *   backoff exponencial + jitter.
 * Regras: AUC-RT-01 / frontend.md.
 */
export function createDraftRoomSocket(params: {
  federationId: string;
  getAccessToken: () => string | null;
  ensureAccessToken?: (options?: {
    forceRefresh?: boolean;
  }) => Promise<EnsureAccessTokenResult>;
  seasonId?: string;
  handlers: DraftSocketHandlers;
  runtimeDeps?: DraftSocketRuntimeDeps;
}): DraftRoomSocketHandle {
  const deps = params.runtimeDeps;
  const isOnline =
    deps?.isNavigatorOnline ??
    (() =>
      typeof navigator === "undefined" || typeof navigator.onLine !== "boolean"
        ? true
        : navigator.onLine);
  const isDocVisible =
    deps?.isDocumentVisible ??
    (() =>
      typeof document === "undefined"
        ? true
        : document.visibilityState !== "hidden");
  const nowMs = deps?.nowMs ?? (() => Date.now());
  const randomFn = deps?.random ?? (() => Math.random());
  const pingIntervalMs = deps?.pingIntervalMs ?? DEFAULT_PING_INTERVAL_MS;
  const pingTimeoutMs = deps?.pingTimeoutMs ?? DEFAULT_PING_TIMEOUT_MS;
  const handshakeAckTimeoutMs =
    deps?.handshakeAckTimeoutMs ?? DEFAULT_HANDSHAKE_ACK_TIMEOUT_MS;

  const { namespaceUrl, path } = resolveDraftSocketEndpoint();

  let isDisposed = false;
  let isTerminalStop = false;
  let isInternalDisconnectCycle = false;
  let authRecoveryInFlight = false;
  let isRateLimitBackoffActive = false;
  let hasConfirmedRoomThisConnection = false;
  let manualRetryAttempt = 0;
  let authRefreshAttempts = 0;
  let consecutivePingFailures = 0;
  let lastServerErrorCode: DraftSocketServerErrorCode | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let handshakeAckTimer: ReturnType<typeof setTimeout> | null = null;
  let currentStatus: DraftSocketConnectionStatus | null = null;

  const setStatus = (next: DraftSocketConnectionStatus) => {
    if (isDisposed || currentStatus === next) return;
    currentStatus = next;
    params.handlers.onStatusChange(next);
  };

  const clearRetryTimer = () => {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    isRateLimitBackoffActive = false;
  };

  const clearHandshakeAckTimer = () => {
    if (handshakeAckTimer !== null) {
      clearTimeout(handshakeAckTimer);
      handshakeAckTimer = null;
    }
  };

  const initialOnline = isOnline();
  setStatus(initialOnline ? "connecting" : "offline");

  const socketFactory =
    deps?.createSocket ??
    ((url, opts) => io(url, opts) as unknown as DraftSocketLike);

  const socket: DraftSocketLike = socketFactory(namespaceUrl, {
    ...(path ? { path } : {}),
    autoConnect: initialOnline,
    transports: ["websocket", "polling"],
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    randomizationFactor: 0.5,
    timeout: 10_000,
    auth: (cb) => {
      if (isDisposed || isTerminalStop) return;

      const deliver = (token: string | null) => {
        if (isDisposed || isTerminalStop) return;
        cb({
          token: token ?? "",
          federationId: params.federationId,
          ...(params.seasonId ? { seasonId: params.seasonId } : {}),
        });
      };

      if (!isOnline() || !params.ensureAccessToken) {
        deliver(params.getAccessToken());
        return;
      }

      void params
        .ensureAccessToken({ forceRefresh: false })
        .then((res) => {
          if (isDisposed || isTerminalStop) return;
          if (res.ok) {
            deliver(res.token);
            return;
          }
          // Sessão definitivamente encerrada (401/403): encerra sem enviar handshake vazio
          if (res.reason === "unauthenticated") {
            stopTerminally();
            return;
          }
          deliver(params.getAccessToken());
        })
        .catch(() => {
          if (isDisposed || isTerminalStop) return;
          deliver(params.getAccessToken());
        });
    },
  });

  const pauseSocketForControlledRetry = () => {
    isInternalDisconnectCycle = true;
    try {
      socket.disconnect();
    } finally {
      isInternalDisconnectCycle = false;
    }
  };

  const stopTerminally = () => {
    isTerminalStop = true;
    clearRetryTimer();
    clearHandshakeAckTimer();
    pauseSocketForControlledRetry();
    setStatus("disconnected");
  };

  const scheduleManualReconnect = (opts?: {
    baseDelayMs?: number;
    maxDelayMs?: number;
    immediate?: boolean;
    rateLimited?: boolean;
  }) => {
    if (isDisposed || isTerminalStop) return;
    clearRetryTimer();

    if (!isOnline()) {
      setStatus("offline");
      return;
    }

    isRateLimitBackoffActive = opts?.rateLimited === true;
    setStatus("reconnecting");
    const delayMs = opts?.immediate
      ? 0
      : computeReconnectBackoffMs({
          attempt: manualRetryAttempt,
          baseDelayMs: opts?.baseDelayMs ?? 1_000,
          maxDelayMs: opts?.maxDelayMs ?? 15_000,
          randomValue: randomFn(),
        });
    manualRetryAttempt += 1;

    retryTimer = setTimeout(() => {
      retryTimer = null;
      isRateLimitBackoffActive = false;
      if (isDisposed || isTerminalStop) return;
      if (!isOnline()) {
        setStatus("offline");
        return;
      }
      if (!socket.connected) {
        socket.connect();
      }
    }, delayMs);
  };

  const forceReconnectCycle = () => {
    if (isDisposed || isTerminalStop) return;
    hasConfirmedRoomThisConnection = false;
    clearHandshakeAckTimer();
    pauseSocketForControlledRetry();
    scheduleManualReconnect({ immediate: true });
  };

  const handleAuthRecovery = () => {
    if (isDisposed || isTerminalStop || authRecoveryInFlight) return;

    if (!isOnline()) {
      setStatus("offline");
      return;
    }

    if (
      !params.ensureAccessToken ||
      authRefreshAttempts >= MAX_AUTH_REFRESH_ATTEMPTS
    ) {
      stopTerminally();
      return;
    }

    authRecoveryInFlight = true;
    authRefreshAttempts += 1;
    clearRetryTimer();
    clearHandshakeAckTimer();
    pauseSocketForControlledRetry();
    setStatus("reconnecting");

    void params
      .ensureAccessToken({ forceRefresh: true })
      .then((res) => {
        if (isDisposed || isTerminalStop) return;
        if (res.ok) {
          scheduleManualReconnect({ baseDelayMs: 600, maxDelayMs: 6_000 });
        } else if (res.reason === "unauthenticated") {
          stopTerminally();
        } else {
          // Erro transitório (rede/5xx): não desloga nem desiste, tenta de novo com backoff
          authRefreshAttempts = Math.max(0, authRefreshAttempts - 1);
          scheduleManualReconnect({ baseDelayMs: 2_000, maxDelayMs: 15_000 });
        }
      })
      .catch(() => {
        if (isDisposed || isTerminalStop) return;
        authRefreshAttempts = Math.max(0, authRefreshAttempts - 1);
        scheduleManualReconnect({ baseDelayMs: 2_000, maxDelayMs: 15_000 });
      })
      .finally(() => {
        authRecoveryInFlight = false;
      });
  };

  const sendHealthPing = (maxFailuresBeforeReconnect: number) => {
    if (
      !socket.connected ||
      !hasConfirmedRoomThisConnection ||
      isDisposed ||
      isTerminalStop
    ) {
      return;
    }
    if (!isOnline()) {
      setStatus("offline");
      return;
    }

    const sentAtMs = nowMs();
    socket
      .timeout(pingTimeoutMs)
      .emit(
        "draft:ping",
        {},
        (
          err: Error | null,
          reply?: { ok?: boolean; serverNowMs?: number; code?: string },
        ) => {
          if (isDisposed || isTerminalStop) return;

          if (!err && reply?.ok && typeof reply.serverNowMs === "number") {
            consecutivePingFailures = 0;
            setStatus("connected");
            const receivedAtMs = nowMs();
            params.handlers.onClockOffset(
              computeClockOffsetFromPing({
                sentAtMs,
                receivedAtMs,
                serverNowMs: reply.serverNowMs,
              }),
            );
            return;
          }

          if (reply?.code === "FEDERATION_NOT_FOUND") {
            stopTerminally();
            params.handlers.onFatalError?.("FEDERATION_NOT_FOUND");
            return;
          }

          if (reply?.code === "UNAUTHENTICATED") {
            handleAuthRecovery();
            return;
          }

          if (reply?.code === "RATE_LIMITED") {
            return;
          }

          consecutivePingFailures += 1;
          if (consecutivePingFailures >= maxFailuresBeforeReconnect) {
            consecutivePingFailures = 0;
            forceReconnectCycle();
          }
        },
      );
  };

  const handleConnect = () => {
    if (isDisposed || isTerminalStop) return;
    hasConfirmedRoomThisConnection = false;
    clearRetryTimer();
    clearHandshakeAckTimer();
    // Só promove para `connected` após `draft:connected` confirmar `client.join(roomKey)`.
    // Se o ack da sala não chegar no prazo, força ciclo limpo de reconexão em vez de marcar falso conectado.
    handshakeAckTimer = setTimeout(() => {
      handshakeAckTimer = null;
      if (isDisposed || isTerminalStop || hasConfirmedRoomThisConnection) {
        return;
      }
      forceReconnectCycle();
    }, handshakeAckTimeoutMs);
  };

  const handleDraftConnected = (rawEvent: unknown) => {
    if (isDisposed || isTerminalStop) return;
    const event = rawEvent as DraftSocketConnectedEvent;
    hasConfirmedRoomThisConnection = true;
    clearRetryTimer();
    clearHandshakeAckTimer();
    manualRetryAttempt = 0;
    authRefreshAttempts = 0;
    consecutivePingFailures = 0;
    lastServerErrorCode = null;
    setStatus("connected");

    if (typeof event?.serverNowMs === "number") {
      params.handlers.onClockOffset(event.serverNowMs - nowMs());
    }
    params.handlers.onConnected(event);
    // Socket já concluiu `join(roomKey)` e tem `client.data` garantido no servidor
    sendHealthPing(2);
  };

  const handleStateChanged = (rawEvent: unknown) => {
    if (isDisposed || isTerminalStop) return;
    const event = rawEvent as DraftSocketStateChangedEvent;
    if (socket.connected) {
      const wasUnconfirmed = !hasConfirmedRoomThisConnection;
      hasConfirmedRoomThisConnection = true;
      clearHandshakeAckTimer();
      clearRetryTimer();
      if (currentStatus !== "connected") {
        setStatus("connected");
      }
      if (wasUnconfirmed) {
        params.handlers.onNetworkRecovered?.();
      }
    }
    consecutivePingFailures = 0;
    if (typeof event?.serverNowMs === "number") {
      params.handlers.onClockOffset(event.serverNowMs - nowMs());
    }
    params.handlers.onStateChanged(event);
  };

  const handleServerError = (rawPayload: unknown) => {
    if (isDisposed) return;
    const code = extractDraftSocketErrorCode(rawPayload);
    if (code) {
      lastServerErrorCode = code;
    }
  };

  const handleConnectError = (rawError: unknown) => {
    if (isDisposed || isTerminalStop) return;
    hasConfirmedRoomThisConnection = false;
    clearHandshakeAckTimer();
    const code = extractDraftSocketErrorCode(rawError);
    const category = classifyDraftSocketError(code);

    if (category === "fatal" && code) {
      stopTerminally();
      params.handlers.onFatalError?.(code);
      return;
    }

    if (category === "auth") {
      handleAuthRecovery();
      return;
    }

    if (category === "rate_limited") {
      pauseSocketForControlledRetry();
      scheduleManualReconnect({
        baseDelayMs: 5_000,
        maxDelayMs: 20_000,
        rateLimited: true,
      });
      return;
    }

    if (!isOnline()) {
      setStatus("offline");
      return;
    }

    // No Socket.IO v4, `PacketType.CONNECT_ERROR` vindo do middleware (`HANDSHAKE_FAILED`)
    // chama `socket.destroy()` (`socket.active === false`), desativando o auto-reconnect interno.
    if (code === "HANDSHAKE_FAILED" || socket.active === false) {
      scheduleManualReconnect({ baseDelayMs: 1_500, maxDelayMs: 15_000 });
      return;
    }

    setStatus("reconnecting");
  };

  const handleDisconnect = (rawReason: unknown) => {
    const reason = typeof rawReason === "string" ? rawReason : "";
    hasConfirmedRoomThisConnection = false;
    clearHandshakeAckTimer();
    if (isDisposed || isTerminalStop) return;

    if (reason === "io client disconnect") {
      if (!isInternalDisconnectCycle) {
        setStatus("disconnected");
      }
      return;
    }

    if (reason === "io server disconnect") {
      const code = lastServerErrorCode;
      lastServerErrorCode = null;
      const category = classifyDraftSocketError(code);

      if (category === "fatal" && code) {
        stopTerminally();
        params.handlers.onFatalError?.(code);
        return;
      }

      if (category === "auth") {
        handleAuthRecovery();
        return;
      }

      if (category === "rate_limited") {
        scheduleManualReconnect({
          baseDelayMs: 5_000,
          maxDelayMs: 20_000,
          rateLimited: true,
        });
        return;
      }

      // Qualquer desconexão do servidor (restart, deploy, queda transitória) inicia
      // reconexão automática com backoff exponencial + jitter em vez de morrer parado.
      scheduleManualReconnect({ baseDelayMs: 1_000, maxDelayMs: 15_000 });
      return;
    }

    if (!isOnline()) {
      setStatus("offline");
      return;
    }
    if (socket.active === false) {
      scheduleManualReconnect({ baseDelayMs: 1_000, maxDelayMs: 15_000 });
      return;
    }
    setStatus("reconnecting");
  };

  const handleReconnectAttempt = () => {
    if (isDisposed || isTerminalStop) return;
    setStatus(isOnline() ? "reconnecting" : "offline");
  };

  const handleBrowserOffline = () => {
    if (isDisposed || isTerminalStop) return;
    hasConfirmedRoomThisConnection = false;
    clearRetryTimer();
    clearHandshakeAckTimer();
    // Pausa tentativas de transporte enquanto o navegador está offline para evitar flood de erros
    pauseSocketForControlledRetry();
    setStatus("offline");
  };

  const handleBrowserOnline = () => {
    if (isDisposed || isTerminalStop) return;
    manualRetryAttempt = 0;
    authRefreshAttempts = 0;
    consecutivePingFailures = 0;
    clearRetryTimer();

    if (currentStatus === "offline") {
      setStatus("reconnecting");
    }

    if (!authRecoveryInFlight) {
      if (socket.connected && hasConfirmedRoomThisConnection) {
        sendHealthPing(1);
      } else {
        pauseSocketForControlledRetry();
        socket.connect();
      }
    }
    params.handlers.onNetworkRecovered?.();
  };

  const handleVisibilityChange = () => {
    if (isDisposed || isTerminalStop || !isDocVisible()) return;
    if (!isOnline()) {
      setStatus("offline");
      return;
    }
    if (authRecoveryInFlight || isRateLimitBackoffActive) {
      return;
    }

    const isReadyConnected = socket.connected && hasConfirmedRoomThisConnection;
    if (params.handlers.onVisibilityRecovered) {
      if (!isReadyConnected && currentStatus !== "connecting") {
        clearRetryTimer();
        setStatus("reconnecting");
        if (!socket.connected) {
          pauseSocketForControlledRetry();
          socket.connect();
        }
      }
      params.handlers.onVisibilityRecovered(isReadyConnected);
      return;
    }

    if (isReadyConnected) {
      sendHealthPing(1);
    } else if (currentStatus !== "connecting") {
      clearRetryTimer();
      setStatus("reconnecting");
      if (!socket.connected) {
        pauseSocketForControlledRetry();
        socket.connect();
      }
    }
  };

  socket.on("connect", handleConnect);
  socket.on("draft:connected", handleDraftConnected);
  socket.on("draft:state_changed", handleStateChanged);
  socket.on("draft:error", handleServerError);
  socket.on("disconnect", handleDisconnect);
  socket.on("connect_error", handleConnectError);
  socket.io.on("reconnect_attempt", handleReconnectAttempt);

  const registerWindowEvent =
    deps?.addWindowListener ??
    ((type: string, listener: () => void) => {
      if (typeof window === "undefined") return () => undefined;
      window.addEventListener(type, listener);
      return () => window.removeEventListener(type, listener);
    });

  const registerVisibilityEvent =
    deps?.addVisibilityListener ??
    ((listener: () => void) => {
      if (typeof document === "undefined") return () => undefined;
      document.addEventListener("visibilitychange", listener);
      return () => document.removeEventListener("visibilitychange", listener);
    });

  const removeOfflineListener = registerWindowEvent(
    "offline",
    handleBrowserOffline,
  );
  const removeOnlineListener = registerWindowEvent(
    "online",
    handleBrowserOnline,
  );
  const removeVisibilityListener = registerVisibilityEvent(
    handleVisibilityChange,
  );

  const pingInterval = setInterval(() => {
    if (isDocVisible()) {
      sendHealthPing(2);
    }
  }, pingIntervalMs);

  return {
    syncEvents: (afterSequence?: number) =>
      new Promise<DraftSocketSyncResponse | null>((resolve) => {
        if (
          isDisposed ||
          !socket.connected ||
          !hasConfirmedRoomThisConnection ||
          !isOnline()
        ) {
          resolve(null);
          return;
        }
        socket.timeout(pingTimeoutMs).emit(
          "draft:sync",
          afterSequence !== undefined ? { afterSequence } : {},
          (err: Error | null, reply?: DraftSocketSyncResponse) => {
            if (isDisposed || err || !reply?.ok) {
              if (!isDisposed && err) {
                forceReconnectCycle();
              }
              resolve(null);
              return;
            }
            if (typeof reply.serverNowMs === "number") {
              params.handlers.onClockOffset(reply.serverNowMs - nowMs());
            }
            resolve(reply);
          },
        );
      }),

    reconnect: () => {
      if (isDisposed || authRecoveryInFlight) return;
      isTerminalStop = false;
      manualRetryAttempt = 0;
      authRefreshAttempts = 0;
      consecutivePingFailures = 0;
      lastServerErrorCode = null;
      clearRetryTimer();
      clearHandshakeAckTimer();

      if (!isOnline()) {
        setStatus("offline");
        return;
      }

      if (socket.connected && hasConfirmedRoomThisConnection) {
        sendHealthPing(1);
        return;
      }

      setStatus("connecting");
      // Reseta eventual backoff interno preso no Manager do Socket.IO antes de reconectar
      pauseSocketForControlledRetry();
      socket.connect();
    },

    disconnect: () => {
      isDisposed = true;
      clearInterval(pingInterval);
      clearRetryTimer();
      clearHandshakeAckTimer();
      removeOfflineListener();
      removeOnlineListener();
      removeVisibilityListener();
      socket.io.off("reconnect_attempt", handleReconnectAttempt);
      socket.removeAllListeners();
      socket.disconnect();
    },
  };
}
