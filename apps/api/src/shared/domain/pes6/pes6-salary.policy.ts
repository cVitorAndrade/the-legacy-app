import { MAX_OVR, MIN_OVR } from '@repo/contracts';
import { JsonObject } from 'src/shared/domain/types/json.type';

export interface SharedOvrSalaryTier {
  id: string;
  minOverall: number;
  maxOverall: number;
  salaryPerRound: bigint;
}

export interface SharedOvrReferenceValueTier {
  id: string;
  minOverall: number;
  maxOverall: number;
  referenceValue: bigint;
}

export interface ContractSalaryResolution {
  /** Salário vigente cobrado durante a temporada atual (`club_players.salary` ou fallback da tabela quando 0n). */
  readonly contractSalaryPerRound: bigint;
  /** Faixa correspondente ao salário vigente do contrato atual. */
  readonly contractTierLabel: string;
  /** Salário projetado para a próxima temporada com base no OVR atual na tabela OvrSalaryTier. */
  readonly projectedNextSeasonSalary: bigint;
  /** Faixa salarial projetada para a próxima temporada com base no OVR atual. */
  readonly projectedTierLabel: string;
  /** Indica se o OVR atual já projeta alteração salarial na renovação da próxima temporada. */
  readonly hasRenewalSalaryChange: boolean;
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

function formatOverallTierLabel(
  minOverall: number,
  maxOverall: number,
): string {
  return `OVR ${minOverall}–${maxOverall}`;
}

function distanceToOverallRange(
  overall: number,
  minOverall: number,
  maxOverall: number,
): number {
  if (overall >= minOverall && overall <= maxOverall) {
    return 0;
  }
  return overall < minOverall ? minOverall - overall : overall - maxOverall;
}

/**
 * Regra: FIN-SAL-01, SQD-OVR-01 — fonte única compartilhada para parsear faixas salariais por OVR (escala 1..99).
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
 * Regra: FIN-SAL-01, SQD-OVR-01 — calcula salário por rodada pela tabela `OvrSalaryTier` configurada na federação.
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
        tierLabel: formatOverallTierLabel(tier.minOverall, tier.maxOverall),
      };
    }
  }

  const sorted = [...tiers].sort((a, b) => a.minOverall - b.minOverall);
  const fallback = sorted[0];
  if (fallback) {
    return {
      salaryPerRound:
        fallback.salaryPerRound >= 0n ? fallback.salaryPerRound : 0n,
      tierLabel: formatOverallTierLabel(
        fallback.minOverall,
        fallback.maxOverall,
      ),
    };
  }
  return { salaryPerRound: 20_000n, tierLabel: 'Base' };
}

/**
 * Regra: FIN-SAL-01 (T03-02) — separa estritamente o contrato salarial vigente na temporada
 * (`club_players.salary`) da projeção de renovação para a próxima temporada pelo OVR atual.
 * Preserva contrato gratuito (`0n`) quando a tabela configurada possui faixa legítima com `salaryPerRound === 0n`.
 */
export function resolveContractSalaryAndRenewalProjection(params: {
  overall: number;
  currentContractSalary: bigint | null;
  tiers: readonly SharedOvrSalaryTier[];
}): ContractSalaryResolution {
  const intOvr = Math.trunc(params.overall);
  const projected = resolveSharedSalaryPerRoundByOverall(intOvr, params.tiers);
  const hasLegitimateZeroTier = params.tiers.some(
    (tier) => tier.salaryPerRound === 0n,
  );
  const effectiveContractSalary: bigint =
    params.currentContractSalary === null ||
    params.currentContractSalary < 0n ||
    (params.currentContractSalary === 0n && !hasLegitimateZeroTier)
      ? projected.salaryPerRound
      : params.currentContractSalary;

  if (effectiveContractSalary === projected.salaryPerRound) {
    return {
      contractSalaryPerRound: effectiveContractSalary,
      contractTierLabel: projected.tierLabel,
      projectedNextSeasonSalary: projected.salaryPerRound,
      projectedTierLabel: projected.tierLabel,
      hasRenewalSalaryChange: false,
    };
  }

  const matchingTiers = params.tiers.filter(
    (tier) =>
      (tier.salaryPerRound >= 0n ? tier.salaryPerRound : 0n) ===
      effectiveContractSalary,
  );

  let contractTierLabel = 'Contrato vigente';
  if (matchingTiers.length > 0) {
    const closest = [...matchingTiers].sort((a, b) => {
      const distA = distanceToOverallRange(intOvr, a.minOverall, a.maxOverall);
      const distB = distanceToOverallRange(intOvr, b.minOverall, b.maxOverall);
      if (distA !== distB) return distA - distB;
      return b.minOverall - a.minOverall;
    })[0];
    if (closest) {
      contractTierLabel = formatOverallTierLabel(
        closest.minOverall,
        closest.maxOverall,
      );
    }
  }

  return {
    contractSalaryPerRound: effectiveContractSalary,
    contractTierLabel,
    projectedNextSeasonSalary: projected.salaryPerRound,
    projectedTierLabel: projected.tierLabel,
    hasRenewalSalaryChange: true,
  };
}

/**
 * Regra: FIN-VAL-01, SQD-OVR-01 (A15-05) — parseia a tabela opcional `ovrReferenceValueTiers` (1..99, valor > 0).
 * Nunca fabrica tabela hardcoded quando ausente ou desativada.
 */
export function parseSharedOvrReferenceValueTiers(
  rawConfig: JsonObject | null | undefined,
): SharedOvrReferenceValueTier[] {
  const rawTiers = rawConfig?.['ovrReferenceValueTiers'];
  if (!Array.isArray(rawTiers) || rawTiers.length === 0) {
    return [];
  }

  const parsed: SharedOvrReferenceValueTier[] = [];
  for (let index = 0; index < rawTiers.length; index += 1) {
    const item = rawTiers[index];
    if (!isRecord(item)) continue;

    const rawMin = item['minOverall'];
    const rawMax = item['maxOverall'];
    if (
      typeof rawMin !== 'number' ||
      !Number.isSafeInteger(rawMin) ||
      rawMin < MIN_OVR ||
      rawMin > MAX_OVR ||
      typeof rawMax !== 'number' ||
      !Number.isSafeInteger(rawMax) ||
      rawMax < rawMin ||
      rawMax > MAX_OVR
    ) {
      continue;
    }

    const referenceValue = readNonNegativeBigInt(item, 'referenceValue', 0n);
    if (referenceValue <= 0n) {
      continue;
    }

    const id =
      typeof item['id'] === 'string' && item['id'].trim().length > 0
        ? item['id'].trim()
        : `ovr-ref-tier-${index + 1}`;
    parsed.push({
      id,
      minOverall: rawMin,
      maxOverall: rawMax,
      referenceValue,
    });
  }

  return parsed;
}

/**
 * Regra: FIN-VAL-01 (A15-05) — resolve o valor de referência por OVR apenas quando a tabela está ativa.
 * Quando desativada (`enabled = false`) ou sem faixa válida, retorna estritamente `null`.
 */
export function resolveSharedReferenceValueByOverall(
  overall: number,
  enabled: boolean,
  tiers: readonly SharedOvrReferenceValueTier[],
): bigint | null {
  if (!enabled || tiers.length === 0) {
    return null;
  }

  const intOvr = Math.trunc(overall);
  for (const tier of tiers) {
    if (
      intOvr >= tier.minOverall &&
      intOvr <= tier.maxOverall &&
      tier.referenceValue > 0n
    ) {
      return tier.referenceValue;
    }
  }
  return null;
}

export type SharedLoanSalaryPayer = 'receiving_club' | 'origin_club';

export interface SharedPlayerPayrollEvaluationInput {
  overall: number;
  currentContractSalary: bigint | null;
  isOnLoan: boolean;
  isLoanedOutByClub?: boolean;
  salariesEnabled: boolean;
  loanSalaryPayer: SharedLoanSalaryPayer;
  tiers: readonly SharedOvrSalaryTier[];
}

export interface SharedPlayerPayrollEvaluation {
  readonly contractSalaryPerRound: bigint;
  readonly roundSalary: bigint;
  readonly projectedNextSeasonSalary: bigint;
  readonly contractTierLabel: string;
  readonly projectedTierLabel: string;
  readonly hasRenewalSalaryChange: boolean;
  readonly isExcludedByLoanPayer: boolean;
}

/**
 * Regra: FIN-SAL-01, MKT-LOA-01 (T03-01, T03-02) — fonte única compartilhada entre `/finances` e `/squad`
 * para calcular o salário por rodada efetivo de um atleta respeitando `salariesEnabled`,
 * `loanSalaryPayer` (`receiving_club | origin_club`), contrato vigente e projeção de renovação.
 */
export function resolveSharedPlayerPayrollEvaluation(
  input: SharedPlayerPayrollEvaluationInput,
): SharedPlayerPayrollEvaluation {
  const isLoanedOut = input.isLoanedOutByClub === true;
  const isBorrowedIn = input.isOnLoan && !isLoanedOut;
  const isExcludedByLoanPayer = isLoanedOut
    ? input.loanSalaryPayer !== 'origin_club'
    : isBorrowedIn && input.loanSalaryPayer === 'origin_club';

  const resolution = resolveContractSalaryAndRenewalProjection({
    overall: input.overall,
    currentContractSalary: input.currentContractSalary,
    tiers: input.tiers,
  });

  if (!input.salariesEnabled) {
    return {
      contractSalaryPerRound: 0n,
      roundSalary: 0n,
      projectedNextSeasonSalary: 0n,
      contractTierLabel: 'Sem salários',
      projectedTierLabel: 'Sem salários',
      hasRenewalSalaryChange: false,
      isExcludedByLoanPayer,
    };
  }

  return {
    contractSalaryPerRound: resolution.contractSalaryPerRound,
    roundSalary: isExcludedByLoanPayer ? 0n : resolution.contractSalaryPerRound,
    projectedNextSeasonSalary: isExcludedByLoanPayer
      ? 0n
      : resolution.projectedNextSeasonSalary,
    contractTierLabel: resolution.contractTierLabel,
    projectedTierLabel: resolution.projectedTierLabel,
    hasRenewalSalaryChange:
      !isExcludedByLoanPayer && resolution.hasRenewalSalaryChange,
    isExcludedByLoanPayer,
  };
}

/**
 * Regra: FIN-VAL-01 (A16-03, A15-05) — resolve o valor de mercado de um atleta sem hardcode:
 * prioriza `acquiredPrice > 0n`, depois a tabela `ovrReferenceValueTiers` (se habilitada),
 * ou `null` quando a tabela OVR está desativada e o atleta não teve custo de aquisição.
 */
export function resolveSharedPlayerMarketValue(params: {
  overall: number;
  acquiredPrice: bigint | null;
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers: readonly SharedOvrReferenceValueTier[];
}): bigint | null {
  if (params.acquiredPrice !== null && params.acquiredPrice > 0n) {
    return params.acquiredPrice;
  }
  return resolveSharedReferenceValueByOverall(
    params.overall,
    params.ovrReferenceValueEnabled,
    params.ovrReferenceValueTiers,
  );
}

/**
 * Regra: FIN-SAL-01 (T03-01) — parseia `loanSalaryPayer` de `financesConfig` com default canônico `'receiving_club'`.
 */
export function parseSharedLoanSalaryPayer(
  rawConfig: JsonObject | null | undefined,
): SharedLoanSalaryPayer {
  return rawConfig?.['loanSalaryPayer'] === 'origin_club'
    ? 'origin_club'
    : 'receiving_club';
}

/**
 * Regra: FIN-VAL-01 (A16-03) — parseia `ovrReferenceValueEnabled` de `financesConfig` (default `false` — mercado livre).
 */
export function parseSharedOvrReferenceValueEnabled(
  rawConfig: JsonObject | null | undefined,
): boolean {
  return rawConfig?.['ovrReferenceValueEnabled'] === true;
}
