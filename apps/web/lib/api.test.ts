import assert from "node:assert/strict";
import { describe, it } from "node:test";
import axios, { AxiosError, AxiosHeaders } from "axios";
import { useAuthStore } from "../store/auth.store";
import {
  AUTH_REQUEST_TIMEOUT_MS,
  authApi,
  authBase,
} from "./auth.api";
import {
  api,
  ensureFreshAccessToken,
  isAccessTokenExpiringSoon,
  isStaleAuthRefreshError,
  refreshAccessTokenSingleFlight,
} from "./api";

function makeJwt(
  expSeconds: number,
  role: "USER" | "ADMIN" = "USER",
): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: "u-1",
      email: "tec@test.local",
      name: "Técnico",
      username: "tec",
      role,
      exp: expSeconds,
    }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

function makeAxiosStatusError(status: number | null): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError(
    status === null ? "Network Error" : `HTTP ${status}`,
    status === null ? "ERR_NETWORK" : "ERR_BAD_REQUEST",
    { headers },
    undefined,
    status !== null
      ? {
          status,
          statusText: "ERR",
          headers,
          config: { headers },
          data: {},
        }
      : undefined,
  );
}

describe("api auth single-flight helpers (AUC-RT-01, A01-16)", () => {
  it("authBase configura timeout de 10s e authApi não expõe refresh fora do single-flight", () => {
    assert.equal(authBase.defaults.timeout, AUTH_REQUEST_TIMEOUT_MS);
    assert.equal(authBase.defaults.timeout, 10_000);
    assert.equal("refresh" in authApi, false);
  });

  it("isAccessTokenExpiringSoon detecta expiração exata na fronteira da margem e tokens malformados", () => {
    const nowMs = 1_700_000_000_000;
    const expSec = Math.floor(nowMs / 1000);

    assert.equal(isAccessTokenExpiringSoon(null, 30_000, nowMs), true);
    assert.equal(isAccessTokenExpiringSoon("not-a-jwt", 30_000, nowMs), true);
    assert.equal(
      isAccessTokenExpiringSoon(makeJwt(expSec + 30), 30_000, nowMs),
      true,
    );
    assert.equal(
      isAccessTokenExpiringSoon(makeJwt(expSec + 31), 30_000, nowMs),
      false,
    );
  });

  it("IDN-SES-01: refreshAccessTokenSingleFlight deduplica chamadas concorrentes, preserva sessão em queda offline e limpa em 401", async () => {
    const originalPost = axios.post;
    const validToken = makeJwt(Math.floor(Date.now() / 1000) + 600, "ADMIN");
    const expiredToken = makeJwt(Math.floor(Date.now() / 1000) - 10);

    try {
      // 1. Chamadas simultâneas disparam apenas 1 POST /auth/refresh (evita REFRESH_TOKEN_REUSED)
      let postCalls = 0;
      (axios as { post: unknown }).post = async () => {
        postCalls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return { data: { accessToken: validToken } };
      };

      const [t1, t2] = await Promise.all([
        refreshAccessTokenSingleFlight({ emitSessionExpiredOnFailure: false }),
        refreshAccessTokenSingleFlight({ emitSessionExpiredOnFailure: false }),
      ]);
      assert.equal(postCalls, 1);
      assert.equal(t1, validToken);
      assert.equal(t2, validToken);
      assert.equal(useAuthStore.getState().accessToken, validToken);
      assert.equal(useAuthStore.getState().user?.role, "ADMIN");

      // 2. Token válido não dispara refresh quando forceRefresh = false
      const unchanged = await ensureFreshAccessToken({ forceRefresh: false });
      assert.deepEqual(unchanged, {
        ok: true,
        token: validToken,
        refreshed: false,
      });
      assert.equal(postCalls, 1);

      // 3. Queda de rede offline (!err.response) NÃO limpa a sessão local
      useAuthStore.getState().setAccessToken(expiredToken);
      (axios as { post: unknown }).post = async () => {
        throw makeAxiosStatusError(null);
      };
      const offlineRes = await ensureFreshAccessToken({ forceRefresh: true });
      assert.deepEqual(offlineRes, { ok: false, reason: "transient_error" });
      assert.equal(useAuthStore.getState().accessToken, expiredToken);

      // 4. 401 real do servidor limpa a sessão local e retorna unauthenticated
      (axios as { post: unknown }).post = async () => {
        throw makeAxiosStatusError(401);
      };
      const unauthRes = await ensureFreshAccessToken({ forceRefresh: true });
      assert.deepEqual(unauthRes, { ok: false, reason: "unauthenticated" });
      assert.equal(useAuthStore.getState().accessToken, null);

      // 5. Promoção da flag emitSessionExpiredOnFailure quando AuthProvider (false) e interceptor (true)
      // compartilham o mesmo refresh em voo e o servidor retorna 401
      const originalWindow = (globalThis as { window?: unknown }).window;
      let expiredEventsCount = 0;
      (globalThis as { window?: unknown }).window = {
        dispatchEvent: (ev: { type?: string }) => {
          if (ev?.type === "auth:session-expired") {
            expiredEventsCount += 1;
          }
          return true;
        },
      };
      try {
        (axios as { post: unknown }).post = async () => {
          await new Promise((r) => setTimeout(r, 20));
          throw makeAxiosStatusError(401);
        };
        const [r1, r2] = await Promise.allSettled([
          refreshAccessTokenSingleFlight({
            emitSessionExpiredOnFailure: false,
          }),
          refreshAccessTokenSingleFlight({
            emitSessionExpiredOnFailure: true,
          }),
        ]);
        assert.equal(r1.status, "rejected");
        assert.equal(r2.status, "rejected");
        assert.equal(expiredEventsCount, 1);
      } finally {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    } finally {
      (axios as { post: unknown }).post = originalPost;
      useAuthStore.getState().clearAuth();
    }
  });

  it("IDN-SES-01 [regressão A01-16]: descarta resposta tardia de refresh se clearAuth/logout ocorrer com requisição em voo", async () => {
    const originalPost = axios.post;
    const staleToken = makeJwt(Math.floor(Date.now() / 1000) + 600);

    try {
      let resolvePost!: (value: { data: { accessToken: string } }) => void;
      (axios as { post: unknown }).post = () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        });

      const inFlight = refreshAccessTokenSingleFlight({
        emitSessionExpiredOnFailure: true,
      });

      // Usuário faz logout enquanto /auth/refresh ainda está em voo
      useAuthStore.getState().clearAuth();

      // Resposta antiga chega depois do logout
      resolvePost({ data: { accessToken: staleToken } });

      await assert.rejects(inFlight, (err: unknown) =>
        isStaleAuthRefreshError(err),
      );
      assert.equal(useAuthStore.getState().accessToken, null);
      assert.equal(useAuthStore.getState().user, null);
    } finally {
      (axios as { post: unknown }).post = originalPost;
      useAuthStore.getState().clearAuth();
    }
  });

  it("IDN-SES-01 [regressão A01-16]: 401 tardio de refresh obsoleto não limpa sessão criada por setAuth posterior nem dispara expiração", async () => {
    const originalPost = axios.post;
    const originalWindow = (globalThis as { window?: unknown }).window;
    const freshLoginToken = makeJwt(Math.floor(Date.now() / 1000) + 900);
    let expiredEventsCount = 0;

    (globalThis as { window?: unknown }).window = {
      dispatchEvent: (ev: { type?: string }) => {
        if (ev?.type === "auth:session-expired") {
          expiredEventsCount += 1;
        }
        return true;
      },
    };

    try {
      let rejectPost!: (err: unknown) => void;
      (axios as { post: unknown }).post = () =>
        new Promise((_resolve, reject) => {
          rejectPost = reject;
        });

      const staleRefresh = refreshAccessTokenSingleFlight({
        emitSessionExpiredOnFailure: true,
      });

      // Usuário autentica manualmente enquanto refresh antigo ainda falhará
      useAuthStore.getState().setAuth(freshLoginToken, {
        id: "u-fresh",
        email: "fresh@the-legacy.gg",
        name: "Fresh User",
        username: "fresh_user",
        role: "USER",
      });

      rejectPost(makeAxiosStatusError(401));

      await assert.rejects(staleRefresh, (err: unknown) =>
        isStaleAuthRefreshError(err),
      );
      assert.equal(useAuthStore.getState().accessToken, freshLoginToken);
      assert.equal(useAuthStore.getState().user?.id, "u-fresh");
      assert.equal(expiredEventsCount, 0);
    } finally {
      (globalThis as { window?: unknown }).window = originalWindow;
      (axios as { post: unknown }).post = originalPost;
      useAuthStore.getState().clearAuth();
    }
  });

  it("IDN-SES-01 [regressão A01-16]: interceptor 401 não dispara refresh se authEpoch mudou após logout com requisição em voo", async () => {
    const originalPost = axios.post;
    const originalAdapter = api.defaults.adapter;
    let refreshPostCalls = 0;

    (axios as { post: unknown }).post = async () => {
      refreshPostCalls += 1;
      return {
        data: { accessToken: makeJwt(Math.floor(Date.now() / 1000) + 600) },
      };
    };

    try {
      const initialToken = makeJwt(Math.floor(Date.now() / 1000) + 600);
      useAuthStore.getState().setAuth(initialToken, {
        id: "u-1",
        email: "tec@test.local",
        name: "Técnico",
        username: "tec",
        role: "USER",
      });

      api.defaults.adapter = async (config) => {
        // Simula usuário clicando em logout enquanto a requisição HTTP ainda estava em voo
        useAuthStore.getState().clearAuth();
        throw new AxiosError(
          "Unauthorized",
          "ERR_BAD_REQUEST",
          config,
          undefined,
          {
            status: 401,
            statusText: "Unauthorized",
            headers: new AxiosHeaders(),
            config,
            data: { code: "UNAUTHENTICATED" },
          },
        );
      };

      await assert.rejects(api.get("/federations/mine"));
      assert.equal(refreshPostCalls, 0);
      assert.equal(useAuthStore.getState().accessToken, null);
    } finally {
      api.defaults.adapter = originalAdapter;
      (axios as { post: unknown }).post = originalPost;
      useAuthStore.getState().clearAuth();
    }
  });
});
