import axios, { type InternalAxiosRequestConfig } from "axios";
import { jwtDecode } from "jwt-decode";
import { useAuthStore } from "../store/auth.store";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  timeout: 10_000,
});

export type EnsureAccessTokenResult =
  | { ok: true; token: string; refreshed: boolean }
  | { ok: false; reason: "unauthenticated" | "transient_error" };

let refreshPromise: Promise<string> | null = null;
let emitExpiredOnCurrentRefresh = false;

function isTerminalAuthHttpError(error: unknown): boolean {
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
 * promovida para toda a janela. Só limpa a sessão local em `401`/`403` reais do servidor;
 * quedas de rede (offline/5xx) preservam a sessão para reconexão automática.
 */
export async function refreshAccessTokenSingleFlight(options?: {
  emitSessionExpiredOnFailure?: boolean;
}): Promise<string> {
  const shouldEmitExpired = options?.emitSessionExpiredOnFailure ?? true;
  if (shouldEmitExpired) {
    emitExpiredOnCurrentRefresh = true;
  }

  if (refreshPromise) return refreshPromise;

  refreshPromise = axios
    .post<{ accessToken: string }>(
      `${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`,
      {},
      { withCredentials: true, timeout: 10_000 },
    )
    .then((res) => {
      const { accessToken } = res.data;
      useAuthStore.getState().setAccessToken(accessToken);
      return accessToken;
    })
    .catch((err) => {
      if (isTerminalAuthHttpError(err)) {
        useAuthStore.getState().clearAuth();
        if (emitExpiredOnCurrentRefresh && typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("auth:session-expired"));
        }
      }
      throw err;
    })
    .finally(() => {
      refreshPromise = null;
      emitExpiredOnCurrentRefresh = false;
    });

  return refreshPromise;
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
    if (isTerminalAuthHttpError(error)) {
      return { ok: false, reason: "unauthenticated" };
    }
    return { ok: false, reason: "transient_error" };
  }
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error?.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;
    if (!original) {
      return Promise.reject(error);
    }

    const is401 = error.response?.status === 401;
    const notRetried = !original._retry;
    const notRefreshCall = !original.url?.includes("/auth/refresh");
    const notLoginCall = !original.url?.includes("/auth/login");

    if (is401 && notRetried && notRefreshCall && notLoginCall) {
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
