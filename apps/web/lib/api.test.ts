import assert from "node:assert/strict";
import { describe, it } from "node:test";
import axios, { AxiosError, AxiosHeaders } from "axios";
import { useAuthStore } from "../store/auth.store";
import {
  ensureFreshAccessToken,
  isAccessTokenExpiringSoon,
  refreshAccessTokenSingleFlight,
} from "./api";

function makeJwt(expSeconds: number): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: "u-1",
      email: "tec@test.local",
      name: "Técnico",
      username: "tec",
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

describe("api auth single-flight helpers (AUC-RT-01)", () => {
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

  it("refreshAccessTokenSingleFlight deduplica chamadas concorrentes, preserva sessão em queda offline e limpa em 401", async () => {
    const originalPost = axios.post;
    const validToken = makeJwt(Math.floor(Date.now() / 1000) + 600);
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
});
