/**
 * Contratos de erro estáveis na borda HTTP/WebSocket (ADR 0008, Premissa #30).
 */

export interface ValidationErrorDetail {
  field: string;
  code: string;
  message: string;
}

export const API_ERROR_CODES = [
  // Borda HTTP & infraestrutura
  "BAD_REQUEST",
  "VALIDATION_ERROR",
  "INVALID_JSON_BODY",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "ROUTE_NOT_FOUND",
  "METHOD_NOT_ALLOWED",
  "CONFLICT",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "UNPROCESSABLE_ENTITY",
  "RATE_LIMIT_EXCEEDED",
  "INTERNAL_SERVER_ERROR",

  // Identidade & Autenticação (IDN-*)
  "INVALID_CREDENTIALS",
  "INVALID_ACCESS_TOKEN",
  "INVALID_REFRESH_TOKEN",
  "REFRESH_TOKEN_REUSED",
  "EMAIL_ALREADY_IN_USE",
  "USERNAME_ALREADY_IN_USE",
  "IDENTITY_ALREADY_IN_USE",
  "USER_NOT_FOUND",

  // Multi-tenant & Federação (PLT-TEN-*, FED-*)
  "FEDERATION_NOT_FOUND",
  "INSUFFICIENT_FEDERATION_ROLE",
  "FEDERATION_SLUG_ALREADY_IN_USE",
  "FEDERATION_FULL",
  "ALREADY_FEDERATION_MEMBER",
  "ALREADY_HAS_STAFF_ROLE",
  "ALREADY_HAS_CLUB",
  "MEMBER_HAS_NO_CLUB",
  "INVITE_NOT_FOUND",
  "INVITE_EXPIRED",
  "INVITE_REVOKED",
  "INVITE_EXHAUSTED",
  "CLUB_OCCUPIED",

  // Finanças & Ledger (FIN-*)
  "INVALID_AMOUNT",
  "MONETARY_RANGE_OVERFLOW",
  "INSUFFICIENT_BALANCE",
  "IDEMPOTENCY_KEY_CONFLICT",
  "CLUB_ECONOMY_FROZEN",
  "REVERSAL_NOT_ALLOWED",
  "ENTRY_ALREADY_REVERSED",

  // Option File & Jogadores (OPT-*, SQD-*)
  "OPT_FILE_TOO_LARGE",
  "OPT_INVALID_FORMAT",
  "OPT_CHECKSUM_MISMATCH",
  "OPT_SNAPSHOT_NOT_FOUND",
  "OPT_BINARY_NOT_FOUND",
  "SQUAD_LIMIT_EXCEEDED",
  "INVALID_SHIRT_NUMBER",
  "CORRUPTED_PLAYER_DATA",

  // Draft & Leilão (DRF-*, AUC-*)
  "DRAFT_RULE_VIOLATION",
  "DRAFT_NOT_ACTIVE",
  "AUCTION_NOT_ACTIVE",
  "BID_TOO_LOW",
  "CONCURRENCY_CONFLICT",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErrorEnvelope {
  statusCode: number;
  error: string;
  code: ApiErrorCode | (string & {});
  message: string;
  correlationId?: string;
  details?: ValidationErrorDetail[] | Record<string, unknown>;
}
