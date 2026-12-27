import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

function createRequest(url: string, withRefreshCookie = false): NextRequest {
  const headers = new Headers();
  if (withRefreshCookie) {
    headers.set("cookie", "refresh_token=opaque-session-token");
  }
  return new NextRequest(url, { headers });
}

describe("proxy route guard (A01-01, A01-03, A12-11)", () => {
  it("redireciona rota protegida sem cookie para /login preservando pathname + search sem vazar query solta", () => {
    const req = createRequest(
      "https://thelegacy.duckdns.org/app/federations/join/LGCY-9999?source=discord&tab=preview",
      false,
    );

    const res = proxy(req);
    assert.equal(res.status, 307);

    const location = res.headers.get("location");
    assert.ok(location);
    const parsed = new URL(location);
    assert.equal(parsed.pathname, "/login");
    assert.equal(
      parsed.searchParams.get("redirect"),
      "/app/federations/join/LGCY-9999?source=discord&tab=preview",
    );
    assert.equal(parsed.searchParams.get("source"), null);
    assert.equal(parsed.searchParams.get("tab"), null);
  });

  it("redireciona /login ou /signup autenticado para /app ou ?redirect sanitizado bloqueando Open Redirect", () => {
    const guestWithSafeRedirect = createRequest(
      "https://thelegacy.duckdns.org/login?redirect=%2Fapp%2Ffederations%2Fjoin%2FLGCY-1234%3Fvia%3Dinvite",
      true,
    );
    const safeRes = proxy(guestWithSafeRedirect);
    assert.equal(safeRes.status, 307);
    assert.equal(
      safeRes.headers.get("location"),
      "https://thelegacy.duckdns.org/app/federations/join/LGCY-1234?via=invite",
    );

    const guestWithOpenRedirect = createRequest(
      "https://thelegacy.duckdns.org/signup?redirect=https://attacker.tld/phish",
      true,
    );
    const blockedRes = proxy(guestWithOpenRedirect);
    assert.equal(blockedRes.status, 307);
    assert.equal(
      blockedRes.headers.get("location"),
      "https://thelegacy.duckdns.org/app",
    );

    const guestWithNormalizedBypass = createRequest(
      "https://thelegacy.duckdns.org/login?redirect=/.//attacker.tld",
      true,
    );
    const blockedBypass = proxy(guestWithNormalizedBypass);
    assert.equal(blockedBypass.status, 307);
    assert.equal(
      blockedBypass.headers.get("location"),
      "https://thelegacy.duckdns.org/app",
    );
  });

  it("trata cookie refresh_token vazio ou em branco como ausência de sessão", () => {
    const emptyCookieReq = new NextRequest("https://thelegacy.duckdns.org/app", {
      headers: new Headers({ cookie: "refresh_token=   " }),
    });
    const res = proxy(emptyCookieReq);
    assert.equal(res.status, 307);
    assert.equal(
      res.headers.get("location"),
      "https://thelegacy.duckdns.org/login?redirect=%2Fapp",
    );
  });

  it("permite acesso a rota protegida com cookie, rota guest sem cookie e rota pública não protegida", () => {
    const authProtected = proxy(
      createRequest("https://thelegacy.duckdns.org/app", true),
    );
    assert.equal(authProtected.headers.get("location"), null);

    const guestLogin = proxy(
      createRequest("https://thelegacy.duckdns.org/login", false),
    );
    assert.equal(guestLogin.headers.get("location"), null);

    const nonProtectedPrefixCollision = proxy(
      createRequest("https://thelegacy.duckdns.org/apple", false),
    );
    assert.equal(nonProtectedPrefixCollision.headers.get("location"), null);
  });
});
