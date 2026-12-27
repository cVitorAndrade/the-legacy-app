import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { useAuthStore } from "./auth.store";

function makeJwt(payloadOverrides: Record<string, unknown>): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: "u-1",
      email: "castolo@the-legacy.gg",
      name: "Castolo",
      username: "castolo",
      role: "USER",
      exp: 1_700_000_000,
      ...payloadOverrides,
    }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

describe("useAuthStore (A01-16)", () => {
  beforeEach(() => {
    useAuthStore.getState().clearAuth();
  });

  it("preserva AuthUser.role em setAuth e ao decodificar JWT em setAccessToken", () => {
    const adminToken = makeJwt({ role: "ADMIN" });

    useAuthStore.getState().setAccessToken(adminToken);
    assert.equal(useAuthStore.getState().user?.role, "ADMIN");

    const userToken = makeJwt({ role: "USER" });
    useAuthStore.getState().setAuth(userToken, {
      id: "u-2",
      email: "minanda@the-legacy.gg",
      name: "Minanda",
      username: "minanda",
      role: "USER",
    });
    assert.equal(useAuthStore.getState().user?.role, "USER");

    const missingRoleToken = makeJwt({ role: undefined });
    useAuthStore.getState().setAccessToken(missingRoleToken);
    assert.equal(useAuthStore.getState().user?.role, "USER");
  });

  it("incrementa authEpoch em setAuth e clearAuth, descartando setAccessToken com epoch obsoleto", () => {
    const initialEpoch = useAuthStore.getState().authEpoch;
    const tokenA = makeJwt({ sub: "u-a" });
    const tokenB = makeJwt({ sub: "u-b" });

    assert.equal(
      useAuthStore.getState().setAccessToken(tokenA, initialEpoch),
      true,
    );
    assert.equal(useAuthStore.getState().accessToken, tokenA);

    useAuthStore.getState().clearAuth();
    assert.equal(useAuthStore.getState().authEpoch, initialEpoch + 1);
    assert.equal(useAuthStore.getState().accessToken, null);

    // Escrita tardia com epoch antigo é rejeitada
    assert.equal(
      useAuthStore.getState().setAccessToken(tokenB, initialEpoch),
      false,
    );
    assert.equal(useAuthStore.getState().accessToken, null);
    assert.equal(useAuthStore.getState().user, null);

    useAuthStore.getState().setAuth(tokenB, {
      id: "u-b",
      email: "b@the-legacy.gg",
      name: "Jogador B",
      username: "jog_b",
      role: "ADMIN",
    });
    assert.equal(useAuthStore.getState().authEpoch, initialEpoch + 2);
  });

  it("alinhamento exato da fronteira de expiração: isAuthenticated (>) e isTokenExpired (<=)", () => {
    const expSec = 1_700_000_100;
    const expMs = expSec * 1000;
    useAuthStore.getState().setAccessToken(makeJwt({ exp: expSec }));

    // 1 ms antes de expirar
    assert.equal(useAuthStore.getState().isAuthenticated(expMs - 1), true);
    assert.equal(useAuthStore.getState().isTokenExpired(expMs - 1), false);

    // No milissegundo exato da expiração (ambos devem ser complementares)
    assert.equal(useAuthStore.getState().isAuthenticated(expMs), false);
    assert.equal(useAuthStore.getState().isTokenExpired(expMs), true);

    // 1 ms após expirar
    assert.equal(useAuthStore.getState().isAuthenticated(expMs + 1), false);
    assert.equal(useAuthStore.getState().isTokenExpired(expMs + 1), true);

    // Token malformado ou ausente
    useAuthStore.getState().setAccessToken("invalid-jwt");
    assert.equal(useAuthStore.getState().isAuthenticated(expMs - 1), false);
    assert.equal(useAuthStore.getState().isTokenExpired(expMs - 1), true);

    useAuthStore.getState().clearAuth();
    assert.equal(useAuthStore.getState().isAuthenticated(expMs - 1), false);
    assert.equal(useAuthStore.getState().isTokenExpired(expMs - 1), true);
  });
});
