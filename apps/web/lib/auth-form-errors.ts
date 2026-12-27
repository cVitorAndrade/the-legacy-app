import { isAxiosError } from "axios";
import { z } from "zod";

export interface ApiValidationErrorDetail {
  field: string;
  code: string;
  message: string;
}

export interface ApiErrorEnvelope {
  statusCode?: number;
  error?: string;
  code?: string;
  message?: string;
  correlationId?: string;
  details?: ApiValidationErrorDetail[];
}

export interface MappedAuthFormError<TField extends string> {
  bannerMessage: string;
  fieldErrors: Partial<Record<TField, string>>;
}

// TODO(fonte-unica): espelha limites de apps/api/src/modules/auth/infrastructure/http/dtos/local-login-request.dto.ts e local-register-request.dto.ts até a criação de @repo/contracts (Bloco 2A)
export const AUTH_EMAIL_MAX_LENGTH = 254;
export const AUTH_PASSWORD_MIN_LENGTH = 8;
export const AUTH_PASSWORD_MAX_LENGTH = 64;
export const AUTH_NAME_MIN_LENGTH = 4;
export const AUTH_NAME_MAX_LENGTH = 100;
export const AUTH_USERNAME_MIN_LENGTH = 4;
export const AUTH_USERNAME_MAX_LENGTH = 64;
// TODO(fonte-unica): espelha regex de LocalRegisterRequestDto.username em apps/api/src/modules/auth/infrastructure/http/dtos/local-register-request.dto.ts até @repo/contracts (Bloco 2A)
export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

export const loginFormSchema = z.object({
  email: z
    .string("O e-mail é obrigatório.")
    .trim()
    .min(1, "O e-mail não pode estar vazio.")
    .max(
      AUTH_EMAIL_MAX_LENGTH,
      `O e-mail deve ter no máximo ${AUTH_EMAIL_MAX_LENGTH} caracteres.`,
    )
    .pipe(z.email("Endereço de e-mail inválido.")),
  password: z
    .string("A senha é obrigatória.")
    .min(
      AUTH_PASSWORD_MIN_LENGTH,
      `A senha deve ter no mínimo ${AUTH_PASSWORD_MIN_LENGTH} caracteres.`,
    )
    .max(
      AUTH_PASSWORD_MAX_LENGTH,
      `A senha deve ter no máximo ${AUTH_PASSWORD_MAX_LENGTH} caracteres.`,
    ),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type LoginFormField = keyof LoginFormValues;

export const createUserFormSchema = z
  .object({
    name: z
      .string("O nome é obrigatório.")
      .trim()
      .min(
        AUTH_NAME_MIN_LENGTH,
        `O nome deve ter no mínimo ${AUTH_NAME_MIN_LENGTH} caracteres.`,
      )
      .max(
        AUTH_NAME_MAX_LENGTH,
        `O nome deve ter no máximo ${AUTH_NAME_MAX_LENGTH} caracteres.`,
      ),
    email: z
      .string("O e-mail é obrigatório.")
      .trim()
      .min(1, "O e-mail não pode estar vazio.")
      .max(
        AUTH_EMAIL_MAX_LENGTH,
        `O e-mail deve ter no máximo ${AUTH_EMAIL_MAX_LENGTH} caracteres.`,
      )
      .pipe(z.email("Endereço de e-mail inválido.")),
    username: z
      .string("O nome de usuário é obrigatório.")
      .trim()
      .min(
        AUTH_USERNAME_MIN_LENGTH,
        `O nome de usuário deve ter no mínimo ${AUTH_USERNAME_MIN_LENGTH} caracteres.`,
      )
      .max(
        AUTH_USERNAME_MAX_LENGTH,
        `O nome de usuário deve ter no máximo ${AUTH_USERNAME_MAX_LENGTH} caracteres.`,
      )
      .regex(
        USERNAME_PATTERN,
        "O nome de usuário deve conter apenas letras, números, ponto, hífen ou sublinhado.",
      ),
    password: z
      .string("A senha é obrigatória.")
      .min(
        AUTH_PASSWORD_MIN_LENGTH,
        `A senha deve ter no mínimo ${AUTH_PASSWORD_MIN_LENGTH} caracteres.`,
      )
      .max(
        AUTH_PASSWORD_MAX_LENGTH,
        `A senha deve ter no máximo ${AUTH_PASSWORD_MAX_LENGTH} caracteres.`,
      ),
    matchPassword: z
      .string("A confirmação de senha é obrigatória.")
      .min(1, "A confirmação de senha não pode estar vazia."),
    acceptedTermsAndPrivacyPolicy: z.boolean().refine((val) => val === true, {
      error:
        "Você precisa aceitar os Termos de Uso e a Política de Privacidade.",
    }),
  })
  .refine((data) => data.password === data.matchPassword, {
    message: "As senhas não coincidem.",
    path: ["matchPassword"],
  });

export type CreateUserFormValues = z.infer<typeof createUserFormSchema>;
export type RegisterServerField = "name" | "email" | "username" | "password";

const LOGIN_ALLOWED_FIELDS: ReadonlySet<LoginFormField> = new Set([
  "email",
  "password",
]);

const REGISTER_ALLOWED_FIELDS: ReadonlySet<RegisterServerField> = new Set([
  "name",
  "email",
  "username",
  "password",
]);

const GENERIC_VALIDATION_MESSAGE =
  "Não foi possível validar os dados informados. Revise o formulário e tente novamente.";

function extractApiErrorEnvelope(data: unknown): ApiErrorEnvelope | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return null;
  }
  return data as ApiErrorEnvelope;
}

function extractFieldErrors<TField extends string>(
  details: unknown,
  allowedFields: ReadonlySet<TField>,
): Partial<Record<TField, string>> {
  const fieldErrors: Partial<Record<TField, string>> = {};
  if (!Array.isArray(details)) {
    return fieldErrors;
  }

  for (const item of details) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const detail = item as Partial<ApiValidationErrorDetail>;
    if (
      typeof detail.field !== "string" ||
      typeof detail.message !== "string"
    ) {
      continue;
    }

    const field = detail.field as TField;
    const message = detail.message.trim();
    if (
      allowedFields.has(field) &&
      message.length > 0 &&
      fieldErrors[field] === undefined
    ) {
      fieldErrors[field] = message;
    }
  }

  return fieldErrors;
}

function mapNetworkOrTimeoutError(error: unknown): string | null {
  if (!isAxiosError(error)) {
    return null;
  }

  if (error.response) {
    return null;
  }

  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return "A conexão demorou mais que o esperado. Verifique sua internet e tente novamente.";
  }

  return "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";
}

export function mapLoginError(
  error: unknown,
): MappedAuthFormError<LoginFormField> {
  const networkMessage = mapNetworkOrTimeoutError(error);
  if (networkMessage) {
    return { bannerMessage: networkMessage, fieldErrors: {} };
  }

  if (!isAxiosError(error) || !error.response) {
    return {
      bannerMessage:
        "Ocorreu um erro inesperado ao acessar sua conta. Tente novamente.",
      fieldErrors: {},
    };
  }

  const envelope = extractApiErrorEnvelope(error.response.data);
  const code = typeof envelope?.code === "string" ? envelope.code : undefined;
  const status = error.response.status;

  // Regra: IDN-AUT-01 — mensagem única sem revelar se o e-mail existe ou se a conta está inativa
  if (
    code === "INVALID_CREDENTIALS" ||
    code === "USER_INACTIVE" ||
    status === 401
  ) {
    return {
      bannerMessage: "E-mail ou senha incorretos.",
      fieldErrors: {},
    };
  }

  if (code === "RATE_LIMIT_EXCEEDED" || status === 429) {
    return {
      bannerMessage:
        "Muitas tentativas de acesso. Aguarde alguns instantes e tente novamente.",
      fieldErrors: {},
    };
  }

  if (code === "VALIDATION_ERROR") {
    const fieldErrors = extractFieldErrors(
      envelope?.details,
      LOGIN_ALLOWED_FIELDS,
    );
    const hasFieldErrors = Object.keys(fieldErrors).length > 0;
    return {
      bannerMessage: hasFieldErrors
        ? "Revise os campos destacados antes de continuar."
        : GENERIC_VALIDATION_MESSAGE,
      fieldErrors,
    };
  }

  if (code === "INVALID_JSON_BODY" || code === "BAD_REQUEST") {
    return {
      bannerMessage: GENERIC_VALIDATION_MESSAGE,
      fieldErrors: {},
    };
  }

  return {
    bannerMessage:
      "Não foi possível acessar sua conta no momento. Tente novamente em instantes.",
    fieldErrors: {},
  };
}

export function mapRegisterError(
  error: unknown,
): MappedAuthFormError<RegisterServerField> {
  const networkMessage = mapNetworkOrTimeoutError(error);
  if (networkMessage) {
    return { bannerMessage: networkMessage, fieldErrors: {} };
  }

  if (!isAxiosError(error) || !error.response) {
    return {
      bannerMessage:
        "Ocorreu um erro inesperado ao criar sua conta. Tente novamente.",
      fieldErrors: {},
    };
  }

  const envelope = extractApiErrorEnvelope(error.response.data);
  const code = typeof envelope?.code === "string" ? envelope.code : undefined;
  const status = error.response.status;

  if (code === "EMAIL_ALREADY_IN_USE") {
    return {
      bannerMessage: "Já existe uma conta cadastrada com este e-mail.",
      fieldErrors: {
        email: "Este e-mail já está em uso.",
      },
    };
  }

  if (code === "USERNAME_ALREADY_IN_USE") {
    return {
      bannerMessage: "Este nome de usuário já está em uso. Escolha outro.",
      fieldErrors: {
        username: "Este nome de usuário já está em uso.",
      },
    };
  }

  if (
    code === "IDENTITY_ALREADY_IN_USE" ||
    code === "PROVIDER_ALREADY_LINKED" ||
    status === 409
  ) {
    return {
      bannerMessage: "Já existe uma conta cadastrada com estes dados.",
      fieldErrors: {},
    };
  }

  if (code === "RATE_LIMIT_EXCEEDED" || status === 429) {
    return {
      bannerMessage:
        "Muitas tentativas de cadastro. Aguarde alguns instantes e tente novamente.",
      fieldErrors: {},
    };
  }

  if (code === "VALIDATION_ERROR") {
    const fieldErrors = extractFieldErrors(
      envelope?.details,
      REGISTER_ALLOWED_FIELDS,
    );
    const hasFieldErrors = Object.keys(fieldErrors).length > 0;
    return {
      bannerMessage: hasFieldErrors
        ? "Revise os campos destacados antes de continuar."
        : GENERIC_VALIDATION_MESSAGE,
      fieldErrors,
    };
  }

  if (code === "INVALID_JSON_BODY" || code === "BAD_REQUEST") {
    return {
      bannerMessage: GENERIC_VALIDATION_MESSAGE,
      fieldErrors: {},
    };
  }

  return {
    bannerMessage:
      "Não foi possível criar sua conta no momento. Tente novamente em instantes.",
    fieldErrors: {},
  };
}
