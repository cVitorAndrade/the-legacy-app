import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import { StrictMode } from "react";
import axios, { AxiosError, AxiosHeaders } from "axios";
import { installTestDom } from "../scripts/test-dom";
import { useAuthStore } from "../store/auth.store";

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
          data: { code: status === 401 ? "INVALID_REFRESH_TOKEN" : "ERROR" },
        }
      : undefined,
  );
}

function makeJwt(expSeconds: number): string {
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
      exp: expSeconds,
    }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

let currentPathname = "/login";
const replaceCalls: string[] = [];
const pushCalls: string[] = [];
let refreshCalls = 0;

mock.module("next/navigation", {
  namedExports: {
    usePathname: () => currentPathname,
    useRouter: () => ({
      push: (href: string) => pushCalls.push(href),
      replace: (href: string) => replaceCalls.push(href),
      refresh: () => {
        refreshCalls += 1;
      },
    }),
  },
});

describe("AuthProvider (A01-01, A01-16)", () => {
  let dom: ReturnType<typeof installTestDom>;
  let originalPost: typeof axios.post;
  let AuthProvider: typeof import("./auth-provider").AuthProvider;
  let render: typeof import("@testing-library/react").render;
  let cleanup: typeof import("@testing-library/react").cleanup;
  let waitFor: typeof import("@testing-library/react").waitFor;
  let act: typeof import("@testing-library/react").act;

  before(async () => {
    dom = installTestDom("https://thelegacy.local/login");
    originalPost = axios.post;
    const rtl = await import("@testing-library/react");
    render = rtl.render;
    cleanup = rtl.cleanup;
    waitFor = rtl.waitFor;
    act = rtl.act;
    ({ AuthProvider } = await import("./auth-provider"));
  });

  after(async () => {
    (axios as { post: unknown }).post = originalPost;
    await dom.teardown();
  });

  beforeEach(() => {
    replaceCalls.length = 0;
    pushCalls.length = 0;
    refreshCalls = 0;
    useAuthStore.getState().clearAuth();
    useAuthStore.getState().setLoading(true);
    useAuthStore.getState().setHydrated(false);
  });

  afterEach(() => {
    cleanup();
    (axios as { post: unknown }).post = originalPost;
  });

  it("A01-16: pula POST /auth/refresh em rotas guest-only (/login e /signup) evitando 401 ruidoso", async () => {
    let postCalls = 0;
    (axios as { post: unknown }).post = async () => {
      postCalls += 1;
      return { data: { accessToken: makeJwt(Math.floor(Date.now() / 1000) + 600) } };
    };

    for (const guestPath of ["/login", "/signup"]) {
      currentPathname = guestPath;
      dom.setUrl(`https://thelegacy.local${guestPath}`);
      useAuthStore.getState().setHydrated(false);

      render(
        <AuthProvider>
          <div>guest</div>
        </AuthProvider>,
      );

      await waitFor(() => {
        assert.equal(useAuthStore.getState().isHydrated, true);
      });
      assert.equal(useAuthStore.getState().isLoading, false);
      cleanup();
    }

    assert.equal(postCalls, 0);
    assert.deepEqual(replaceCalls, []);
  });

  it("IDN-SES-01 [regressão StrictMode]: hidrata sessão em /app com 1 único POST /auth/refresh sem deadlock de isHydrated", async () => {
    currentPathname = "/app";
    dom.setUrl("https://thelegacy.local/app");
    const validToken = makeJwt(Math.floor(Date.now() / 1000) + 600);

    let postCalls = 0;
    (axios as { post: unknown }).post = async () => {
      postCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 15));
      return { data: { accessToken: validToken } };
    };

    render(
      <StrictMode>
        <AuthProvider>
          <div>protected</div>
        </AuthProvider>
      </StrictMode>,
    );

    await waitFor(() => {
      assert.equal(useAuthStore.getState().isHydrated, true);
      assert.equal(useAuthStore.getState().isLoading, false);
    });

    assert.equal(postCalls, 1);
    assert.equal(useAuthStore.getState().accessToken, validToken);
    assert.deepEqual(replaceCalls, []);
  });

  it("IDN-SES-01 / A01-01: em rota protegida (/app/**), falha 401 no refresh redireciona para /login preservando ?redirect=", async () => {
    currentPathname = "/app/federations/join/LGCY-4242";
    dom.setUrl(
      "https://thelegacy.local/app/federations/join/LGCY-4242?source=discord",
    );

    let postCalls = 0;
    (axios as { post: unknown }).post = async () => {
      postCalls += 1;
      throw makeAxiosStatusError(401);
    };

    render(
      <AuthProvider>
        <div>protected</div>
      </AuthProvider>,
    );

    await waitFor(() => {
      assert.equal(replaceCalls.length, 1);
    });

    assert.equal(postCalls, 1);
    assert.equal(
      replaceCalls[0],
      "/login?redirect=%2Fapp%2Ffederations%2Fjoin%2FLGCY-4242%3Fsource%3Ddiscord",
    );
    assert.equal(refreshCalls, 1);
    assert.equal(useAuthStore.getState().accessToken, null);
  });

  it("em rota protegida (/app), erro transitório de rede NÃO expulsa o usuário para /login", async () => {
    currentPathname = "/app";
    dom.setUrl("https://thelegacy.local/app");

    (axios as { post: unknown }).post = async () => {
      throw makeAxiosStatusError(null);
    };

    render(
      <AuthProvider>
        <div>protected</div>
      </AuthProvider>,
    );

    await waitFor(() => {
      assert.equal(useAuthStore.getState().isHydrated, true);
    });

    assert.deepEqual(replaceCalls, []);
    assert.equal(useAuthStore.getState().isLoading, false);
  });

  it("evento auth:session-expired redireciona em /app e é ignorado em /login", async () => {
    currentPathname = "/app/my-federations";
    dom.setUrl("https://thelegacy.local/app/my-federations");
    useAuthStore
      .getState()
      .setAccessToken(makeJwt(Math.floor(Date.now() / 1000) + 600));

    render(
      <AuthProvider>
        <div>app</div>
      </AuthProvider>,
    );

    act(() => {
      window.dispatchEvent(new CustomEvent("auth:session-expired"));
    });

    assert.deepEqual(replaceCalls, [
      "/login?redirect=%2Fapp%2Fmy-federations",
    ]);
    assert.equal(useAuthStore.getState().accessToken, null);

    cleanup();
    replaceCalls.length = 0;
    currentPathname = "/login";
    dom.setUrl("https://thelegacy.local/login");

    render(
      <AuthProvider>
        <div>login</div>
      </AuthProvider>,
    );

    act(() => {
      window.dispatchEvent(new CustomEvent("auth:session-expired"));
    });

    assert.deepEqual(replaceCalls, []);
  });
});
