import { MAX_OVR, MIN_OVR } from '@repo/contracts';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface SharedOvrSalaryTier {
  id: string;
  minOverall: number;
  maxOverall: number;
  salaryPerRound: bigint;
}

// Regra: FIN-SAL-01, SQD-OVR-01 (Premissa #10, T01-11) — cobertura contínua 1..99 sem piso fixo 40/60
export const DEFAULT_SHARED_OVR_SALARY_TIERS: readonly SharedOvrSalaryTier[] = [
  {
    id: 'ovr-tier-1',
    minOverall: 90,
    maxOverall: 99,
    salaryPerRound: 250_000n,
  },
  {
    id: 'ovr-tier-2',
    minOverall: 85,
    maxOverall: 89,
    salaryPerRound: 150_000n,
  },
  { id: 'ovr-tier-3', minOverall: 80, maxOverall: 84, salaryPerRound: 90_000n },
  { id: 'ovr-tier-4', minOverall: 75, maxOverall: 79, salaryPerRound: 45_000n },
  { id: 'ovr-tier-5', minOverall: 1, maxOverall: 74, salaryPerRound: 20_000n },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readSafeInt(
  source: Record<string, unknown>,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = source[key];
  if (
    typeof raw === 'number' &&
    Number.isSafeInteger(raw) &&
    raw >= min &&
    raw <= max
  ) {
    return raw;
  }
  return fallback;
}

function readNonNegativeBigInt(
  source: Record<string, unknown>,
  key: string,
  fallback: bigint,
): bigint {
  const raw = source[key];
  if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0) {
    return BigInt(raw);
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    return BigInt(raw.trim());
  }
  return fallback;
}

/**
 * Regra: FIN-SAL-01 — fonte única compartilhada para parsear faixas salariais por OVR.
 */
export function parseSharedOvrSalaryTiers(
  rawConfig: JsonObject | null | undefined,
): SharedOvrSalaryTier[] {
  const rawTiers = rawConfig?.['ovrSalaryTiers'];
  if (!Array.isArray(rawTiers) || rawTiers.length === 0) {
    return DEFAULT_SHARED_OVR_SALARY_TIERS.map((tier) => ({ ...tier }));
  }

  const parsed: SharedOvrSalaryTier[] = [];
  for (let index = 0; index < rawTiers.length; index += 1) {
    const item = rawTiers[index];
    if (!isRecord(item)) continue;
    const minOverall = readSafeInt(
      item,
      'minOverall',
      MIN_OVR,
      MIN_OVR,
      MAX_OVR,
    );
    const maxOverall = readSafeInt(
      item,
      'maxOverall',
      MAX_OVR,
      minOverall,
      MAX_OVR,
    );
    const salaryPerRound = readNonNegativeBigInt(
      item,
      'salaryPerRound',
      20_000n,
    );
    const id =
      typeof item['id'] === 'string' && item['id'].trim().length > 0
        ? item['id'].trim()
        : `ovr-tier-${index + 1}`;
    parsed.push({ id, minOverall, maxOverall, salaryPerRound });
  }

  return parsed.length > 0
    ? parsed
    : DEFAULT_SHARED_OVR_SALARY_TIERS.map((tier) => ({ ...tier }));
}

/**
 * Regra: FIN-SAL-01 — calcula salário por rodada pela tabela `OvrSalaryTier` configurada na federação.
 */
export function resolveSharedSalaryPerRoundByOverall(
  overall: number,
  tiers: readonly SharedOvrSalaryTier[],
): { salaryPerRound: bigint; tierLabel: string } {
  const intOvr = Math.trunc(overall);
  for (const tier of tiers) {
    if (intOvr >= tier.minOverall && intOvr <= tier.maxOverall) {
      return {
        salaryPerRound: tier.salaryPerRound >= 0n ? tier.salaryPerRound : 0n,
        tierLabel: `OVR ${tier.minOverall}–${tier.maxOverall}`,
      };
    }
  }

  const sorted = [...tiers].sort((a, b) => a.minOverall - b.minOverall);
  const fallback = sorted[0];
  if (fallback) {
    return {
      salaryPerRound:
        fallback.salaryPerRound >= 0n ? fallback.salaryPerRound : 0n,
      tierLabel: `OVR ${fallback.minOverall}–${fallback.maxOverall}`,
    };
  }
  return { salaryPerRound: 20_000n, tierLabel: 'Base' };
}
