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
const replaceCalls: string[] = [];
let routerRefreshCalls = 0;

mock.module("next/navigation", {
  namedExports: {
    useSearchParams: () => ({
      get: (key: string) => (key === "redirect" ? currentRedirectParam : null),
    }),
    useRouter: () => ({
      push: () => {},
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

describe("CreateUserForm (A01-04, A01-17, A12-11)", () => {
  let dom: ReturnType<typeof installTestDom>;
  let originalPost: typeof authBase.post;
  let CreateUserForm: typeof import("./create-user-form").CreateUserForm;
  let render: typeof import("@testing-library/react").render;
  let fireEvent: typeof import("@testing-library/react").fireEvent;
  let cleanup: typeof import("@testing-library/react").cleanup;
  let waitFor: typeof import("@testing-library/react").waitFor;

  before(async () => {
    dom = installTestDom("https://thelegacy.local/signup");
    originalPost = authBase.post;
    const rtl = await import("@testing-library/react");
    render = rtl.render;
    fireEvent = rtl.fireEvent;
    cleanup = rtl.cleanup;
    waitFor = rtl.waitFor;
    ({ CreateUserForm } = await import("./create-user-form"));
  });

  after(async () => {
    (authBase as { post: unknown }).post = originalPost;
    await dom.teardown();
  });

  beforeEach(() => {
    currentRedirectParam = null;
    replaceCalls.length = 0;
    routerRefreshCalls = 0;
    useAuthStore.getState().clearAuth();
  });

  afterEach(() => {
    cleanup();
    (authBase as { post: unknown }).post = originalPost;
  });

  function fillValidForm(view: ReturnType<typeof render>) {
    fireEvent.input(view.getByLabelText("Nome"), {
      target: { value: "Castolo Legend" },
    });
    fireEvent.input(view.getByLabelText("E-mail"), {
      target: { value: "castolo@the-legacy.gg" },
    });
    fireEvent.input(view.getByLabelText("Nome de Usuário"), {
      target: { value: "castolo_legend" },
    });
    fireEvent.input(view.getByLabelText("Senha"), {
      target: { value: "password123" },
    });
    fireEvent.input(view.getByLabelText("Confirmar Senha"), {
      target: { value: "password123" },
    });
    fireEvent.click(view.getByRole("checkbox"));
  }

  it("A01-17 & A12-11: vincula labels/autoComplete, desabilita OAuth com 'Em breve' e propaga ?redirect= para /login", () => {
    currentRedirectParam = "/app/federations/join/LGCY-5555";
    const view = render(<CreateUserForm />);

    assert.equal(
      (view.getByLabelText("Nome") as HTMLInputElement).autocomplete,
      "name",
    );
    assert.equal(
      (view.getByLabelText("E-mail") as HTMLInputElement).type,
      "email",
    );
    assert.equal(
      (view.getByLabelText("Nome de Usuário") as HTMLInputElement).autocomplete,
      "username",
    );
    assert.equal(
      (view.getByLabelText("Senha") as HTMLInputElement).autocomplete,
      "new-password",
    );
    assert.equal(
      (view.getByLabelText("Confirmar Senha") as HTMLInputElement).autocomplete,
      "new-password",
    );

    const discordBtn = view.getByRole("button", { name: /Discord/i });
    const googleBtn = view.getByRole("button", { name: /Google/i });
    assert.equal((discordBtn as HTMLButtonElement).disabled, true);
    assert.equal((googleBtn as HTMLButtonElement).disabled, true);
    assert.match(discordBtn.textContent ?? "", /Em breve/i);
    assert.match(googleBtn.textContent ?? "", /Em breve/i);

    const loginLink = view.getByRole("link", { name: /Entrar/i });
    assert.equal(
      loginLink.getAttribute("href"),
      "/login?redirect=%2Fapp%2Ffederations%2Fjoin%2FLGCY-5555",
    );
  });

  it("move o foco automaticamente para o checkbox de termos quando ele é o primeiro campo inválido no submit", async () => {
    const view = render(<CreateUserForm />);
    fireEvent.input(view.getByLabelText("Nome"), {
      target: { value: "Castolo Legend" },
    });
    fireEvent.input(view.getByLabelText("E-mail"), {
      target: { value: "castolo@the-legacy.gg" },
    });
    fireEvent.input(view.getByLabelText("Nome de Usuário"), {
      target: { value: "castolo_legend" },
    });
    fireEvent.input(view.getByLabelText("Senha"), {
      target: { value: "password123" },
    });
    fireEvent.input(view.getByLabelText("Confirmar Senha"), {
      target: { value: "password123" },
    });

    fireEvent.click(view.getByRole("button", { name: /Criar Conta/i }));

    const checkbox = view.getByRole("checkbox");
    await waitFor(() => {
      assert.ok(
        view.getByText(
          /Você precisa aceitar os Termos de Uso e a Política de Privacidade/i,
        ),
      );
      assert.equal(document.activeElement?.id, checkbox.id);
    });
    assert.ok(document.activeElement === checkbox);
  });

  it("A01-04: diferencia EMAIL_ALREADY_IN_USE e USERNAME_ALREADY_IN_USE renderizando banner role=alert e erro no campo", async () => {
    (authBase as { post: unknown }).post = async () => {
      throw makeAxiosError(409, {
        code: "EMAIL_ALREADY_IN_USE",
        message: "Este e-mail já está em uso.",
      });
    };

    const view = render(<CreateUserForm />);
    fillValidForm(view);
    fireEvent.click(view.getByRole("button", { name: /Criar Conta/i }));

    await waitFor(() => {
      const banner = view.getByRole("alert");
      assert.match(
        banner.textContent ?? "",
        /Já existe uma conta cadastrada com este e-mail/i,
      );
      assert.ok(view.getByText(/Este e-mail já está em uso/i));
    });
    assert.equal(
      view.getByLabelText("E-mail").getAttribute("aria-invalid"),
      "true",
    );

    // Agora testa USERNAME_ALREADY_IN_USE
    (authBase as { post: unknown }).post = async () => {
      throw makeAxiosError(409, {
        code: "USERNAME_ALREADY_IN_USE",
        message: "Nome de usuário indisponível.",
      });
    };

    fireEvent.click(view.getByRole("button", { name: /Criar Conta/i }));

    await waitFor(() => {
      const banner = view.getByRole("alert");
      assert.match(
        banner.textContent ?? "",
        /Este nome de usuário já está em uso/i,
      );
      assert.ok(view.getByText(/^Este nome de usuário já está em uso\.$/i));
    });
    assert.equal(
      view.getByLabelText("Nome de Usuário").getAttribute("aria-invalid"),
      "true",
    );

    // Agora testa VALIDATION_ERROR estruturado com details -> setError
    (authBase as { post: unknown }).post = async () => {
      throw makeAxiosError(400, {
        code: "VALIDATION_ERROR",
        message: "Dados inválidos",
        details: [
          {
            field: "name",
            code: "MIN_LENGTH",
            message: "O nome deve ter no mínimo 4 caracteres.",
          },
        ],
      });
    };

    fireEvent.click(view.getByRole("button", { name: /Criar Conta/i }));

    await waitFor(() => {
      const banner = view.getByRole("alert");
      assert.match(banner.textContent ?? "", /Revise os campos destacados/i);
      assert.ok(
        view.getByText(/O nome deve ter no mínimo 4 caracteres/i),
      );
    });
    assert.equal(
      view.getByLabelText("Nome").getAttribute("aria-invalid"),
      "true",
    );
  });

  it("A01-04 & A12-11: bloqueia duplo submit e redireciona ao destino ?redirect= de convite após cadastro", async () => {
    currentRedirectParam = "/app/federations/join/LGCY-8888";
    let postCalls = 0;
    let resolveRegister!: (value: { data: unknown }) => void;

    (authBase as { post: unknown }).post = () => {
      postCalls += 1;
      return new Promise((resolve) => {
        resolveRegister = resolve;
      });
    };

    const view = render(<CreateUserForm />);
    fillValidForm(view);

    const submitBtn = view.getByRole("button", {
      name: /Criar Conta/i,
    }) as HTMLButtonElement;
    fireEvent.click(submitBtn);

    await waitFor(() => {
      assert.equal(postCalls, 1);
      assert.equal(submitBtn.disabled, true);
      assert.match(submitBtn.textContent ?? "", /Criando conta/i);
    });

    fireEvent.click(submitBtn);
    assert.equal(postCalls, 1);

    resolveRegister({
      data: {
        accessToken: "header.payload.sig",
        user: {
          id: "u-99",
          email: "castolo@the-legacy.gg",
          name: "Castolo Legend",
          username: "castolo_legend",
          role: "USER",
        },
      },
    });

    await waitFor(() => {
      assert.deepEqual(replaceCalls, ["/app/federations/join/LGCY-8888"]);
      assert.equal(submitBtn.disabled, false);
    });
    assert.equal(routerRefreshCalls, 1);
  });
});
