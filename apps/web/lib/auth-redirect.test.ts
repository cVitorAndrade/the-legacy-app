import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAuthPageHref,
  isGuestOnlyRoute,
  isProtectedRoute,
  sanitizeRedirectPath,
  shouldHydrateAuthOnRoute,
} from "./auth-redirect";

describe("auth-redirect (A01-03, A12-11)", () => {
  it("sanitizeRedirectPath aceita rotas internas relativas preservando query string e hash", () => {
    assert.equal(sanitizeRedirectPath("/app"), "/app");
    assert.equal(
      sanitizeRedirectPath("/app/federations/join/LGCY-1234"),
      "/app/federations/join/LGCY-1234",
    );
    assert.equal(
      sanitizeRedirectPath(
        "/app/federations/join/LGCY-1234?source=discord&tab=details#summary",
      ),
      "/app/federations/join/LGCY-1234?source=discord&tab=details#summary",
    );
    assert.equal(
      sanitizeRedirectPath("  /app/federations/new/setup  "),
      "/app/federations/new/setup",
    );
  });

  it("sanitizeRedirectPath bloqueia vetores de Open Redirect (protocolos, //, \\, controle)", () => {
    const maliciousInputs = [
      "https://attacker.tld",
      "http://attacker.tld/app",
      "//attacker.tld",
      "///attacker.tld/app",
      "/.//attacker.tld",
      "/app/..//attacker.tld",
      "/./..//attacker.tld",
      "/\\attacker.tld",
      "/app\\..\\evil",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "attacker.tld/app",
      "  https://attacker.tld  ",
      "/app\r\nSet-Cookie: pwn=1",
      "/app\n/evil",
      "/app\0",
      "",
      "   ",
      null,
      undefined,
    ];

    for (const candidate of maliciousInputs) {
      assert.equal(
        sanitizeRedirectPath(candidate),
        "/app",
        `Esperava fallback /app para entrada insegura: ${String(candidate)}`,
      );
    }
  });

  it("sanitizeRedirectPath bloqueia loops para /login e /signup (inclusive variações de case e path traversal)", () => {
    const guestLoops = [
      "/login",
      "/login?redirect=/app",
      "/login/callback",
      "/LOGIN",
      "/signup",
      "/signup?redirect=/app/federations",
      "/SIGNUP/step",
      "/./login",
      "/app/../login",
      "/app/../signup?x=1",
    ];

    for (const candidate of guestLoops) {
      assert.equal(
        sanitizeRedirectPath(candidate),
        "/app",
        `Esperava bloqueio de loop para: ${candidate}`,
      );
    }
  });

  it("buildAuthPageHref propaga ?redirect= válido entre /login e /signup e descarta destinos inseguros", () => {
    assert.equal(buildAuthPageHref("/signup", null), "/signup");
    assert.equal(buildAuthPageHref("/signup", ""), "/signup");
    assert.equal(
      buildAuthPageHref("/signup", "https://attacker.tld"),
      "/signup",
    );
    assert.equal(buildAuthPageHref("/login", "//attacker.tld"), "/login");
    assert.equal(buildAuthPageHref("/signup", "/login"), "/signup");

    assert.equal(
      buildAuthPageHref("/signup", "/app/federations/join/LGCY-ABCD"),
      "/signup?redirect=%2Fapp%2Ffederations%2Fjoin%2FLGCY-ABCD",
    );
    assert.equal(
      buildAuthPageHref(
        "/login",
        "/app/federations/join/LGCY-ABCD?source=discord",
      ),
      "/login?redirect=%2Fapp%2Ffederations%2Fjoin%2FLGCY-ABCD%3Fsource%3Ddiscord",
    );
  });

  it("classifica corretamente fronteiras de rotas protegidas, guest-only e hidratação", () => {
    assert.equal(isGuestOnlyRoute("/login"), true);
    assert.equal(isGuestOnlyRoute("/login/help"), true);
    assert.equal(isGuestOnlyRoute("/signup"), true);
    assert.equal(isGuestOnlyRoute("/login-custom"), false);
    assert.equal(isGuestOnlyRoute("/app"), false);

    assert.equal(isProtectedRoute("/app"), true);
    assert.equal(isProtectedRoute("/app/federations"), true);
    assert.equal(isProtectedRoute("/f/master-liga-brasil"), true);
    assert.equal(isProtectedRoute("/f"), true);
    assert.equal(isProtectedRoute("/federations"), false);
    assert.equal(isProtectedRoute("/apple"), false);
    assert.equal(isProtectedRoute("/"), false);

    assert.equal(shouldHydrateAuthOnRoute("/app"), true);
    assert.equal(shouldHydrateAuthOnRoute("/app/my-federations"), true);
    assert.equal(shouldHydrateAuthOnRoute("/f/master-liga-brasil"), true);
    assert.equal(shouldHydrateAuthOnRoute("/login"), false);
    assert.equal(shouldHydrateAuthOnRoute("/signup"), false);
    assert.equal(shouldHydrateAuthOnRoute("/"), false);
  });
});
