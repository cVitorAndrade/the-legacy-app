import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import type { ReactNode } from "react";
import { authBase } from "../../../../lib/auth.api";
import { installTestDom } from "../../../../scripts/test-dom";
import { useAuthStore } from "../../../../store/auth.store";

function makeAxiosError(status: number, data: unknown): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError(
    `HTTP ${status}`,
    "ERR_BAD_REQUEST",
    { headers },
    undefined,
    {
      status,
      statusText: "ERR",
      headers,
      config: { headers },
      data,
    },
  );
}

let currentRedirectParam: string | null = null;
const pushCalls: string[] = [];
const replaceCalls: string[] = [];
let routerRefreshCalls = 0;

mock.module("next/navigation", {
  namedExports: {
    useSearchParams: () => ({
      get: (key: string) => (key === "redirect" ? currentRedirectParam : null),
    }),
    useRouter: () => ({
      push: (href: string) => pushCalls.push(href),
      replace: (href: string) => replaceCalls.push(href),
      refresh: () => {
        routerRefreshCalls += 1;
      },
    }),
  },
});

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

describe("LoginForm (A01-03, A01-04, A01-17, A12-11)", () => {
  let dom: ReturnType<typeof installTestDom>;
  let originalPost: typeof authBase.post;
  let LoginForm: typeof import("./login-form").LoginForm;
  let render: typeof import("@testing-library/react").render;
  let fireEvent: typeof import("@testing-library/react").fireEvent;
  let cleanup: typeof import("@testing-library/react").cleanup;
  let waitFor: typeof import("@testing-library/react").waitFor;

  before(async () => {
    dom = installTestDom("https://thelegacy.local/login");
    originalPost = authBase.post;
    const rtl = await import("@testing-library/react");
    render = rtl.render;
    fireEvent = rtl.fireEvent;
    cleanup = rtl.cleanup;
    waitFor = rtl.waitFor;
    ({ LoginForm } = await import("./login-form"));
  });

  after(async () => {
    (authBase as { post: unknown }).post = originalPost;
    await dom.teardown();
  });

  beforeEach(() => {
    currentRedirectParam = null;
    pushCalls.length = 0;
    replaceCalls.length = 0;
    routerRefreshCalls = 0;
    useAuthStore.getState().clearAuth();
  });

  afterEach(() => {
    cleanup();
    (authBase as { post: unknown }).post = originalPost;
  });

  it("A01-17 & A12-11: renderiza labels acessíveis, botões sociais desabilitados com 'Em breve' e propaga ?redirect= seguro", () => {
    currentRedirectParam = "/app/federations/join/LGCY-7777?source=discord";
    const view = render(<LoginForm />);

    const emailInput = view.getByLabelText("E-mail") as HTMLInputElement;
    const passwordInput = view.getByLabelText("Senha") as HTMLInputElement;

    assert.equal(emailInput.type, "email");
    assert.equal(emailInput.autocomplete, "email");
    assert.equal(passwordInput.type, "password");
    assert.equal(passwordInput.autocomplete, "current-password");

    const discordBtn = view.getByRole("button", { name: /Discord/i });
    const googleBtn = view.getByRole("button", { name: /Google/i });
    assert.equal((discordBtn as HTMLButtonElement).disabled, true);
    assert.equal((googleBtn as HTMLButtonElement).disabled, true);
    assert.match(discordBtn.textContent ?? "", /Em breve/i);
    assert.match(googleBtn.textContent ?? "", /Em breve/i);

    const signupLink = view.getByRole("link", { name: /Criar conta/i });
    assert.equal(
      signupLink.getAttribute("href"),
      "/signup?redirect=%2Fapp%2Ffederations%2Fjoin%2FLGCY-7777%3Fsource%3Ddiscord",
    );

    cleanup();
    currentRedirectParam = "https://attacker.tld/steal";
    const viewUnsafe = render(<LoginForm />);
    assert.equal(
      viewUnsafe.getByRole("link", { name: /Criar conta/i }).getAttribute("href"),
      "/signup",
    );
  });

  it("IDN-AUT-01 / A01-04: exibe banner role=alert para INVALID_CREDENTIALS e mapeia VALIDATION_ERROR nos campos", async () => {
    (authBase as { post: unknown }).post = async () => {
      throw makeAxiosError(401, {
        code: "INVALID_CREDENTIALS",
        message: "Credenciais inválidas.",
      });
    };

    const view = render(<LoginForm />);
    fireEvent.input(view.getByLabelText("E-mail"), {
      target: { value: "castolo@the-legacy.gg" },
    });
    fireEvent.input(view.getByLabelText("Senha"), {
      target: { value: "senha1234" },
    });
    fireEvent.click(view.getByRole("button", { name: /Acessar Conta/i }));

    const alert = await view.findByRole("alert");
    assert.match(alert.textContent ?? "", /E-mail ou senha incorretos/i);

    // Agora testa VALIDATION_ERROR estruturado com details -> setError
    (authBase as { post: unknown }).post = async () => {
      throw makeAxiosError(400, {
        code: "VALIDATION_ERROR",
        message: "Dados inválidos",
        details: [
          {
            field: "email",
            code: "IS_EMAIL",
            message: "Formato de e-mail recusado pelo servidor.",
          },
        ],
      });
    };

    fireEvent.click(view.getByRole("button", { name: /Acessar Conta/i }));

    await waitFor(() => {
      const banner = view.getByRole("alert");
      assert.match(banner.textContent ?? "", /Revise os campos destacados/i);
      assert.ok(
        view.getByText(/Formato de e-mail recusado pelo servidor/i),
      );
      assert.equal(
        view.getByLabelText("E-mail").getAttribute("aria-invalid"),
        "true",
      );
    });
  });

  it("A01-04 & A01-03: bloqueia duplo submit enquanto pendente e sanitiza ?redirect= após login com sucesso", async () => {
    currentRedirectParam = "https://evil.example/phish";
    let postCalls = 0;
    let resolveLogin!: (value: { data: unknown }) => void;

    (authBase as { post: unknown }).post = () => {
      postCalls += 1;
      return new Promise((resolve) => {
        resolveLogin = resolve;
      });
    };

    const view = render(<LoginForm />);
    fireEvent.input(view.getByLabelText("E-mail"), {
      target: { value: "castolo@the-legacy.gg" },
    });
    fireEvent.input(view.getByLabelText("Senha"), {
      target: { value: "password123" },
    });

    const submitBtn = view.getByRole("button", {
      name: /Acessar Conta/i,
    }) as HTMLButtonElement;
    fireEvent.click(submitBtn);

    await waitFor(() => {
      assert.equal(postCalls, 1);
      assert.equal(submitBtn.disabled, true);
      assert.match(submitBtn.textContent ?? "", /Acessando/i);
    });

    // Segundo clique não dispara segunda requisição
    fireEvent.click(submitBtn);
    assert.equal(postCalls, 1);

    resolveLogin({
      data: {
        accessToken: "header.payload.sig",
        user: {
          id: "u-1",
          email: "castolo@the-legacy.gg",
          name: "Castolo",
          username: "castolo",
          role: "USER",
        },
      },
    });

    await waitFor(() => {
      assert.deepEqual(replaceCalls, ["/app"]);
      assert.equal(submitBtn.disabled, false);
    });
    assert.equal(routerRefreshCalls, 1);
    assert.equal(useAuthStore.getState().user?.role, "USER");
  });
});
