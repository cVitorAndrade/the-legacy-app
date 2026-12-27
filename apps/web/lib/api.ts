import axios, { type InternalAxiosRequestConfig } from "axios";
import { jwtDecode } from "jwt-decode";
import { useAuthStore } from "../store/auth.store";

interface AuthTrackedRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _authEpoch?: number;
}

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  timeout: 10_000,
});

export type EnsureAccessTokenResult =
  | { ok: true; token: string; refreshed: boolean }
  | { ok: false; reason: "unauthenticated" | "transient_error" };

export class StaleAuthRefreshError extends Error {
  constructor() {
    super("AUTH_EPOCH_CHANGED");
    this.name = "StaleAuthRefreshError";
  }
}

export function isStaleAuthRefreshError(error: unknown): boolean {
  return error instanceof StaleAuthRefreshError;
}

let refreshPromise: Promise<string> | null = null;
let refreshPromiseEpoch: number | null = null;
let emitExpiredOnCurrentRefresh = false;

function buildRefreshEndpointUrl(): string {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  return `${baseUrl}/auth/refresh`;
}

export function isTerminalAuthHttpError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === 401 || status === 403;
}

export function isAccessTokenExpiringSoon(
  token: string | null,
  minValidityMs = 30_000,
  nowMs = Date.now(),
): boolean {
  if (!token) return true;
  try {
    const payload = jwtDecode<{ exp?: number }>(token);
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
      return true;
    }
    return payload.exp * 1000 <= nowMs + minValidityMs;
  } catch {
    return true;
  }
}

/**
 * Renova o `accessToken` de forma estritamente deduplicada (`single-flight`) entre
 * AuthProvider, interceptor HTTP e Socket.IO, evitando disparos simultâneos que
 * acionariam detecção de reuso de refresh token no backend.
 * Se qualquer chamador da janela exigir `emitSessionExpiredOnFailure: true`, a flag é
 * promovida para toda a janela. Usa `authEpoch` para descartar respostas obsoletas
 * caso `logout()` ou novo `setAuth()` ocorra com refresh em voo, evitando ressurreição
 * de sessão. Só limpa a sessão local em `401`/`403` reais do servidor; quedas de rede
 * (offline/5xx) preservam a sessão para reconexão automática.
 */
export async function refreshAccessTokenSingleFlight(options?: {
  emitSessionExpiredOnFailure?: boolean;
}): Promise<string> {
  const currentEpoch = useAuthStore.getState().authEpoch;
  const shouldEmitExpired = options?.emitSessionExpiredOnFailure ?? true;

  if (refreshPromise && refreshPromiseEpoch === currentEpoch) {
    if (shouldEmitExpired) {
      emitExpiredOnCurrentRefresh = true;
    }
    return refreshPromise;
  }

  const capturedEpoch = currentEpoch;
  const emitExpiredAtStart = shouldEmitExpired;
  emitExpiredOnCurrentRefresh = shouldEmitExpired;

  const attemptPromise = axios
    .post<{ accessToken: string }>(
      buildRefreshEndpointUrl(),
      {},
      { withCredentials: true, timeout: 10_000 },
    )
    .then((res) => {
      const { accessToken } = res.data;
      const applied = useAuthStore
        .getState()
        .setAccessToken(accessToken, capturedEpoch);
      if (!applied) {
        throw new StaleAuthRefreshError();
      }
      return accessToken;
    })
    .catch((err) => {
      const latestEpoch = useAuthStore.getState().authEpoch;
      if (latestEpoch !== capturedEpoch) {
        throw isStaleAuthRefreshError(err) ? err : new StaleAuthRefreshError();
      }

      if (isTerminalAuthHttpError(err)) {
        useAuthStore.getState().clearAuth();
        const shouldDispatch =
          emitExpiredAtStart ||
          (refreshPromise === attemptPromise && emitExpiredOnCurrentRefresh);
        if (shouldDispatch && typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("auth:session-expired"));
        }
      }
      throw err;
    })
    .finally(() => {
      if (refreshPromise === attemptPromise) {
        refreshPromise = null;
        refreshPromiseEpoch = null;
        emitExpiredOnCurrentRefresh = false;
      }
    });

  refreshPromise = attemptPromise;
  refreshPromiseEpoch = capturedEpoch;

  return attemptPromise;
}

export async function ensureFreshAccessToken(options?: {
  forceRefresh?: boolean;
  minValidityMs?: number;
}): Promise<EnsureAccessTokenResult> {
  const currentToken = useAuthStore.getState().accessToken;
  const minValidityMs = options?.minValidityMs ?? 30_000;

  if (
    !options?.forceRefresh &&
    currentToken &&
    !isAccessTokenExpiringSoon(currentToken, minValidityMs)
  ) {
    return { ok: true, token: currentToken, refreshed: false };
  }

  try {
    const refreshedToken = await refreshAccessTokenSingleFlight({
      emitSessionExpiredOnFailure: true,
    });
    return { ok: true, token: refreshedToken, refreshed: true };
  } catch (error) {
    if (isStaleAuthRefreshError(error)) {
      const latestToken = useAuthStore.getState().accessToken;
      if (
        latestToken &&
        !isAccessTokenExpiringSoon(latestToken, minValidityMs)
      ) {
        return { ok: true, token: latestToken, refreshed: false };
      }
      return { ok: false, reason: "unauthenticated" };
    }
    if (isTerminalAuthHttpError(error)) {
      return { ok: false, reason: "unauthenticated" };
    }
    return { ok: false, reason: "transient_error" };
  }
}

api.interceptors.request.use((config: AuthTrackedRequestConfig) => {
  const { accessToken, authEpoch } = useAuthStore.getState();
  config._authEpoch = authEpoch;
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error?.config as AuthTrackedRequestConfig | undefined;
    if (!original) {
      return Promise.reject(error);
    }

    const is401 = error.response?.status === 401;
    const notRetried = !original._retry;
    const notRefreshCall = !original.url?.includes("/auth/refresh");
    const notLoginCall = !original.url?.includes("/auth/login");
    const sameAuthEpoch =
      original._authEpoch === undefined ||
      original._authEpoch === useAuthStore.getState().authEpoch;

    if (is401 && notRetried && notRefreshCall && notLoginCall && sameAuthEpoch) {
      original._retry = true;

      try {
        const newToken = await refreshAccessTokenSingleFlight({
          emitSessionExpiredOnFailure: true,
        });
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch {
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  },
);
