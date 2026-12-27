/**
 * Utilitários puros de aritmética monetária inteira (BigInt, zero float)
 * e formatação monetária canônica (compacta e exata).
 * Regras: FIN-LED-03, FIN-MOE-01, A08-14, T03-05, T03-06, ADR 0008.
 */
import {
  BASIS_POINTS_DENOMINATOR_BIGINT,
  MAX_BPS,
  MAX_PERCENT,
  MAX_SAFE_MONETARY_BIGINT,
  MIN_BPS,
  MIN_PERCENT,
  MIN_SAFE_MONETARY_BIGINT,
} from "../constants";

const HALF_BASIS_POINTS_DENOMINATOR = BASIS_POINTS_DENOMINATOR_BIGINT / 2n;

/**
 * Converte percentual inteiro (`0..100`) para basis points (`0..10_000`) sem float.
 * Regra: FIN-LED-03, ADR 0008.
 */
export function percentToBps(percent: number): number {
  if (
    typeof percent !== "number" ||
    !Number.isInteger(percent) ||
    percent < MIN_PERCENT ||
    percent > MAX_PERCENT
  ) {
    throw new RangeError(
      `Percentual inválido (${String(percent)}): informe um inteiro entre ${MIN_PERCENT} e ${MAX_PERCENT}.`,
    );
  }
  return percent * 100;
}

/**
 * Aplica percentual em basis points (`0..10_000` ou inteiro >= 0) em BigInt
 * com arredondamento simétrico `half_up`, espelhando `Money.applyBasisPoints(bps, 'half_up')`.
 * Regra: FIN-LED-03, T03-05, ADR 0008.
 */
export function applyBasisPointsHalfUp(amount: bigint, bps: number): bigint {
  if (typeof bps !== "number" || !Number.isSafeInteger(bps) || bps < MIN_BPS) {
    throw new RangeError(
      `Basis points inválido (${String(bps)}): informe um inteiro seguro >= ${MIN_BPS}.`,
    );
  }

  const product = amount * BigInt(bps);
  if (product === 0n) {
    return 0n;
  }

  if (product > 0n) {
    return (
      (product + HALF_BASIS_POINTS_DENOMINATOR) / BASIS_POINTS_DENOMINATOR_BIGINT
    );
  }

  return -(
    (-product + HALF_BASIS_POINTS_DENOMINATOR) /
    BASIS_POINTS_DENOMINATOR_BIGINT
  );
}

/**
 * Valida basis points no intervalo canônico `0..10_000`.
 */
export function isValidBasisPoints(bps: number): boolean {
  return Number.isInteger(bps) && bps >= MIN_BPS && bps <= MAX_BPS;
}

/**
 * Aplica percentual inteiro `0..100` sobre valor `bigint` usando `half_up`.
 */
export function applyPercentHalfUp(amount: bigint, percent: number): bigint {
  return applyBasisPointsHalfUp(amount, percentToBps(percent));
}

/**
 * Versão conveniente para simuladores com valores inteiros seguros (`number`),
 * executando internamente em `BigInt` (`half_up`) sem usar aritmética float.
 * Regra: FIN-LED-03, T03-05.
 */
export function applyPercentHalfUpNumber(
  amount: number,
  percent: number,
): number {
  if (typeof amount !== "number" || !Number.isSafeInteger(amount)) {
    throw new RangeError(
      `Valor monetário inválido (${String(amount)}): informe um inteiro seguro.`,
    );
  }
  const result = applyPercentHalfUp(BigInt(amount), percent);
  if (result < MIN_SAFE_MONETARY_BIGINT || result > MAX_SAFE_MONETARY_BIGINT) {
    throw new RangeError(
      `Resultado monetário ${result.toString()} excede Number.MAX_SAFE_INTEGER.`,
    );
  }
  return Number(result);
}

function toTruncatedBigInt(amount: number | bigint): bigint {
  if (typeof amount === "bigint") {
    return amount;
  }
  if (!Number.isFinite(amount)) {
    return 0n;
  }
  return BigInt(Math.trunc(amount));
}

function formatBigIntPtBr(absValue: bigint): string {
  const digits = absValue.toString();
  let result = "";
  let count = 0;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    if (count > 0 && count % 3 === 0) {
      result = `.${result}`;
    }
    result = `${digits[i]}${result}`;
    count += 1;
  }
  return result;
}

function formatTenthsPtBr(tenths: bigint): string {
  const whole = tenths / 10n;
  const frac = tenths % 10n;
  if (frac === 0n) {
    return whole.toString();
  }
  return `${whole.toString()},${frac.toString()}`;
}

/**
 * Formata valor monetário inteiro completo com separador de milhar pt-BR e símbolo dinâmico.
 * Ex.: `10_500_000, "€"` -> `"€ 10.500.000"`, `-500_000, "R$"` -> `"-R$ 500.000"`.
 * Regra: FIN-MOE-01, T03-06.
 */
export function formatExactCurrency(
  amount: number | bigint,
  symbol = "€",
): string {
  const cleanSymbol = symbol.trim() || "€";
  const value = toTruncatedBigInt(amount);
  const abs = value < 0n ? -value : value;
  const sign = value < 0n ? "-" : "";
  return `${sign}${cleanSymbol} ${formatBigIntPtBr(abs)}`;
}

/**
 * Formata valor monetário de forma compacta (`B`, `M`, `K`) em aritmética `BigInt` (`half_up`),
 * promovendo corretamente em `999_500 -> 1M` e `999_950_000 -> 1B` (nunca gerando `1000K` ou `1000M`).
 * Regra: FIN-MOE-01, A08-14, T03-06, A16-14.
 */
export function formatCompactCurrency(
  amount: number | bigint,
  symbol = "€",
): string {
  const cleanSymbol = symbol.trim() || "€";
  const value = toTruncatedBigInt(amount);
  const abs = value < 0n ? -value : value;
  const sign = value < 0n ? "-" : "";

  if (abs >= 999_950_000n) {
    const tenths = (abs * 10n + 500_000_000n) / 1_000_000_000n;
    return `${sign}${cleanSymbol} ${formatTenthsPtBr(tenths)}B`;
  }

  if (abs >= 999_500n) {
    const tenths = (abs * 10n + 500_000n) / 1_000_000n;
    return `${sign}${cleanSymbol} ${formatTenthsPtBr(tenths)}M`;
  }

  if (abs >= 10_000n) {
    const thousands = (abs + 500n) / 1_000n;
    return `${sign}${cleanSymbol} ${thousands.toString()}K`;
  }

  if (abs >= 1_000n) {
    const tenths = (abs * 10n + 500n) / 1_000n;
    return `${sign}${cleanSymbol} ${formatTenthsPtBr(tenths)}K`;
  }

  return `${sign}${cleanSymbol} ${abs.toString()}`;
}
