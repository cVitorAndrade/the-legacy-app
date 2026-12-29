import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import type { ReactNode } from "react";
import { AxiosError, type AxiosResponse } from "axios";
import { installTestDom } from "../../../scripts/test-dom";
import type { FederationBySlugApiResponse } from "../../../lib/federations.api";
import { useAuthStore } from "../../../store/auth.store";
import { loadActiveFederationId } from "../../app/federations/_shared/user-memberships-store";

const replacedPaths: string[] = [];
const mockRouter = {
  push: () => {},
  replace: (path: string) => {
    replacedPaths.push(path);
  },
  refresh: () => {},
};

mock.module("next/link", {
  defaultExport: function MockLink({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
});

mock.module("next/navigation", {
  namedExports: {
    useRouter: () => mockRouter,
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let fireEvent: typeof import("@testing-library/react").fireEvent;
let screen: typeof import("@testing-library/react").screen;
let waitFor: typeof import("@testing-library/react").waitFor;
let FederationSlugResolver: typeof import("./federation-slug-resolver").FederationSlugResolver;

before(async () => {
  installedDom = installTestDom("https://thelegacy.local/f/liga-pes6");
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  screen = rtl.screen;
  waitFor = rtl.waitFor;
  ({ FederationSlugResolver } = await import("./federation-slug-resolver"));
});

afterEach(() => {
  cleanup();
  replacedPaths.length = 0;
  window.localStorage.clear();
  window.sessionStorage.clear();
  useAuthStore.setState({
    accessToken: null,
    user: null,
    isHydrated: true,
    isLoading: false,
  });
});

after(async () => {
  await installedDom?.teardown();
});

const AUTH_USER = {
  id: "u1",
  name: "Alex",
  email: "alex@legacy.gg",
  username: "alex",
  role: "USER" as const,
};

describe("FederationSlugResolver (/f/[slug] — FED-CAD-01, PLT-TEN-02, A11-15)", () => {
  it("FED-CAD-01: redireciona visitante não autenticado para /login preservando redirect=/f/[slug]", async () => {
    useAuthStore.setState({
      accessToken: null,
      user: null,
      isHydrated: true,
      isLoading: false,
    });

    render(
      <FederationSlugResolver
        slug="liga-retro"
        resolveBySlug={async () => {
          throw new Error("should not call API when unauthenticated");
        }}
      />,
    );

    await waitFor(() => {
      assert.deepEqual(replacedPaths, ["/login?redirect=%2Ff%2Fliga-retro"]);
    });
  });

  it("FED-CAD-01: exibe carregamento, salva federação ativa quando membro e redireciona para targetPath canônico", async () => {
    useAuthStore.setState({
      accessToken: "valid-token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });

    let resolvePromise!: (value: FederationBySlugApiResponse) => void;
    const pending = new Promise<FederationBySlugApiResponse>((resolve) => {
      resolvePromise = resolve;
    });

    render(
      <FederationSlugResolver slug="Liga-Retro" resolveBySlug={() => pending} />,
    );

    assert.ok(
      screen.getByRole("heading", { name: /Localizando Federação/i }),
    );

    resolvePromise({
      federationId: "fed-uuid-123",
      slug: "liga-retro",
      name: "Liga Retrô",
      visibility: "public",
      status: "open",
      isMember: true,
      targetPath: "/app",
    });

    await waitFor(() => {
      assert.deepEqual(replacedPaths, ["/app"]);
    });
    assert.equal(loadActiveFederationId(), "fed-uuid-123");
  });

  it("FED-CAD-01: sanitiza targetPath contra Open Redirect antes de chamar router.replace", async () => {
    useAuthStore.setState({
      accessToken: "valid-token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });

    render(
      <FederationSlugResolver
        slug="liga-retro"
        resolveBySlug={async () => ({
          federationId: "fed-uuid-123",
          slug: "liga-retro",
          name: "Liga Retrô",
          visibility: "public",
          status: "open",
          isMember: false,
          targetPath: "https://evil.example/phish",
        })}
      />,
    );

    await waitFor(() => {
      assert.deepEqual(replacedPaths, ["/app"]);
    });
  });

  it("FED-CAD-01: cancela resolução em voo ao desmontar o componente sem disparar router.replace tardio", async () => {
    useAuthStore.setState({
      accessToken: "valid-token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });

    let resolvePromise!: (value: FederationBySlugApiResponse) => void;
    const pending = new Promise<FederationBySlugApiResponse>((resolve) => {
      resolvePromise = resolve;
    });

    const { unmount } = render(
      <FederationSlugResolver slug="liga-cancelada" resolveBySlug={() => pending} />,
    );

    unmount();

    resolvePromise({
      federationId: "fed-uuid-late",
      slug: "liga-cancelada",
      name: "Liga Cancelada",
      visibility: "public",
      status: "open",
      isMember: true,
      targetPath: "/app",
    });

    await Promise.resolve();
    await Promise.resolve();
    assert.equal(replacedPaths.length, 0);
    assert.equal(loadActiveFederationId(), null);
  });

  it("PLT-TEN-01 / PLT-TEN-02 / FED-CAD-01: exibe estado 404 (Federação Não Encontrada) com links de saída para slug inexistente ou privado", async () => {
    useAuthStore.setState({
      accessToken: "valid-token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });

    const notFoundError = new AxiosError(
      "Not Found",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 404,
        statusText: "Not Found",
        headers: {},
        config: {} as never,
        data: {
          statusCode: 404,
          code: "FEDERATION_NOT_FOUND",
          message: "Federação não encontrada.",
        },
      } as AxiosResponse,
    );

    render(
      <FederationSlugResolver
        slug="fed-privada"
        resolveBySlug={async () => {
          throw notFoundError;
        }}
      />,
    );

    await waitFor(() => {
      assert.ok(
        screen.getByRole("heading", { name: /Federação Não Encontrada/i }),
      );
    });
    assert.ok(screen.getByRole("link", { name: /Explorar Federações/i }));
    assert.ok(screen.getByRole("link", { name: /Ir ao Painel/i }));
    assert.equal(replacedPaths.length, 0);
  });

  it("FED-CAD-01: exibe estado de erro transitório com botão Tentar Novamente que recupera redirecionamento", async () => {
    useAuthStore.setState({
      accessToken: "valid-token",
      user: AUTH_USER,
      isHydrated: true,
      isLoading: false,
    });

    let attempt = 0;
    render(
      <FederationSlugResolver
        slug="liga-instavel"
        resolveBySlug={async () => {
          attempt += 1;
          if (attempt === 1) {
            throw new AxiosError("Network Error", "ERR_NETWORK");
          }
          return {
            federationId: "fed-uuid-999",
            slug: "liga-instavel",
            name: "Liga Instável",
            visibility: "public",
            status: "open",
            isMember: false,
            targetPath: "/app/federations/fed-uuid-999/onboarding",
          };
        }}
      />,
    );

    await waitFor(() => {
      assert.ok(
        screen.getByRole("heading", { name: /Erro ao Carregar Federação/i }),
      );
    });

    const retryButton = screen.getByRole("button", {
      name: /Tentar Novamente/i,
    });
    fireEvent.click(retryButton);

    await waitFor(() => {
      assert.deepEqual(replacedPaths, [
        "/app/federations/fed-uuid-999/onboarding",
      ]);
    });
    assert.equal(loadActiveFederationId(), null);
  });
});
