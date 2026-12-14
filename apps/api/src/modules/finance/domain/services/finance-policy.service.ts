import { createHash } from 'crypto';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  Pes6PositionCategory,
  getPes6PositionCategory,
  normalizePes6Position,
} from 'src/shared/domain/pes6/pes6-player.constants';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { ClubFinancialAccount } from '../entities/club-financial-account.entity';
import { FinancialLedgerEntry } from '../entities/financial-ledger-entry.entity';
import {
  BALANCE_VISIBILITIES,
  BUDGET_MODES,
  BalanceVisibility,
  BudgetMode,
  LOAN_SALARY_PAYERS,
  LoanSalaryPayer,
  NEGATIVE_BALANCE_MODES,
  NegativeBalanceMode,
  PLAYER_RELEASE_REFUND_MODES,
  PRIZE_PAYOUT_TIMINGS,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  SALARY_BILLING_CYCLES,
  SALARY_CAP_EXCEED_ACTIONS,
  SalaryBillingCycle,
  SalaryCapExceedAction,
  UNASSIGNED_CLUB_BEHAVIORS,
  UnassignedClubBehavior,
} from '../enums/finance.enum';
import { Money, bigIntToSafeMonetaryNumber } from '../value-objects/money.vo';

export interface OvrSalaryTierPolicy {
  id: string;
  minOverall: number;
  maxOverall: number;
  salaryPerRound: bigint;
}

export interface DivisionPositionPrizeTierPolicy {
  id: string;
  positionFrom: number;
  positionTo: number;
  amount: bigint;
}

export interface CupPrizeConfigPolicy {
  enabled: boolean;
  championAmount: bigint;
  runnerUpAmount: bigint | null;
  semifinalistAmount: bigint | null;
}

export interface CupPrizePolicyItem {
  cupId: string;
  cupName: string;
  acronym: string;
  config: CupPrizeConfigPolicy;
}

export interface FederationFinancePolicy {
  federationId: string;
  economyEnabled: boolean;
  disabledReason: string | null;
  economyModelLabel: string;
  currencySymbol: string;
  budgetMode: BudgetMode;
  initialClubBudget: bigint;
  seasonRolloverMode: 'accumulate';
  balanceCap: bigint | null;
  reserveBalanceOnBid: boolean;
  negativeBalanceMode: NegativeBalanceMode;
  negativeBalanceLimit: bigint;
  negativeBalanceRoundFineEnabled: boolean;
  negativeBalanceRoundFineAmount: bigint;
  salariesEnabled: boolean;
  salaryBillingCycle: SalaryBillingCycle;
  loanSalaryPayer: LoanSalaryPayer;
  ovrSalaryTiers: OvrSalaryTierPolicy[];
  salaryCapEnabled: boolean;
  salaryCapAmount: bigint;
  salaryCapExceedAction: SalaryCapExceedAction;
  salaryCapFineAmount: bigint;
  salaryCapPointsDeduction: number;
  winBonusEnabled: boolean;
  winBonusAmount: bigint;
  drawBonusEnabled: boolean;
  drawBonusAmount: bigint;
  goalScoredBonusEnabled: boolean;
  goalScoredBonusAmount: bigint;
  cleanSheetBonusEnabled: boolean;
  cleanSheetBonusAmount: bigint;
  lossPenaltyEnabled: boolean;
  lossPenaltyAmount: bigint;
  fixedRoundRevenueEnabled: boolean;
  fixedRoundRevenueAmount: bigint;
  marketPurchaseTaxEnabled: boolean;
  marketPurchaseTaxPct: number;
  playerReleaseRefundMode: PlayerReleaseRefundMode;
  playerReleaseRefundPct: number;
  positionPrizesEnabled: boolean;
  divisionPositionPrizes: DivisionPositionPrizeTierPolicy[];
  cupPrizesEnabled: boolean;
  cupPrizes: CupPrizePolicyItem[];
  topScorerPrizeEnabled: boolean;
  topScorerPrizeAmount: bigint;
  bestGoalkeeperPrizeEnabled: boolean;
  bestGoalkeeperPrizeAmount: bigint;
  fairPlayPrizeEnabled: boolean;
  fairPlayPrizeAmount: bigint;
  prizePayoutTiming: PrizePayoutTiming;
  balanceVisibility: BalanceVisibility;
  manualAdminAdjustmentEnabled: boolean;
  unassignedClubBehavior: UnassignedClubBehavior;
  totalSeasonRounds: number;
}

export interface ParseFederationFinancePolicyInput {
  federationId: string;
  currencySymbol: string;
  economyModel: string | null;
  financesConfig: JsonObject | null;
  clubInitialBudget?: bigint;
  targetDivision?: {
    id: string;
    divisionLevel: number;
    clubsCount: number;
    format?: string;
  } | null;
  cups?: ReadonlyArray<{
    id: string;
    name: string;
    acronym: string;
    category: string | null;
    clubsCount: number;
  }>;
}

export interface ClubPayrollPlayerInput {
  playerId: string;
  shirtNumber: number;
  name: string;
  registeredPosition: string;
  overall: number;
  age: number;
  salary: bigint;
  acquiredPrice: bigint | null;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  isPreAllocated: boolean;
}

export interface ComputedPayrollPlayerRow {
  playerId: string;
  shirtNumber: number;
  name: string;
  position: string;
  positionCategory: Pes6PositionCategory;
  overall: number;
  age: number;
  roundSalary: bigint;
  seasonSalary: bigint;
  remainingSeasonSalary: bigint;
  payrollSharePercent: number;
  marketValue: bigint;
  contractOrigin: 'draft' | 'pre_allocated' | 'loan';
  isOnLoan: boolean;
  loanFromClubId: string | null;
  tierLabel: string;
}

export interface ComputedPayrollSectorBreakdown {
  category: Pes6PositionCategory;
  label: string;
  playersCount: number;
  roundSalary: bigint;
  sharePercent: number;
  averageOverall: number;
}

export interface ComputedClubPayrollSummary {
  players: ComputedPayrollPlayerRow[];
  totalPlayersCount: number;
  totalRoundSalary: bigint;
  totalSeasonSalary: bigint;
  remainingSeasonSalary: bigint;
  salaryCapAmount: bigint;
  salaryCapUsagePercent: number;
  salaryCapHeadroom: bigint;
  isOverSalaryCap: boolean;
  payrollCoverageRounds: number | null;
  totalMarketValue: bigint;
  sectorBreakdown: ComputedPayrollSectorBreakdown[];
  topEarners: ComputedPayrollPlayerRow[];
}

export interface LedgerAggregateTotals {
  availableBalance: bigint;
  escrowReserved: bigint;
  lastSequence: number;
  entriesCount: number;
}

export interface ReconciliationDiffResult {
  isConsistent: boolean;
  expectedAvailableBalance: bigint;
  expectedEscrowReserved: bigint;
  expectedAccountingBalance: bigint;
  expectedLastSequence: number;
  actualAvailableBalance: bigint;
  actualEscrowReserved: bigint;
  actualAccountingBalance: bigint;
  actualLastSequence: number;
  availableBalanceDiff: bigint;
  escrowReservedDiff: bigint;
  accountingBalanceDiff: bigint;
  sequenceDiff: number;
}

export const DEFAULT_OVR_SALARY_TIERS: readonly OvrSalaryTierPolicy[] = [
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
  { id: 'ovr-tier-5', minOverall: 60, maxOverall: 74, salaryPerRound: 20_000n },
];

const SECTOR_LABELS: Record<Pes6PositionCategory, string> = {
  GK: 'Goleiros',
  DEF: 'Defensores',
  MID: 'Meio-Campistas',
  FWD: 'Atacantes',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readBoolean(
  source: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  return typeof source[key] === 'boolean' ? source[key] : fallback;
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

function readNullableNonNegativeBigInt(
  source: Record<string, unknown>,
  key: string,
  fallback: bigint | null,
): bigint | null {
  const raw = source[key];
  if (raw === null) return null;
  if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0) {
    return BigInt(raw);
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    return BigInt(raw.trim());
  }
  return fallback;
}

function readSafeInt(
  source: Record<string, unknown>,
  key: string,
  fallback: number,
  min = 0,
  max = 100,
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

function readEnumValue<T extends string>(
  source: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const raw = source[key];
  if (typeof raw === 'string' && (allowed as readonly string[]).includes(raw)) {
    return raw as T;
  }
  return fallback;
}

export function parseOvrSalaryTiers(
  rawConfig: JsonObject | null | undefined,
): OvrSalaryTierPolicy[] {
  const rawTiers = rawConfig?.['ovrSalaryTiers'];
  if (!Array.isArray(rawTiers) || rawTiers.length === 0) {
    return DEFAULT_OVR_SALARY_TIERS.map((tier) => ({ ...tier }));
  }

  const parsed: OvrSalaryTierPolicy[] = [];
  for (let index = 0; index < rawTiers.length; index += 1) {
    const item = rawTiers[index];
    if (!isRecord(item)) continue;
    const minOverall = readSafeInt(item, 'minOverall', 60, 40, 99);
    const maxOverall = readSafeInt(item, 'maxOverall', 99, minOverall, 99);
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
    : DEFAULT_OVR_SALARY_TIERS.map((tier) => ({ ...tier }));
}

function createDefaultDivisionPositionPrizes(
  divisionId: string,
  divisionLevel: number,
  clubsCount: number,
): DivisionPositionPrizeTierPolicy[] {
  const scaleBps = Math.max(3_500, 10_000 - (divisionLevel - 1) * 3_000);
  const candidates = [
    { from: 1, to: 1, base: 15_000_000n },
    { from: 2, to: 2, base: 10_000_000n },
    { from: 3, to: 4, base: 6_000_000n },
    { from: 5, to: 8, base: 3_000_000n },
  ];

  const rows: DivisionPositionPrizeTierPolicy[] = [];
  for (let idx = 0; idx < candidates.length; idx += 1) {
    const item = candidates[idx];
    if (item.from > clubsCount) continue;
    const scaled = Money.fromBigInt(item.base).applyBasisPoints(
      scaleBps,
      'half_up',
    ).amount;
    const roundedTo500k = ((scaled + 250_000n) / 500_000n) * 500_000n;
    rows.push({
      id: `pos-prize-${divisionId}-${idx + 1}`,
      positionFrom: item.from,
      positionTo: Math.min(item.to, clubsCount),
      amount: roundedTo500k,
    });
  }
  return rows;
}

function createDefaultCupPrizeConfig(
  category: string | null,
  totalSlots: number,
): CupPrizeConfigPolicy {
  switch (category) {
    case 'main':
      return {
        enabled: true,
        championAmount: 12_000_000n,
        runnerUpAmount: 6_000_000n,
        semifinalistAmount: totalSlots >= 4 ? 2_500_000n : null,
      };
    case 'supercup':
      return {
        enabled: true,
        championAmount: 5_000_000n,
        runnerUpAmount: 2_000_000n,
        semifinalistAmount: null,
      };
    case 'special':
      return {
        enabled: true,
        championAmount: 6_000_000n,
        runnerUpAmount: null,
        semifinalistAmount: null,
      };
    default:
      return {
        enabled: true,
        championAmount: 8_000_000n,
        runnerUpAmount: 4_000_000n,
        semifinalistAmount: null,
      };
  }
}

/**
 * Regra: FIN-SAL-01 — resolve salário base por rodada pela faixa de Overall configurada.
 */
export function resolveSalaryPerRoundByOverall(
  overall: number,
  tiers: readonly OvrSalaryTierPolicy[],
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

export function estimatePlayerReferenceValue(overall: number): bigint {
  const intOvr = Math.trunc(overall);
  if (intOvr >= 90) return 25_000_000n;
  if (intOvr >= 85) return 15_000_000n;
  if (intOvr >= 80) return 8_000_000n;
  if (intOvr >= 75) return 4_000_000n;
  return 1_500_000n;
}

/**
 * Regra: FIN-AUT-01 — apenas owner e admin têm permissão de escrita na tesouraria.
 */
export function isTreasuryWriterRole(role: FederationMemberRole): boolean {
  return (
    role === FederationMemberRole.OWNER || role === FederationMemberRole.ADMIN
  );
}

/**
 * Regra: PLT-TEN-02 / balanceVisibility — controla visibilidade de saldo/extrato entre clubes.
 */
export function canViewerSeeClubFinance(params: {
  balanceVisibility: BalanceVisibility;
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
  targetClubId: string;
}): boolean {
  if (params.balanceVisibility === 'public') {
    return true;
  }
  if (
    params.viewerRole === FederationMemberRole.OWNER ||
    params.viewerRole === FederationMemberRole.ADMIN ||
    params.viewerRole === FederationMemberRole.COMMISSIONER
  ) {
    return true;
  }
  return (
    params.viewerClubId !== null && params.viewerClubId === params.targetClubId
  );
}

/**
 * Regra: PLT-TEN-02 / balanceVisibility — impede vazamento de logs `FINANCE_*` de clubes rivais
 * quando a federação opera com privacidade restrita (`club_and_admins`).
 */
export function canViewerSeeFinanceAuditLog(params: {
  action: string;
  entityType: string;
  entityId: string;
  metadata: JsonObject | null;
  balanceVisibility: BalanceVisibility;
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
}): boolean {
  if (!params.action.startsWith('FINANCE_')) {
    return true;
  }
  if (
    params.balanceVisibility === 'public' ||
    params.viewerRole === FederationMemberRole.OWNER ||
    params.viewerRole === FederationMemberRole.ADMIN ||
    params.viewerRole === FederationMemberRole.COMMISSIONER
  ) {
    return true;
  }

  // Cobrança em lote da rodada da temporada não expõe valores nem saldos individuais
  if (
    params.action === 'FINANCE_PAYROLL_ROUND_BILLED' &&
    params.entityType === 'season'
  ) {
    return true;
  }

  if (!params.viewerClubId) {
    return false;
  }

  const metadata = params.metadata ?? {};
  const relatedClubIds = new Set<string>();
  if (params.entityType === 'club_financial_account') {
    relatedClubIds.add(params.entityId);
  }
  const metaClubId = metadata['clubId'];
  if (typeof metaClubId === 'string' && metaClubId.trim().length > 0) {
    relatedClubIds.add(metaClubId);
  }
  const fromClubId = metadata['fromClubId'];
  if (typeof fromClubId === 'string' && fromClubId.trim().length > 0) {
    relatedClubIds.add(fromClubId);
  }
  const toClubId = metadata['toClubId'];
  if (typeof toClubId === 'string' && toClubId.trim().length > 0) {
    relatedClubIds.add(toClubId);
  }

  return relatedClubIds.has(params.viewerClubId);
}

/**
 * Regra: PLT-TEN-02 — verifica se um log de auditoria pertence ao contexto de um clube específico
 * (ou é um evento global de temporada/deploy aplicável a todos os clubes).
 */
export function doesFinanceAuditLogBelongToClub(params: {
  action: string;
  entityType: string;
  entityId: string;
  metadata: JsonObject | null;
  clubId: string;
}): boolean {
  if (
    !params.action.startsWith('FINANCE_') &&
    params.action !== 'FEDERATION_DEPLOYED'
  ) {
    return false;
  }
  if (params.action === 'FEDERATION_DEPLOYED') {
    return true;
  }
  if (
    params.action === 'FINANCE_PAYROLL_ROUND_BILLED' &&
    params.entityType === 'season'
  ) {
    return true;
  }
  if (
    params.entityType === 'club_financial_account' &&
    params.entityId === params.clubId
  ) {
    return true;
  }

  const metadata = params.metadata ?? {};
  return (
    metadata['clubId'] === params.clubId ||
    metadata['fromClubId'] === params.clubId ||
    metadata['toClubId'] === params.clubId
  );
}

export function computeMinimumAllowedAvailableBalance(
  policy: Pick<
    FederationFinancePolicy,
    'negativeBalanceMode' | 'negativeBalanceLimit'
  >,
): bigint {
  if (policy.negativeBalanceMode === 'allow_up_to_limit') {
    return -policy.negativeBalanceLimit;
  }
  return 0n;
}

export function parseFederationFinancePolicy(
  input: ParseFederationFinancePolicyInput,
): FederationFinancePolicy {
  const raw = isRecord(input.financesConfig) ? input.financesConfig : {};
  const economyModelLabel = input.economyModel?.trim() || 'Ledger + Salários';
  const economyEnabled =
    raw['economyEnabled'] === false
      ? false
      : !economyModelLabel.toLowerCase().includes('sem economia');

  const divisionLevel = input.targetDivision?.divisionLevel ?? 1;
  const clubsInDivision = Math.max(2, input.targetDivision?.clubsCount ?? 8);
  const multiplier = input.targetDivision?.format === 'single' ? 1 : 2;
  const totalSeasonRounds = Math.min(
    38,
    Math.max(2, (clubsInDivision - 1) * multiplier),
  );

  const defaultSalaryCap =
    divisionLevel === 1
      ? 2_850_000n
      : divisionLevel === 2
        ? 2_150_000n
        : 1_650_000n;

  const ovrSalaryTiers = parseOvrSalaryTiers(input.financesConfig);

  let divisionPositionPrizes = createDefaultDivisionPositionPrizes(
    input.targetDivision?.id ?? 'div-1',
    divisionLevel,
    clubsInDivision,
  );
  const rawPositionPrizesByDiv = raw['positionPrizesByDivision'];
  if (isRecord(rawPositionPrizesByDiv)) {
    const rawList =
      (input.targetDivision &&
        rawPositionPrizesByDiv[input.targetDivision.id]) ??
      Object.values(rawPositionPrizesByDiv)[0];
    if (Array.isArray(rawList) && rawList.length > 0) {
      const parsedTiers: DivisionPositionPrizeTierPolicy[] = [];
      for (let idx = 0; idx < rawList.length; idx += 1) {
        const tier = rawList[idx];
        if (!isRecord(tier)) continue;
        parsedTiers.push({
          id:
            typeof tier['id'] === 'string' && tier['id'].trim().length > 0
              ? tier['id'].trim()
              : `pos-prize-${idx + 1}`,
          positionFrom: readSafeInt(tier, 'positionFrom', idx + 1, 1, 64),
          positionTo: readSafeInt(tier, 'positionTo', idx + 1, 1, 64),
          amount: readNonNegativeBigInt(tier, 'amount', 0n),
        });
      }
      if (parsedTiers.length > 0) {
        divisionPositionPrizes = parsedTiers;
      }
    }
  }

  const rawCupPrizesByCup = isRecord(raw['cupPrizesByCup'])
    ? raw['cupPrizesByCup']
    : {};
  const cupPrizes: CupPrizePolicyItem[] = (input.cups ?? []).map((cup) => {
    const rawCup = rawCupPrizesByCup[cup.id];
    const fallback = createDefaultCupPrizeConfig(cup.category, cup.clubsCount);
    if (isRecord(rawCup)) {
      return {
        cupId: cup.id,
        cupName: cup.name,
        acronym: cup.acronym,
        config: {
          enabled: readBoolean(rawCup, 'enabled', fallback.enabled),
          championAmount: readNonNegativeBigInt(
            rawCup,
            'championAmount',
            fallback.championAmount,
          ),
          runnerUpAmount: readNullableNonNegativeBigInt(
            rawCup,
            'runnerUpAmount',
            fallback.runnerUpAmount,
          ),
          semifinalistAmount: readNullableNonNegativeBigInt(
            rawCup,
            'semifinalistAmount',
            fallback.semifinalistAmount,
          ),
        },
      };
    }
    return {
      cupId: cup.id,
      cupName: cup.name,
      acronym: cup.acronym,
      config: fallback,
    };
  });

  return {
    federationId: input.federationId,
    economyEnabled,
    disabledReason: economyEnabled
      ? null
      : 'Esta federação opera em modo livre (sem economia ativa).',
    economyModelLabel,
    currencySymbol: input.currencySymbol.trim() || '€',
    budgetMode: readEnumValue(
      raw,
      'budgetMode',
      BUDGET_MODES,
      'platform_default',
    ),
    initialClubBudget:
      input.clubInitialBudget ??
      readNonNegativeBigInt(raw, 'singleBudget', 100_000_000n),
    // Regra: FIN-ROL-01 — saldo contínuo/acumulativo entre temporadas
    seasonRolloverMode: 'accumulate',
    balanceCap: readNullableNonNegativeBigInt(raw, 'balanceCap', null),
    reserveBalanceOnBid: readBoolean(raw, 'reserveBalanceOnBid', true),
    negativeBalanceMode: readEnumValue(
      raw,
      'negativeBalanceMode',
      NEGATIVE_BALANCE_MODES,
      'block',
    ),
    negativeBalanceLimit: readNonNegativeBigInt(
      raw,
      'negativeBalanceLimit',
      15_000_000n,
    ),
    negativeBalanceRoundFineEnabled: readBoolean(
      raw,
      'negativeBalanceRoundFineEnabled',
      false,
    ),
    negativeBalanceRoundFineAmount: readNonNegativeBigInt(
      raw,
      'negativeBalanceRoundFineAmount',
      1_000_000n,
    ),
    salariesEnabled: readBoolean(raw, 'salariesEnabled', true),
    salaryBillingCycle: readEnumValue(
      raw,
      'salaryBillingCycle',
      SALARY_BILLING_CYCLES,
      'per_closed_round',
    ),
    loanSalaryPayer: readEnumValue(
      raw,
      'loanSalaryPayer',
      LOAN_SALARY_PAYERS,
      'receiving_club',
    ),
    ovrSalaryTiers,
    salaryCapEnabled: readBoolean(raw, 'salaryCapEnabled', false),
    salaryCapAmount: readNonNegativeBigInt(
      raw,
      'salaryCapAmount',
      defaultSalaryCap,
    ),
    salaryCapExceedAction: readEnumValue(
      raw,
      'salaryCapExceedAction',
      SALARY_CAP_EXCEED_ACTIONS,
      'block_signings',
    ),
    salaryCapFineAmount: readNonNegativeBigInt(
      raw,
      'salaryCapFineAmount',
      5_000_000n,
    ),
    salaryCapPointsDeduction: readSafeInt(
      raw,
      'salaryCapPointsDeduction',
      3,
      0,
      30,
    ),
    winBonusEnabled: readBoolean(raw, 'winBonusEnabled', true),
    winBonusAmount: readNonNegativeBigInt(raw, 'winBonusAmount', 500_000n),
    drawBonusEnabled: readBoolean(raw, 'drawBonusEnabled', true),
    drawBonusAmount: readNonNegativeBigInt(raw, 'drawBonusAmount', 200_000n),
    goalScoredBonusEnabled: readBoolean(raw, 'goalScoredBonusEnabled', false),
    goalScoredBonusAmount: readNonNegativeBigInt(
      raw,
      'goalScoredBonusAmount',
      100_000n,
    ),
    cleanSheetBonusEnabled: readBoolean(raw, 'cleanSheetBonusEnabled', false),
    cleanSheetBonusAmount: readNonNegativeBigInt(
      raw,
      'cleanSheetBonusAmount',
      250_000n,
    ),
    lossPenaltyEnabled: readBoolean(raw, 'lossPenaltyEnabled', false),
    lossPenaltyAmount: readNonNegativeBigInt(
      raw,
      'lossPenaltyAmount',
      150_000n,
    ),
    fixedRoundRevenueEnabled: readBoolean(
      raw,
      'fixedRoundRevenueEnabled',
      false,
    ),
    fixedRoundRevenueAmount: readNonNegativeBigInt(
      raw,
      'fixedRoundRevenueAmount',
      500_000n,
    ),
    marketPurchaseTaxEnabled: readBoolean(
      raw,
      'marketPurchaseTaxEnabled',
      false,
    ),
    marketPurchaseTaxPct: readSafeInt(raw, 'marketPurchaseTaxPct', 5, 0, 50),
    playerReleaseRefundMode: readEnumValue(
      raw,
      'playerReleaseRefundMode',
      PLAYER_RELEASE_REFUND_MODES,
      'none',
    ),
    playerReleaseRefundPct: readSafeInt(
      raw,
      'playerReleaseRefundPct',
      50,
      0,
      100,
    ),
    positionPrizesEnabled: readBoolean(raw, 'positionPrizesEnabled', true),
    divisionPositionPrizes,
    cupPrizesEnabled: readBoolean(raw, 'cupPrizesEnabled', true),
    cupPrizes,
    topScorerPrizeEnabled: readBoolean(raw, 'topScorerPrizeEnabled', false),
    topScorerPrizeAmount: readNonNegativeBigInt(
      raw,
      'topScorerPrizeAmount',
      3_000_000n,
    ),
    bestGoalkeeperPrizeEnabled: readBoolean(
      raw,
      'bestGoalkeeperPrizeEnabled',
      false,
    ),
    bestGoalkeeperPrizeAmount: readNonNegativeBigInt(
      raw,
      'bestGoalkeeperPrizeAmount',
      2_500_000n,
    ),
    fairPlayPrizeEnabled: readBoolean(raw, 'fairPlayPrizeEnabled', false),
    fairPlayPrizeAmount: readNonNegativeBigInt(
      raw,
      'fairPlayPrizeAmount',
      2_000_000n,
    ),
    prizePayoutTiming: readEnumValue(
      raw,
      'prizePayoutTiming',
      PRIZE_PAYOUT_TIMINGS,
      'on_competition_end',
    ),
    balanceVisibility: readEnumValue(
      raw,
      'balanceVisibility',
      BALANCE_VISIBILITIES,
      'public',
    ),
    manualAdminAdjustmentEnabled: readBoolean(
      raw,
      'manualAdminAdjustmentEnabled',
      true,
    ),
    unassignedClubBehavior: readEnumValue(
      raw,
      'unassignedClubBehavior',
      UNASSIGNED_CLUB_BEHAVIORS,
      'frozen_economy',
    ),
    totalSeasonRounds,
  };
}

export function computeClubPayrollSummary(params: {
  players: readonly ClubPayrollPlayerInput[];
  policy: FederationFinancePolicy;
  currentRoundNumber: number;
  availableBalance: bigint;
}): ComputedClubPayrollSummary {
  const { players, policy, currentRoundNumber, availableBalance } = params;
  const totalRoundsBig = BigInt(Math.max(1, policy.totalSeasonRounds));
  const remainingRounds = Math.max(
    0,
    policy.totalSeasonRounds - Math.max(0, currentRoundNumber),
  );
  const remainingRoundsBig = BigInt(remainingRounds);

  const preliminary = players.map((player) => {
    const resolved = resolveSalaryPerRoundByOverall(
      player.overall,
      policy.ovrSalaryTiers,
    );
    const shouldExcludeLoanedPlayer =
      player.isOnLoan && policy.loanSalaryPayer === 'origin_club';
    const rawSalary =
      player.salary > 0n ? player.salary : resolved.salaryPerRound;
    const roundSalary =
      !policy.salariesEnabled || shouldExcludeLoanedPlayer ? 0n : rawSalary;
    const seasonSalary = roundSalary * totalRoundsBig;
    const remainingSeasonSalary = roundSalary * remainingRoundsBig;
    const marketValue =
      player.acquiredPrice !== null && player.acquiredPrice > 0n
        ? player.acquiredPrice
        : estimatePlayerReferenceValue(player.overall);

    const contractOrigin: ComputedPayrollPlayerRow['contractOrigin'] =
      player.isOnLoan
        ? 'loan'
        : player.isPreAllocated
          ? 'pre_allocated'
          : 'draft';

    return {
      playerId: player.playerId,
      shirtNumber: player.shirtNumber,
      name: player.name,
      position: player.registeredPosition,
      positionCategory: getPes6PositionCategory(
        normalizePes6Position(player.registeredPosition) ?? 'CM',
      ),
      overall: player.overall,
      age: player.age,
      roundSalary,
      seasonSalary,
      remainingSeasonSalary,
      marketValue,
      contractOrigin,
      isOnLoan: player.isOnLoan,
      loanFromClubId: player.loanFromClubId,
      tierLabel: resolved.tierLabel,
    };
  });

  let totalRoundSalary = 0n;
  let totalSeasonSalary = 0n;
  let remainingSeasonSalary = 0n;
  let totalMarketValue = 0n;

  for (const row of preliminary) {
    totalRoundSalary += row.roundSalary;
    totalSeasonSalary += row.seasonSalary;
    remainingSeasonSalary += row.remainingSeasonSalary;
    totalMarketValue += row.marketValue;
  }

  const rows: ComputedPayrollPlayerRow[] = preliminary
    .map((row) => {
      const shareTenths =
        totalRoundSalary > 0n
          ? Number((row.roundSalary * 1000n) / totalRoundSalary)
          : 0;
      return {
        ...row,
        payrollSharePercent: shareTenths / 10,
      };
    })
    .sort((a, b) => {
      if (b.roundSalary !== a.roundSalary) {
        return b.roundSalary > a.roundSalary ? 1 : -1;
      }
      if (b.overall !== a.overall) return b.overall - a.overall;
      return a.name.localeCompare(b.name);
    });

  const categories: Pes6PositionCategory[] = ['GK', 'DEF', 'MID', 'FWD'];
  const sectorBreakdown: ComputedPayrollSectorBreakdown[] = categories.map(
    (category) => {
      const inSector = rows.filter((row) => row.positionCategory === category);
      let sectorSalary = 0n;
      let ovrSum = 0;
      for (const item of inSector) {
        sectorSalary += item.roundSalary;
        ovrSum += item.overall;
      }
      const shareTenths =
        totalRoundSalary > 0n
          ? Number((sectorSalary * 1000n) / totalRoundSalary)
          : 0;
      const avgOvrTenths =
        inSector.length > 0 ? Math.round((ovrSum * 10) / inSector.length) : 0;
      return {
        category,
        label: SECTOR_LABELS[category],
        playersCount: inSector.length,
        roundSalary: sectorSalary,
        sharePercent: shareTenths / 10,
        averageOverall: avgOvrTenths / 10,
      };
    },
  );

  const salaryCapAmount = policy.salaryCapEnabled ? policy.salaryCapAmount : 0n;
  const salaryCapUsagePercent =
    policy.salaryCapEnabled && salaryCapAmount > 0n
      ? Number((totalRoundSalary * 1000n) / salaryCapAmount) / 10
      : 0;
  const salaryCapHeadroom = policy.salaryCapEnabled
    ? salaryCapAmount - totalRoundSalary
    : 0n;
  const isOverSalaryCap =
    policy.salaryCapEnabled &&
    salaryCapAmount > 0n &&
    totalRoundSalary > salaryCapAmount;

  let payrollCoverageRounds: number | null = null;
  if (totalRoundSalary > 0n) {
    if (availableBalance <= 0n) {
      payrollCoverageRounds = 0;
    } else {
      const coverage = availableBalance / totalRoundSalary;
      payrollCoverageRounds =
        coverage > 999n ? 999 : bigIntToSafeMonetaryNumber(coverage);
    }
  }

  return {
    players: rows,
    totalPlayersCount: rows.length,
    totalRoundSalary,
    totalSeasonSalary,
    remainingSeasonSalary,
    salaryCapAmount,
    salaryCapUsagePercent,
    salaryCapHeadroom,
    isOverSalaryCap,
    payrollCoverageRounds,
    totalMarketValue,
    sectorBreakdown,
    topEarners: rows.slice(0, 5),
  };
}

function hashString32(input: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

export function computeLedgerChecksum(
  entries: readonly Pick<
    FinancialLedgerEntry,
    'sequence' | 'id' | 'signedAmount' | 'escrowDelta' | 'category'
  >[],
): string {
  const ordered = [...entries].sort((a, b) => a.sequence - b.sequence);
  const signature = ordered
    .map(
      (entry) =>
        `${entry.sequence}:${entry.id}:${entry.signedAmount.toString()}:${entry.escrowDelta.toString()}:${entry.category}`,
    )
    .join('|');
  return `LGCY-${hashString32(signature).toString(16).toUpperCase().padStart(8, '0')}`;
}

function canonicalizeForHash(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeForHash(item));
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      normalized[k] = canonicalizeForHash(v);
    }
    return normalized;
  }
  return value;
}

/**
 * Regra: FIN-LED-04 — hash determinístico do payload para detectar reuso de idempotencyKey com parâmetros divergentes.
 */
export function computeRequestPayloadHash(payload: unknown): string {
  const canonicalJson = JSON.stringify(canonicalizeForHash(payload));
  return createHash('sha256').update(canonicalJson).digest('hex');
}

/**
 * Regra: FIN-LED-05 — compara projeção da conta com a soma real do ledger.
 */
export function computeReconciliationDiff(
  account: ClubFinancialAccount,
  aggregate: LedgerAggregateTotals,
): ReconciliationDiffResult {
  const expectedAccountingBalance =
    aggregate.availableBalance + aggregate.escrowReserved;
  const availableBalanceDiff =
    account.availableBalance - aggregate.availableBalance;
  const escrowReservedDiff = account.escrowReserved - aggregate.escrowReserved;
  const accountingBalanceDiff =
    account.accountingBalance - expectedAccountingBalance;
  const sequenceDiff = account.lastSequence - aggregate.lastSequence;

  const isConsistent =
    availableBalanceDiff === 0n &&
    escrowReservedDiff === 0n &&
    accountingBalanceDiff === 0n &&
    sequenceDiff === 0;

  return {
    isConsistent,
    expectedAvailableBalance: aggregate.availableBalance,
    expectedEscrowReserved: aggregate.escrowReserved,
    expectedAccountingBalance,
    expectedLastSequence: aggregate.lastSequence,
    actualAvailableBalance: account.availableBalance,
    actualEscrowReserved: account.escrowReserved,
    actualAccountingBalance: account.accountingBalance,
    actualLastSequence: account.lastSequence,
    availableBalanceDiff,
    escrowReservedDiff,
    accountingBalanceDiff,
    sequenceDiff,
  };
}
