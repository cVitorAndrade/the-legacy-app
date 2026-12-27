import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import {
  createUserFormSchema,
  loginFormSchema,
  mapLoginError,
  mapRegisterError,
} from "./auth-form-errors";

function makeAxiosError(options: {
  status?: number;
  data?: unknown;
  code?: string;
  message?: string;
}): AxiosError {
  const headers = new AxiosHeaders();
  const hasResponse = typeof options.status === "number";
  return new AxiosError(
    options.message ?? (hasResponse ? `HTTP ${options.status}` : "Network Error"),
    options.code ?? (hasResponse ? "ERR_BAD_REQUEST" : "ERR_NETWORK"),
    { headers },
    undefined,
    hasResponse
      ? {
          status: options.status as number,
          statusText: "ERR",
          headers,
          config: { headers },
          data: options.data ?? {},
        }
      : undefined,
  );
}

describe("auth-form-errors schemas (fonte-unica-de-regras)", () => {
  it("loginFormSchema aplica limites exatos de e-mail e senha alinhados ao LocalLoginRequestDto", () => {
    const valid = loginFormSchema.safeParse({
      email: "  castolo@the-legacy.gg  ",
      password: "a".repeat(8),
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.email, "castolo@the-legacy.gg");
    }

    assert.equal(
      loginFormSchema.safeParse({
        email: "castolo@the-legacy.gg",
        password: "a".repeat(64),
      }).success,
      true,
    );
    assert.equal(
      loginFormSchema.safeParse({
        email: "castolo@the-legacy.gg",
        password: "a".repeat(7),
      }).success,
      false,
    );
    assert.equal(
      loginFormSchema.safeParse({
        email: "castolo@the-legacy.gg",
        password: "a".repeat(65),
      }).success,
      false,
    );

    const email254 = `${"a".repeat(240)}@the-legacy.gg`;
    assert.equal(email254.length, 254);
    assert.equal(
      loginFormSchema.safeParse({ email: email254, password: "password123" })
        .success,
      true,
    );
    assert.equal(
      loginFormSchema.safeParse({
        email: `x${email254}`,
        password: "password123",
      }).success,
      false,
    );
  });

  it("createUserFormSchema valida limites exatos de nome, username (regex), e-mail, senha e aceite de termos", () => {
    const baseValid = {
      name: "Castolo",
      email: "castolo@the-legacy.gg",
      username: "castolo_99.ok-1",
      password: "password123",
      matchPassword: "password123",
      acceptedTermsAndPrivacyPolicy: true,
    };

    assert.equal(createUserFormSchema.safeParse(baseValid).success, true);
    assert.equal(
      createUserFormSchema.safeParse({ ...baseValid, name: "   abc   " })
        .success,
      false,
    );
    assert.equal(
      createUserFormSchema.safeParse({ ...baseValid, name: "a".repeat(100) })
        .success,
      true,
    );
    assert.equal(
      createUserFormSchema.safeParse({ ...baseValid, name: "a".repeat(101) })
        .success,
      false,
    );
    assert.equal(
      createUserFormSchema.safeParse({ ...baseValid, username: "abc" }).success,
      false,
    );
    assert.equal(
      createUserFormSchema.safeParse({
        ...baseValid,
        username: "castolo legend",
      }).success,
      false,
    );
    assert.equal(
      createUserFormSchema.safeParse({
        ...baseValid,
        matchPassword: "different123",
      }).success,
      false,
    );
    assert.equal(
      createUserFormSchema.safeParse({
        ...baseValid,
        acceptedTermsAndPrivacyPolicy: false,
      }).success,
      false,
    );
  });
});

describe("mapLoginError (A01-04, IDN-AUT-01)", () => {
  it("IDN-AUT-01: mapeia INVALID_CREDENTIALS e USER_INACTIVE para a mesma mensagem neutra sem expor qual campo falhou", () => {
    const invalidCreds = mapLoginError(
      makeAxiosError({
        status: 401,
        data: { code: "INVALID_CREDENTIALS", message: "Credenciais inválidas." },
      }),
    );
    const inactiveUser = mapLoginError(
      makeAxiosError({
        status: 401,
        data: { code: "USER_INACTIVE", message: "Usuário inativo." },
      }),
    );

    assert.equal(invalidCreds.bannerMessage, "E-mail ou senha incorretos.");
    assert.deepEqual(invalidCreds.fieldErrors, {});
    assert.deepEqual(inactiveUser, invalidCreds);
  });

  it("mapeia VALIDATION_ERROR estruturado para fieldErrors ignorando campos desconhecidos", () => {
    const mapped = mapLoginError(
      makeAxiosError({
        status: 400,
        data: {
          code: "VALIDATION_ERROR",
          details: [
            {
              field: "email",
              code: "IS_EMAIL",
              message: "Endereço de e-mail inválido.",
            },
            {
              field: "password",
              code: "MIN_LENGTH",
              message: "A senha deve ter no mínimo 8 caracteres.",
            },
            {
              field: "unexpectedField",
              code: "WHITELIST_VALIDATION",
              message: "Campo não permitido.",
            },
          ],
        },
      }),
    );

    assert.equal(
      mapped.bannerMessage,
      "Revise os campos destacados antes de continuar.",
    );
    assert.deepEqual(mapped.fieldErrors, {
      email: "Endereço de e-mail inválido.",
      password: "A senha deve ter no mínimo 8 caracteres.",
    });

    const emptyDetails = mapLoginError(
      makeAxiosError({
        status: 400,
        data: { code: "VALIDATION_ERROR", details: [] },
      }),
    );
    assert.equal(
      emptyDetails.bannerMessage,
      "Não foi possível validar os dados informados. Revise o formulário e tente novamente.",
    );
    assert.deepEqual(emptyDetails.fieldErrors, {});
  });

  it("mapeia RATE_LIMIT_EXCEEDED, timeout, erro de rede e oculta detalhes internos em 500/erro não-Axios", () => {
    const rateLimited = mapLoginError(
      makeAxiosError({ status: 429, data: { code: "RATE_LIMIT_EXCEEDED" } }),
    );
    assert.match(rateLimited.bannerMessage, /Muitas tentativas/);

    const timedOut = mapLoginError(makeAxiosError({ code: "ECONNABORTED" }));
    assert.match(timedOut.bannerMessage, /demorou mais que o esperado/);

    const offline = mapLoginError(makeAxiosError({ code: "ERR_NETWORK" }));
    assert.match(offline.bannerMessage, /Não foi possível conectar ao servidor/);

    const internalError = mapLoginError(
      makeAxiosError({
        status: 500,
        data: {
          code: "INTERNAL_SERVER_ERROR",
          message: "PrismaClientKnownRequestError: relation users does not exist",
        },
      }),
    );
    assert.doesNotMatch(internalError.bannerMessage, /Prisma|users/);

    const nonAxios = mapLoginError(new Error("raw internal stack secret"));
    assert.doesNotMatch(nonAxios.bannerMessage, /raw internal stack secret/);
  });
});

describe("mapRegisterError (A01-04)", () => {
  it("diferencia EMAIL_ALREADY_IN_USE e USERNAME_ALREADY_IN_USE apontando o campo específico", () => {
    const duplicateEmail = mapRegisterError(
      makeAxiosError({
        status: 409,
        data: { code: "EMAIL_ALREADY_IN_USE" },
      }),
    );
    assert.equal(
      duplicateEmail.fieldErrors.email,
      "Este e-mail já está em uso.",
    );
    assert.equal(duplicateEmail.fieldErrors.username, undefined);

    const duplicateUsername = mapRegisterError(
      makeAxiosError({
        status: 409,
        data: { code: "USERNAME_ALREADY_IN_USE" },
      }),
    );
    assert.equal(
      duplicateUsername.fieldErrors.username,
      "Este nome de usuário já está em uso.",
    );
    assert.equal(duplicateUsername.fieldErrors.email, undefined);
  });

  it("mapeia VALIDATION_ERROR preservando o primeiro erro por campo e trata timeout/500 com segurança", () => {
    const validation = mapRegisterError(
      makeAxiosError({
        status: 400,
        data: {
          code: "VALIDATION_ERROR",
          details: [
            { field: "username", code: "MATCHES", message: "Formato inválido." },
            { field: "username", code: "MIN_LENGTH", message: "Curto demais." },
            { field: "name", code: "MIN_LENGTH", message: "Nome curto." },
          ],
        },
      }),
    );
    assert.deepEqual(validation.fieldErrors, {
      username: "Formato inválido.",
      name: "Nome curto.",
    });

    const timeout = mapRegisterError(makeAxiosError({ code: "ETIMEDOUT" }));
    assert.match(timeout.bannerMessage, /demorou mais que o esperado/);

    const serverErr = mapRegisterError(
      makeAxiosError({
        status: 500,
        data: { code: "INTERNAL_SERVER_ERROR", message: "SQL detail leak" },
      }),
    );
    assert.doesNotMatch(serverErr.bannerMessage, /SQL detail leak/);
  });
});
