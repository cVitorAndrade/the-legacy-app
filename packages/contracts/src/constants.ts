/**
 * Constantes e limites canônicos da plataforma THE LEGACY.
 * Fonte única de verdade (ADR 0008).
 */

// Regra: SQD-ELE-01, SQD-ELE-02, SQD-OVR-01 (Premissa #10 — faixa completa 1..99)
export const MIN_SQUAD_SIZE = 11;
export const MAX_SQUAD_SIZE = 32;
export const STARTERS_COUNT = 11;
export const OPT_SLOT_MIN = 0;
export const OPT_SLOT_MAX = 31;
export const SHIRT_NUMBER_MIN = 1;
export const SHIRT_NUMBER_MAX = 99;
export const MIN_OVR = 1;
export const MAX_OVR = 99;

// Regra: CMP-DIV-01, CMP-FMT-01
export const MIN_CLUBS = 2;
export const MAX_CLUBS = 140;
export const MIN_CLUBS_PER_LEAGUE = 2;
export const MAX_CLUBS_PER_LEAGUE = 32;
export const MAX_DIVISIONS = 5;
export const MAX_CUPS = 10;
export const MAX_LEAGUE_ROUNDS = 62;

// Regra: FIN-LED-03, FIN-MOE-01 (zero float, inteiros seguros)
export const MIN_MONETARY_AMOUNT = 0n;
export const MIN_POSITIVE_MONETARY_AMOUNT = 1n;
export const MAX_MONETARY_ENTRY_AMOUNT = 1_000_000_000_000n;
export const MAX_MONETARY_ENTRY_AMOUNT_NUMBER = 1_000_000_000_000;
export const MAX_SAFE_MONETARY_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
export const MIN_SAFE_MONETARY_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);
export const BASIS_POINTS_DENOMINATOR = 10_000;
export const BASIS_POINTS_DENOMINATOR_BIGINT = 10_000n;
export const MIN_PERCENT = 0;
export const MAX_PERCENT = 100;
export const MIN_BPS = 0;
export const MAX_BPS = 10_000;

// Regra: OPT-VAL-01 (A03-17)
export const OPT_PAYLOAD_LENGTH = 1_191_936; // 0x123000
export const OPT_MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Regra: PLT-TIM-01
export const DEFAULT_FEDERATION_TIMEZONE = "America/Sao_Paulo";

// Regra: FIN-LED-03 / contratos financeiros de borda (A15-17)
export const FINANCE_MIN_DESCRIPTION_LENGTH = 4;
export const FINANCE_MAX_DESCRIPTION_LENGTH = 240;
export const FINANCE_MAX_CAUSE_REF_LENGTH = 120;
export const FINANCE_MAX_COUNTERPARTY_LABEL_LENGTH = 120;
export const FINANCE_MIN_IDEMPOTENCY_KEY_LENGTH = 4;
export const FINANCE_MAX_IDEMPOTENCY_KEY_LENGTH = 160;
export const FINANCE_MIN_ROUND_NUMBER = 1;
export const FINANCE_MAX_ROUND_NUMBER = 100;
export const FINANCE_MIN_LEDGER_PAGE_LIMIT = 1;
export const FINANCE_MAX_LEDGER_PAGE_LIMIT = 200;
export const FINANCE_DEFAULT_LEDGER_PAGE_LIMIT = 100;
export const FINANCE_MAX_LEDGER_SEARCH_LENGTH = 100;
export const FINANCE_MIN_POSITIVE_LEDGER_AMOUNT = 1;
