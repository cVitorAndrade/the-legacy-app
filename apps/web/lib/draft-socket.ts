"use client";

import { io, type Socket } from "socket.io-client";
import type {
  DraftSocketConnectedEvent,
  DraftSocketStateChangedEvent,
} from "../types/draft";

export type DraftSocketConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export interface DraftSocketHandlers {
  onStatusChange: (status: DraftSocketConnectionStatus) => void;
  onClockOffset: (offsetMs: number) => void;
  onStateChanged: (event: DraftSocketStateChangedEvent) => void;
  onConnected: (event: DraftSocketConnectedEvent) => void;
}

export interface DraftRoomSocketHandle {
  disconnect: () => void;
  reconnect: () => void;
}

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

/**
 * Conecta ao namespace `/draft` do servidor Socket.IO com autenticação JWT dinâmica
 * a cada tentativa de handshake (sobrevive à rotação silenciosa do accessToken),
 * sincronização periódica de offset de relógio (`draft:ping`) e reconexão limpa.
 * Regra: AUC-RT-01 / frontend.md.
 */
export function createDraftRoomSocket(params: {
  federationId: string;
  getAccessToken: () => string | null;
  seasonId?: string;
  handlers: DraftSocketHandlers;
  onAuthDisconnect?: () => Promise<boolean> | void;
}): DraftRoomSocketHandle {
  const { namespaceUrl, path } = resolveDraftSocketEndpoint();
  params.handlers.onStatusChange("connecting");

  let isDisposed = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const socket: Socket = io(namespaceUrl, {
    ...(path ? { path } : {}),
    transports: ["websocket", "polling"],
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 8_000,
    // Lê o JWT mais recente da store em cada tentativa de conexão/reconexão
    auth: (cb) => {
      cb({
        token: params.getAccessToken() ?? "",
        federationId: params.federationId,
        ...(params.seasonId ? { seasonId: params.seasonId } : {}),
      });
    },
  });

  const syncClockPing = () => {
    if (!socket.connected || isDisposed) return;
    const sentAtMs = Date.now();
    socket.emit(
      "draft:ping",
      {},
      (reply?: { ok?: boolean; serverNowMs?: number }) => {
        if (
          !isDisposed &&
          reply?.ok &&
          typeof reply.serverNowMs === "number"
        ) {
          const receivedAtMs = Date.now();
          params.handlers.onClockOffset(
            computeClockOffsetFromPing({
              sentAtMs,
              receivedAtMs,
              serverNowMs: reply.serverNowMs,
            }),
          );
        }
      },
    );
  };

  const handleConnect = () => {
    if (isDisposed) return;
    params.handlers.onStatusChange("connected");
    syncClockPing();
  };

  const handleDraftConnected = (event: DraftSocketConnectedEvent) => {
    if (isDisposed) return;
    if (typeof event?.serverNowMs === "number") {
      params.handlers.onClockOffset(event.serverNowMs - Date.now());
    }
    params.handlers.onConnected(event);
  };

  const handleStateChanged = (event: DraftSocketStateChangedEvent) => {
    if (isDisposed) return;
    if (typeof event?.serverNowMs === "number") {
      params.handlers.onClockOffset(event.serverNowMs - Date.now());
    }
    params.handlers.onStateChanged(event);
  };

  const handleDisconnect = (reason: string) => {
    if (isDisposed) return;
    params.handlers.onStatusChange("disconnected");

    // Quando o servidor desconecta (ex.: JWT vencido durante queda de rede), o Socket.IO v4
    // pausa a reconexão automática; tentamos renovar o token e reconectar uma vez de forma segura.
    if (reason === "io server disconnect" && params.onAuthDisconnect) {
      params.handlers.onStatusChange("reconnecting");
      void Promise.resolve(params.onAuthDisconnect())
        .then((shouldReconnect) => {
          if (isDisposed) return;
          if (shouldReconnect && params.getAccessToken()) {
            retryTimer = setTimeout(() => {
              if (!isDisposed && !socket.connected) {
                socket.connect();
              }
            }, 1_200);
          } else {
            params.handlers.onStatusChange("disconnected");
          }
        })
        .catch(() => {
          if (!isDisposed) {
            params.handlers.onStatusChange("disconnected");
          }
        });
    }
  };

  const handleReconnectAttempt = () => {
    if (isDisposed) return;
    params.handlers.onStatusChange("reconnecting");
  };

  const handleConnectError = () => {
    if (isDisposed) return;
    params.handlers.onStatusChange("reconnecting");
  };

  socket.on("connect", handleConnect);
  socket.on("draft:connected", handleDraftConnected);
  socket.on("draft:state_changed", handleStateChanged);
  socket.on("disconnect", handleDisconnect);
  socket.on("connect_error", handleConnectError);
  socket.io.on("reconnect_attempt", handleReconnectAttempt);

  const pingInterval = window.setInterval(syncClockPing, 30_000);

  return {
    reconnect: () => {
      if (isDisposed) return;
      params.handlers.onStatusChange("connecting");
      if (socket.connected) {
        syncClockPing();
      } else {
        socket.connect();
      }
    },
    disconnect: () => {
      isDisposed = true;
      window.clearInterval(pingInterval);
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      socket.io.off("reconnect_attempt", handleReconnectAttempt);
      socket.removeAllListeners();
      socket.disconnect();
    },
  };
}
