import type { OnboardingClub } from "../../../_shared/club-assignment";
import type { UserFederationRole } from "../../../_shared/user-memberships";
import type { PositionCategory } from "../../../../../../types/players";
import { getFederationCatalogMetadata } from "../../../../_components/active-federation-dashboard-utils";
import {
  cloneDefaultOvrSalaryTiers,
  createDefaultCupPrizeConfig,
  createDefaultDivisionPositionPrizes,
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
  type BalanceVisibility,
  type BudgetMode,
  type CupPrizeConfig,
  type DivisionPositionPrizeTier,
  type FinancesConfig,
  type LoanSalaryPayer,
  type NegativeBalanceMode,
  type OvrSalaryTier,
  type PlayerReleaseRefundMode,
  type PrizePayoutTiming,
  type SalaryBillingCycle,
  type SalaryCapExceedAction,
  type SeasonRolloverMode,
  type UnassignedClubBehavior,
} from "../../../new/finances/_components/finances-types";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildClubSquadRoster,
  type SquadPlayer,
} from "../../squad/_components/squad-engine";
import type { ClubTrainingState } from "../../training/_components/training-engine";

export type FinanceViewTab =
  | "overview"
  | "ledger"
  | "payroll"
  | "simulator"
  | "league";

export type LedgerDirection = "credit" | "debit";

export type LedgerEntryCategory =
  | "opening_balance"
  | "auction_win"
  | "transfer_in"
  | "transfer_out"
  | "salary_payroll"
  | "match_bonus"
  | "match_penalty"
  | "season_prize"
  | "cup_prize"
  | "fixed_revenue"
  | "market_tax"
  | "release_refund"
  | "escrow_hold"
  | "escrow_release"
  | "admin_adjustment"
  | "fine"
  | "reversal";

export type LedgerCategoryGroup =
  | "opening"
  | "transfers_auctions"
  | "salaries"
  | "matches"
  | "prizes_revenue"
  | "taxes_fines"
  | "escrow"
  | "adjustments_reversals";

export interface FinancialLedgerEntry {
  id: string;
  federationId: string;
  clubId: string;
  sequence: number;
  direction: LedgerDirection;
  /** Valor inteiro positivo na menor unidade exibida da moeda da federação */
  amount: number;
  /** +amount para crédito, -amount para débito (derivado e imutável) */
  signedAmount: number;
  /** Impacto na reserva de escrow (+amount ao reter, -amount ao liberar ou estornar retenção) */
  escrowDelta: number;
  category: LedgerEntryCategory;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorName: string;
  actorRole: UserFederationRole | "system";
  idempotencyKey: string;
  reversedEntryId: string | null;
  roundNumber: number | null;
  createdAtIso: string;
  metadata: Record<string, string | number | boolean>;
}

export interface CupPrizePolicyItem {
  cupId: string;
  cupName: string;
  acronym: string;
  config: CupPrizeConfig;
}

export interface FederationFinancePolicy {
  federationId: string;
  economyEnabled: boolean;
  disabledReason: string | null;
  economyModelLabel: string;
  currencySymbol: string;
  budgetMode: BudgetMode;
  initialClubBudget: number;
  seasonRolloverMode: SeasonRolloverMode;
  balanceCap: number | null;
  reserveBalanceOnBid: boolean;
  negativeBalanceMode: NegativeBalanceMode;
  negativeBalanceLimit: number;
  negativeBalanceRoundFineEnabled: boolean;
  negativeBalanceRoundFineAmount: number;
  salariesEnabled: boolean;
  salaryBillingCycle: SalaryBillingCycle;
  loanSalaryPayer: LoanSalaryPayer;
  ovrSalaryTiers: OvrSalaryTier[];
  salaryCapEnabled: boolean;
  salaryCapAmount: number;
  salaryCapExceedAction: SalaryCapExceedAction;
  salaryCapFineAmount: number;
  salaryCapPointsDeduction: number;
  winBonusEnabled: boolean;
  winBonusAmount: number;
  drawBonusEnabled: boolean;
  drawBonusAmount: number;
  goalScoredBonusEnabled: boolean;
  goalScoredBonusAmount: number;
  cleanSheetBonusEnabled: boolean;
  cleanSheetBonusAmount: number;
  lossPenaltyEnabled: boolean;
  lossPenaltyAmount: number;
  fixedRoundRevenueEnabled: boolean;
  fixedRoundRevenueAmount: number;
  marketPurchaseTaxEnabled: boolean;
  marketPurchaseTaxPct: number;
  playerReleaseRefundMode: PlayerReleaseRefundMode;
  playerReleaseRefundPct: number;
  positionPrizesEnabled: boolean;
  divisionPositionPrizes: DivisionPositionPrizeTier[];
  cupPrizesEnabled: boolean;
  cupPrizes: CupPrizePolicyItem[];
  topScorerPrizeEnabled: boolean;
  topScorerPrizeAmount: number;
  bestGoalkeeperPrizeEnabled: boolean;
  bestGoalkeeperPrizeAmount: number;
  fairPlayPrizeEnabled: boolean;
  fairPlayPrizeAmount: number;
  prizePayoutTiming: PrizePayoutTiming;
  balanceVisibility: BalanceVisibility;
  manualAdminAdjustmentEnabled: boolean;
  unassignedClubBehavior: UnassignedClubBehavior;
  totalSeasonRounds: number;
}

export interface FinanceAuditEntry {
  id: string;
  action:
    | "ledger_initialized"
    | "admin_adjustment_posted"
    | "entry_reversed"
    | "round_settled";
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface ClubFinanceState {
  federationId: string;
  clubId: string;
  clubName: string;
  currencySymbol: string;
  currentRoundNumber: number;
  entries: FinancialLedgerEntry[];
  auditLog: FinanceAuditEntry[];
  version: number;
}

export interface FinanceActor {
  federationId: string;
  clubId: string | null;
  displayName: string;
  role: UserFederationRole;
}

export type FinanceDomainErrorCode =
  | "FORBIDDEN_TENANT"
  | "FORBIDDEN_ROLE"
  | "ECONOMY_DISABLED"
  | "ECONOMY_FROZEN"
  | "MANUAL_ADJUSTMENT_DISABLED"
  | "INVALID_AMOUNT"
  | "INVALID_REASON"
  | "INVALID_CATEGORY"
  | "ENTRY_NOT_FOUND"
  | "ENTRY_NOT_REVERSIBLE"
  | "ALREADY_REVERSED"
  | "SEASON_COMPLETED"
  | "NEGATIVE_LIMIT_EXCEEDED";

export type FinanceActionResult =
  | {
      ok: true;
      state: ClubFinanceState;
      message: string;
      idempotentHit: boolean;
      postedEntryIds: string[];
    }
  | {
      ok: false;
      code: FinanceDomainErrorCode;
      message: string;
    };

export interface LedgerBalanceSummary {
  /** Caixa livre disponível imediatamente (soma exata de todos os signedAmount) */
  availableBalance: number;
  /** Valor reservado em escrow de lances ativos (soma exata de todos os escrowDelta) */
  escrowReserved: number;
  /** Saldo contábil total (availableBalance + escrowReserved) */
  accountingBalance: number;
  /** Poder máximo de lance considerando limite de saldo negativo */
  maxBidPower: number;
  /** Orçamento inicial registrado no lançamento de abertura */
  openingBalance: number;
  /** Soma operacional de créditos (excluindo abertura e movimentos de escrow) */
  totalOperationalCredits: number;
  /** Soma operacional de débitos (excluindo movimentos de escrow) */
  totalOperationalDebits: number;
  /** Fluxo operacional líquido da temporada (accountingBalance - openingBalance) */
  netSeasonFlow: number;
  entriesCount: number;
  reversalsCount: number;
  reversedEntryIds: Set<string>;
  runningBalanceById: Map<string, number>;
  /** Verificação explícita do invariante fundamental do ledger */
  integrityVerified: boolean;
  ledgerChecksum: string;
}

export interface PayrollPlayerRow {
  playerId: string;
  shirtNumber: number;
  name: string;
  position: SquadPlayer["position"];
  positionCategory: PositionCategory;
  overall: number;
  age: number;
  roundSalary: number;
  seasonSalary: number;
  remainingSeasonSalary: number;
  payrollSharePercent: number;
  marketValue: number;
  releaseClause: number;
  contractSeasonsLeft: number;
  contractOrigin: SquadPlayer["contractOrigin"];
  transferListing: SquadPlayer["transferListing"];
  goalsSeason: number;
  assistsSeason: number;
  matchesSeason: number;
  tierLabel: string;
}

export interface PayrollSectorBreakdown {
  category: PositionCategory;
  label: string;
  playersCount: number;
  roundSalary: number;
  sharePercent: number;
  averageOverall: number;
}

export interface ClubPayrollSummary {
  players: PayrollPlayerRow[];
  totalPlayersCount: number;
  totalRoundSalary: number;
  totalSeasonSalary: number;
  remainingSeasonSalary: number;
  salaryCapAmount: number;
  salaryCapUsagePercent: number;
  salaryCapHeadroom: number;
  isOverSalaryCap: boolean;
  payrollCoverageRounds: number | null;
  totalMarketValue: number;
  totalReleaseClauses: number;
  listedForMarketCount: number;
  sectorBreakdown: PayrollSectorBreakdown[];
  topEarners: PayrollPlayerRow[];
}

export interface RoundCashflowPoint {
  roundNumber: number;
  label: string;
  accountingBalance: number;
  availableBalance: number;
  credits: number;
  debits: number;
  netDelta: number;
}

export interface CategoryBreakdownItem {
  group: LedgerCategoryGroup;
  label: string;
  credits: number;
  debits: number;
  net: number;
  entriesCount: number;
}

export interface FinanceHealthAlert {
  id: string;
  severity: "error" | "warning" | "info" | "success";
  title: string;
  description: string;
}

export type ProjectionScenarioId =
  | "conservative"
  | "current_pace"
  | "title_contender";

export interface SeasonProjectionResult {
  scenarioId: ProjectionScenarioId;
  remainingRounds: number;
  currentAvailableBalance: number;
  currentAccountingBalance: number;
  projectedPayrollCost: number;
  projectedMatchBonuses: number;
  projectedFixedRevenue: number;
  projectedPositionPrize: number;
  projectedCupPrize: number;
  projectedNegativeFines: number;
  projectedEndBalance: number;
  projectedNetDelta: number;
  expectedWinRatePct: number;
  projectedFinalPosition: number;
}

export type TransferAcquisitionType = "buy" | "loan_in";
export type DepartureActionType = "sell" | "release";

export interface TransferSimulationInput {
  purchasePrice: number;
  targetOverall: number;
  acquisitionType: TransferAcquisitionType;
  departingPlayerIds: readonly string[];
  departureActionByPlayerId: Readonly<Record<string, DepartureActionType>>;
  customSalePriceByPlayerId: Readonly<Record<string, number>>;
}

export interface TransferSimulationResult {
  purchasePrice: number;
  marketTaxAmount: number;
  purchaseTotalCost: number;
  saleIncome: number;
  releaseRefundIncome: number;
  totalInflow: number;
  netCashDelta: number;
  projectedAvailableBalance: number;
  projectedMaxBidPower: number;
  targetPlayerRoundSalary: number;
  releasedRoundSalary: number;
  netRoundSalaryDelta: number;
  projectedRoundSalary: number;
  projectedSalaryCapUsagePercent: number;
  projectedPayrollCoverageRounds: number | null;
  verdict: "viable" | "caution" | "blocked";
  reasons: string[];
}

export type RoundMatchOutcome = "win" | "draw" | "loss";

export interface RoundSettlementPreviewLine {
  category: LedgerEntryCategory;
  direction: LedgerDirection;
  amount: number;
  signedAmount: number;
  description: string;
  counterpartyLabel: string;
}

export interface RoundSettlementPreview {
  nextRoundNumber: number;
  lines: RoundSettlementPreviewLine[];
  totalCredits: number;
  totalDebits: number;
  netDelta: number;
  projectedAvailableAfter: number;
}

export interface LeagueClubFinanceRow {
  clubId: string;
  clubName: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  managerName: string | null;
  isCurrentUserClub: boolean;
  isEconomyFrozen: boolean;
  isMasked: boolean;
  accountingBalance: number | null;
  estimatedRoundPayroll: number | null;
  transferMargin: number | null;
  salaryCapUsagePercent: number | null;
  averageOvr: number | null;
  standingPosition: number | null;
}

export const FINANCE_VIEW_DESCRIPTORS: ReadonlyArray<{
  key: FinanceViewTab;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: "overview",
    label: "Visão Geral",
    shortLabel: "Visão Geral",
    description: "Tesouraria, evolução de caixa por rodada e saúde financeira",
  },
  {
    key: "ledger",
    label: "Extrato (Ledger)",
    shortLabel: "Extrato",
    description: "Livro-razão append-only imutável com estornos e recibos",
  },
  {
    key: "payroll",
    label: "Folha & Teto",
    shortLabel: "Folha",
    description: "Salários por faixa OVR, teto salarial e peso por setor",
  },
  {
    key: "simulator",
    label: "Projeção & Simulador",
    shortLabel: "Simulador",
    description: "Previsão de fechamento, simulador de mercado e premiações",
  },
  {
    key: "league",
    label: "Liga & Tesouraria",
    shortLabel: "Liga",
    description: "Ranking financeiro da divisão, regras e ações da comissão",
  },
];

export const LEDGER_CATEGORY_META: Record<
  LedgerEntryCategory,
  {
    label: string;
    shortLabel: string;
    group: LedgerCategoryGroup;
    tone: "primary" | "secondary" | "tertiary" | "quaternary" | "muted";
  }
> = {
  opening_balance: {
    label: "Orçamento Inicial",
    shortLabel: "Abertura",
    group: "opening",
    tone: "secondary",
  },
  auction_win: {
    label: "Leilão Vencido",
    shortLabel: "Leilão",
    group: "transfers_auctions",
    tone: "tertiary",
  },
  transfer_in: {
    label: "Venda de Atleta",
    shortLabel: "Venda",
    group: "transfers_auctions",
    tone: "primary",
  },
  transfer_out: {
    label: "Compra no Mercado",
    shortLabel: "Compra",
    group: "transfers_auctions",
    tone: "tertiary",
  },
  salary_payroll: {
    label: "Folha Salarial",
    shortLabel: "Folha",
    group: "salaries",
    tone: "quaternary",
  },
  match_bonus: {
    label: "Bônus de Partida",
    shortLabel: "Bônus Jogo",
    group: "matches",
    tone: "primary",
  },
  match_penalty: {
    label: "Multa de Partida",
    shortLabel: "Multa Jogo",
    group: "matches",
    tone: "tertiary",
  },
  season_prize: {
    label: "Premiação de Liga",
    shortLabel: "Prêmio Liga",
    group: "prizes_revenue",
    tone: "primary",
  },
  cup_prize: {
    label: "Premiação de Copa",
    shortLabel: "Prêmio Copa",
    group: "prizes_revenue",
    tone: "primary",
  },
  fixed_revenue: {
    label: "Receita Fixa / Cota",
    shortLabel: "Cota Fixa",
    group: "prizes_revenue",
    tone: "secondary",
  },
  market_tax: {
    label: "Taxa de Mercado",
    shortLabel: "Taxa",
    group: "taxes_fines",
    tone: "tertiary",
  },
  release_refund: {
    label: "Reembolso Dispensa",
    shortLabel: "Reembolso",
    group: "transfers_auctions",
    tone: "primary",
  },
  escrow_hold: {
    label: "Reserva Escrow",
    shortLabel: "Escrow (-)",
    group: "escrow",
    tone: "quaternary",
  },
  escrow_release: {
    label: "Liberação Escrow",
    shortLabel: "Escrow (+)",
    group: "escrow",
    tone: "secondary",
  },
  admin_adjustment: {
    label: "Ajuste Administrativo",
    shortLabel: "Ajuste",
    group: "adjustments_reversals",
    tone: "secondary",
  },
  fine: {
    label: "Multa Disciplinar / Teto",
    shortLabel: "Multa",
    group: "taxes_fines",
    tone: "tertiary",
  },
  reversal: {
    label: "Estorno Auditado",
    shortLabel: "Estorno",
    group: "adjustments_reversals",
    tone: "quaternary",
  },
};

export const LEDGER_GROUP_LABELS: Record<LedgerCategoryGroup, string> = {
  opening: "Orçamento Inicial",
  transfers_auctions: "Mercado & Leilões",
  salaries: "Folha Salarial",
  matches: "Bônus de Partidas",
  prizes_revenue: "Cotas & Premiações",
  taxes_fines: "Taxas & Multas",
  escrow: "Reservas de Escrow",
  adjustments_reversals: "Ajustes & Estornos",
};

export const SALARY_CAP_ACTION_LABELS: Record<SalaryCapExceedAction, string> = {
  block_signings: "Bloqueia novas contratações e lances",
  fine: "Aplica multa automática por rodada",
  points_deduction: "Dedução de pontos na classificação",
};

export const PROJECTION_SCENARIO_META: ReadonlyArray<{
  id: ProjectionScenarioId;
  label: string;
  description: string;
  winRatePct: number;
  drawRatePct: number;
  avgGoalsFor: number;
  cleanSheetPct: number;
}> = [
  {
    id: "conservative",
    label: "Conservador",
    description: "Campanha de meio de tabela com margem de segurança.",
    winRatePct: 35,
    drawRatePct: 30,
    avgGoalsFor: 1.1,
    cleanSheetPct: 25,
  },
  {
    id: "current_pace",
    label: "Ritmo Atual",
    description: "Projeta a continuidade da campanha atual do clube.",
    winRatePct: 55,
    drawRatePct: 25,
    avgGoalsFor: 1.7,
    cleanSheetPct: 35,
  },
  {
    id: "title_contender",
    label: "Disputa de Título",
    description: "Aproveitamento de ponta e premiação máxima na divisão.",
    winRatePct: 75,
    drawRatePct: 15,
    avgGoalsFor: 2.3,
    cleanSheetPct: 45,
  },
];

const SECTOR_LABELS: Record<PositionCategory, string> = {
  GK: "Goleiros",
  DEF: "Defensores",
  MID: "Meio-Campistas",
  FWD: "Atacantes",
};

const REVERSIBLE_EXCLUDED_CATEGORIES = new Set<LedgerEntryCategory>([
  "opening_balance",
  "reversal",
]);

const ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES = new Set<LedgerEntryCategory>([
  "admin_adjustment",
  "fine",
  "match_bonus",
  "season_prize",
  "cup_prize",
]);

function hashString32(input: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function seededInt(seed: string, min: number, max: number): number {
  if (max <= min) return min;
  const h = hashString32(seed);
  return min + (h % (max - min + 1));
}

function roundToStep(value: number, step: number): number {
  if (step <= 1) return Math.trunc(value);
  return Math.round(value / step) * step;
}

export function isFinanceViewTab(value: string): value is FinanceViewTab {
  return (
    value === "overview" ||
    value === "ledger" ||
    value === "payroll" ||
    value === "simulator" ||
    value === "league"
  );
}

export function formatFinanceCurrency(amount: number, symbol: string): string {
  return formatCurrencyAmount(Math.trunc(amount), symbol);
}

export function formatFinanceCompact(amount: number, symbol: string): string {
  return formatCompactCurrencyAmount(Math.trunc(amount), symbol);
}

export function formatSignedFinanceCurrency(
  signedAmount: number,
  symbol: string,
): string {
  const intVal = Math.trunc(signedAmount);
  if (intVal > 0) {
    return `+${formatCurrencyAmount(intVal, symbol)}`;
  }
  return formatCurrencyAmount(intVal, symbol);
}

export function formatLedgerTimestampBr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Sao_Paulo",
  }).formatToParts(date);

  const day = parts.find((p) => p.type === "day")?.value ?? "00";
  const month = parts.find((p) => p.type === "month")?.value ?? "00";
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${day}/${month} ${hour}:${minute}`;
}

export function resolvePlayerRoundSalary(
  overall: number,
  tiers: readonly OvrSalaryTier[],
): { salaryPerRound: number; tierLabel: string } {
  const intOvr = Math.trunc(overall);
  for (const tier of tiers) {
    if (intOvr >= tier.minOverall && intOvr <= tier.maxOverall) {
      return {
        salaryPerRound: Math.max(0, Math.trunc(tier.salaryPerRound)),
        tierLabel: `OVR ${tier.minOverall}–${tier.maxOverall}`,
      };
    }
  }
  const sorted = [...tiers].sort((a, b) => a.minOverall - b.minOverall);
  const fallback = sorted[0];
  if (fallback) {
    return {
      salaryPerRound: Math.max(0, Math.trunc(fallback.salaryPerRound)),
      tierLabel: `OVR ${fallback.minOverall}–${fallback.maxOverall}`,
    };
  }
  return { salaryPerRound: 20_000, tierLabel: "Base" };
}

/**
 * Constrói a política econômica ativa da federação combinando:
 * 1) Metadados oficiais do catálogo / cenário
 * 2) Sobrescrita opcional vinda do Passo 03 do Wizard de criação
 */
export function buildFederationFinancePolicy(params: {
  scenario: FederationOnboardingScenario;
  club: OnboardingClub | null;
  wizardConfigOverride?: Partial<FinancesConfig> | null;
}): FederationFinancePolicy {
  const { scenario, club, wizardConfigOverride = null } = params;
  const metadata = getFederationCatalogMetadata(scenario.federationId);
  const rawEconomyModel = metadata.economyModel ?? "Ledger + Leilão";
  const isNoEconomy =
    rawEconomyModel.toLowerCase().includes("sem economia") &&
    !wizardConfigOverride;

  const targetDivision =
    scenario.divisions.find((d) => d.id === club?.divisionId) ??
    scenario.divisions[0] ?? {
      id: "div-1",
      name: "Divisão Principal",
      acronym: "D1",
      divisionLevel: 1,
      color: "#9cff93",
      clubsCount: Math.max(8, scenario.clubs.length),
    };

  const clubsInDivision = Math.max(
    6,
    scenario.clubs.filter((c) => c.divisionId === targetDivision.id).length ||
      targetDivision.clubsCount,
  );
  const totalSeasonRounds = Math.min(38, Math.max(14, (clubsInDivision - 1) * 2));

  const divisionLevel = club?.divisionLevel ?? targetDivision.divisionLevel ?? 1;
  const defaultSalaryCap =
    divisionLevel === 1
      ? 2_850_000
      : divisionLevel === 2
        ? 2_150_000
        : 1_650_000;

  const defaultPositionPrizes = createDefaultDivisionPositionPrizes({
    id: targetDivision.id,
    divisionLevel,
    clubsCount: Math.max(targetDivision.clubsCount, clubsInDivision),
  });

  const cupPrizes: CupPrizePolicyItem[] = (scenario.cups ?? []).map((cup) => {
    const wizardCup = wizardConfigOverride?.cupPrizesByCup?.[cup.id];
    return {
      cupId: cup.id,
      cupName: cup.name,
      acronym: cup.acronym,
      config:
        wizardCup ??
        createDefaultCupPrizeConfig({
          category: cup.category,
          totalSlots: cup.totalSlots,
        }),
    };
  });

  const wizardDivisionPrizes =
    wizardConfigOverride?.positionPrizesByDivision?.[targetDivision.id];

  const isCasual = scenario.federationId === "3";
  const isCompetitiveMlb =
    scenario.federationId === "1" || scenario.federationId === "5";

  const currencySymbol = (
    wizardConfigOverride?.currencySymbol ??
    club?.currencySymbol ??
    scenario.currencySymbol ??
    "€"
  ).trim() || "€";

  const ovrSalaryTiers =
    wizardConfigOverride?.ovrSalaryTiers &&
    wizardConfigOverride.ovrSalaryTiers.length > 0
      ? wizardConfigOverride.ovrSalaryTiers.map((tier) => ({ ...tier }))
      : cloneDefaultOvrSalaryTiers();

  return {
    federationId: scenario.federationId,
    economyEnabled: !isNoEconomy,
    disabledReason: isNoEconomy
      ? `A federação ${scenario.federationName} opera no formato "${rawEconomyModel}", sem ledger financeiro ou salários ativos.`
      : null,
    economyModelLabel: rawEconomyModel,
    currencySymbol,
    budgetMode: wizardConfigOverride?.budgetMode ?? "by_division",
    initialClubBudget: Math.trunc(club?.budget ?? 120_000_000),
    seasonRolloverMode:
      wizardConfigOverride?.seasonRolloverMode ?? "accumulate",
    balanceCap: wizardConfigOverride?.balanceCap ?? null,
    reserveBalanceOnBid:
      wizardConfigOverride?.reserveBalanceOnBid ?? true,
    negativeBalanceMode:
      wizardConfigOverride?.negativeBalanceMode ??
      (isCasual ? "allow_up_to_limit" : "block"),
    negativeBalanceLimit: Math.trunc(
      wizardConfigOverride?.negativeBalanceLimit ?? 15_000_000,
    ),
    negativeBalanceRoundFineEnabled:
      wizardConfigOverride?.negativeBalanceRoundFineEnabled ?? isCompetitiveMlb,
    negativeBalanceRoundFineAmount: Math.trunc(
      wizardConfigOverride?.negativeBalanceRoundFineAmount ?? 1_000_000,
    ),
    salariesEnabled: wizardConfigOverride?.salariesEnabled ?? true,
    salaryBillingCycle:
      wizardConfigOverride?.salaryBillingCycle ?? "per_closed_round",
    loanSalaryPayer:
      wizardConfigOverride?.loanSalaryPayer ?? "receiving_club",
    ovrSalaryTiers,
    salaryCapEnabled:
      wizardConfigOverride?.salaryCapEnabled ?? isCompetitiveMlb,
    salaryCapAmount: Math.trunc(
      wizardConfigOverride?.salaryCapAmount ?? defaultSalaryCap,
    ),
    salaryCapExceedAction:
      wizardConfigOverride?.salaryCapExceedAction ??
      (scenario.federationId === "5" ? "fine" : "block_signings"),
    salaryCapFineAmount: Math.trunc(
      wizardConfigOverride?.salaryCapFineAmount ?? 2_500_000,
    ),
    salaryCapPointsDeduction: Math.trunc(
      wizardConfigOverride?.salaryCapPointsDeduction ?? 3,
    ),
    winBonusEnabled: wizardConfigOverride?.winBonusEnabled ?? true,
    winBonusAmount: Math.trunc(
      wizardConfigOverride?.winBonusAmount ??
        (divisionLevel === 1 ? 650_000 : 450_000),
    ),
    drawBonusEnabled: wizardConfigOverride?.drawBonusEnabled ?? true,
    drawBonusAmount: Math.trunc(
      wizardConfigOverride?.drawBonusAmount ??
        (divisionLevel === 1 ? 250_000 : 180_000),
    ),
    goalScoredBonusEnabled:
      wizardConfigOverride?.goalScoredBonusEnabled ?? true,
    goalScoredBonusAmount: Math.trunc(
      wizardConfigOverride?.goalScoredBonusAmount ?? 100_000,
    ),
    cleanSheetBonusEnabled:
      wizardConfigOverride?.cleanSheetBonusEnabled ?? true,
    cleanSheetBonusAmount: Math.trunc(
      wizardConfigOverride?.cleanSheetBonusAmount ?? 300_000,
    ),
    lossPenaltyEnabled: wizardConfigOverride?.lossPenaltyEnabled ?? false,
    lossPenaltyAmount: Math.trunc(
      wizardConfigOverride?.lossPenaltyAmount ?? 150_000,
    ),
    fixedRoundRevenueEnabled:
      wizardConfigOverride?.fixedRoundRevenueEnabled ?? true,
    fixedRoundRevenueAmount: Math.trunc(
      wizardConfigOverride?.fixedRoundRevenueAmount ??
        (divisionLevel === 1 ? 850_000 : 550_000),
    ),
    marketPurchaseTaxEnabled:
      wizardConfigOverride?.marketPurchaseTaxEnabled ?? isCompetitiveMlb,
    marketPurchaseTaxPct: Math.trunc(
      wizardConfigOverride?.marketPurchaseTaxPct ?? 5,
    ),
    playerReleaseRefundMode:
      wizardConfigOverride?.playerReleaseRefundMode ?? "percentage",
    playerReleaseRefundPct: Math.trunc(
      wizardConfigOverride?.playerReleaseRefundPct ?? 40,
    ),
    positionPrizesEnabled: wizardConfigOverride?.positionPrizesEnabled ?? true,
    divisionPositionPrizes:
      wizardDivisionPrizes && wizardDivisionPrizes.length > 0
        ? wizardDivisionPrizes.map((tier) => ({ ...tier }))
        : defaultPositionPrizes,
    cupPrizesEnabled:
      wizardConfigOverride?.cupPrizesEnabled ?? cupPrizes.length > 0,
    cupPrizes,
    topScorerPrizeEnabled: wizardConfigOverride?.topScorerPrizeEnabled ?? true,
    topScorerPrizeAmount: Math.trunc(
      wizardConfigOverride?.topScorerPrizeAmount ?? 3_500_000,
    ),
    bestGoalkeeperPrizeEnabled:
      wizardConfigOverride?.bestGoalkeeperPrizeEnabled ?? true,
    bestGoalkeeperPrizeAmount: Math.trunc(
      wizardConfigOverride?.bestGoalkeeperPrizeAmount ?? 2_500_000,
    ),
    fairPlayPrizeEnabled: wizardConfigOverride?.fairPlayPrizeEnabled ?? true,
    fairPlayPrizeAmount: Math.trunc(
      wizardConfigOverride?.fairPlayPrizeAmount ?? 2_000_000,
    ),
    prizePayoutTiming:
      wizardConfigOverride?.prizePayoutTiming ?? "on_competition_end",
    balanceVisibility:
      wizardConfigOverride?.balanceVisibility ??
      (scenario.federationId === "5" ? "public" : "public"),
    manualAdminAdjustmentEnabled:
      wizardConfigOverride?.manualAdminAdjustmentEnabled ?? true,
    unassignedClubBehavior:
      wizardConfigOverride?.unassignedClubBehavior ?? "frozen_economy",
    totalSeasonRounds,
  };
}

function buildRoundTimestamp(roundNumber: number, offsetMinutes: number): string {
  // Base determinística de início da temporada (sem Date.now())
  const baseMs = Date.UTC(2026, 9, 10, 20, 0, 0);
  const roundMs = roundNumber * 4 * 24 * 60 * 60 * 1000;
  const offsetMs = offsetMinutes * 60 * 1000;
  return new Date(baseMs + roundMs + offsetMs).toISOString();
}

/**
 * Constrói o livro-razão inicial determinístico (append-only) do clube,
 * garantindo que o saldo contábil resultante seja exatamente igual ao `club.budget`.
 */
export function buildInitialClubFinanceState(params: {
  federationId: string;
  club: OnboardingClub;
  policy: FederationFinancePolicy;
  squadPlayers?: readonly SquadPlayer[];
  trainingState?: ClubTrainingState | null;
  allClubs?: readonly OnboardingClub[];
}): ClubFinanceState {
  const {
    federationId,
    club,
    policy,
    squadPlayers: providedPlayers,
    trainingState = null,
    allClubs = [],
  } = params;

  const roster =
    providedPlayers && providedPlayers.length > 0
      ? providedPlayers
      : buildClubSquadRoster({
          club,
          federationId,
          trainingState,
        });

  const roundSalaryTotal = policy.salariesEnabled
    ? roster.reduce(
        (acc, p) =>
          acc + resolvePlayerRoundSalary(p.overall, policy.ovrSalaryTiers).salaryPerRound,
        0,
      )
    : 0;

  const currentRoundNumber = Math.min(
    policy.totalSeasonRounds,
    Math.max(0, club.standing?.played ?? 0),
  );

  const rivals = allClubs.filter((c) => c.id !== club.id);
  const pickRivalName = (idx: number): string =>
    rivals[idx % Math.max(1, rivals.length)]?.name ?? `Clube Rival ${idx + 1}`;

  interface DraftEntry {
    direction: LedgerDirection;
    amount: number;
    escrowDelta: number;
    category: LedgerEntryCategory;
    description: string;
    causeRef: string;
    counterpartyLabel: string;
    actorName: string;
    actorRole: UserFederationRole | "system";
    idempotencyKey: string;
    reversedEntryId: string | null;
    roundNumber: number | null;
    createdAtIso: string;
    metadata: Record<string, string | number | boolean>;
  }

  const operationalEntries: DraftEntry[] = [];
  const seedBase = `${federationId}:${club.id}`;

  // 1. Movimentações de pré-temporada (leilão / transferências) quando a temporada já avançou
  const topStar = [...roster].sort((a, b) => b.overall - a.overall)[0];
  const secondaryStar = [...roster].sort((a, b) => b.overall - a.overall)[2] ?? topStar;

  if (currentRoundNumber > 0 && topStar) {
    const auctionFee = roundToStep(
      Math.max(6_500_000, Math.min(24_000_000, Math.trunc(topStar.marketValue * 0.72))),
      500_000,
    );
    operationalEntries.push({
      direction: "debit",
      amount: auctionFee,
      escrowDelta: 0,
      category: "auction_win",
      description: `Arremate em leilão ao vivo: ${topStar.name} (OVR ${topStar.overall})`,
      causeRef: `auction:${federationId}:${topStar.id}`,
      counterpartyLabel: "Sala de Leilões • Federação",
      actorName: "Servidor de Leilões",
      actorRole: "system",
      idempotencyKey: `seed:${seedBase}:auction-win-1`,
      reversedEntryId: null,
      roundNumber: 0,
      createdAtIso: buildRoundTimestamp(0, 45),
      metadata: {
        playerName: topStar.name,
        playerOverall: topStar.overall,
        position: topStar.position,
      },
    });

    if (policy.marketPurchaseTaxEnabled && policy.marketPurchaseTaxPct > 0) {
      const taxAmount = Math.max(
        50_000,
        Math.trunc((auctionFee * policy.marketPurchaseTaxPct) / 100),
      );
      operationalEntries.push({
        direction: "debit",
        amount: taxAmount,
        escrowDelta: 0,
        category: "market_tax",
        description: `Taxa de registro de transferência (${policy.marketPurchaseTaxPct}%) — ${topStar.name}`,
        causeRef: `tax:auction:${topStar.id}`,
        counterpartyLabel: "Tesouraria da Federação",
        actorName: "Motor Financeiro",
        actorRole: "system",
        idempotencyKey: `seed:${seedBase}:market-tax-1`,
        reversedEntryId: null,
        roundNumber: 0,
        createdAtIso: buildRoundTimestamp(0, 46),
        metadata: { taxPct: policy.marketPurchaseTaxPct, baseAmount: auctionFee },
      });
    }

    // Uma venda de atleta para equilíbrio de fluxo
    const saleAmount = roundToStep(
      Math.max(5_000_000, Math.min(18_500_000, Math.trunc((secondaryStar?.marketValue ?? 12_000_000) * 0.65))),
      500_000,
    );
    const buyerClub = pickRivalName(1);
    operationalEntries.push({
      direction: "credit",
      amount: saleAmount,
      escrowDelta: 0,
      category: "transfer_in",
      description: `Venda definitiva na janela de pré-temporada para ${buyerClub}`,
      causeRef: `transfer:${federationId}:sale-preseason`,
      counterpartyLabel: buyerClub,
      actorName: club.managerName ?? "Diretoria do Clube",
      actorRole: "member",
      idempotencyKey: `seed:${seedBase}:transfer-sale-1`,
      reversedEntryId: null,
      roundNumber: 0,
      createdAtIso: buildRoundTimestamp(0, 120),
      metadata: { counterpartyClub: buyerClub, window: "Pré-Temporada" },
    });
  }

  // 2. Distribuição determinística das rodadas já disputadas (1..currentRoundNumber)
  const wins = club.standing?.wins ?? 0;
  const draws = club.standing?.draws ?? 0;

  // Monta sequência de resultados compatível com wins/draws/losses e intercala deterministicamente
  const taggedOutcomes: Array<{ outcome: RoundMatchOutcome; sortKey: number }> = [];
  for (let r = 0; r < currentRoundNumber; r += 1) {
    const outcome: RoundMatchOutcome =
      r < wins ? "win" : r < wins + draws ? "draw" : "loss";
    taggedOutcomes.push({
      outcome,
      sortKey: hashString32(`${seedBase}:ord:${r}:${outcome}`),
    });
  }
  taggedOutcomes.sort((a, b) => a.sortKey - b.sortKey);
  const roundOutcomes: RoundMatchOutcome[] = taggedOutcomes.map(
    (item) => item.outcome,
  );

  // Se cobrança salarial for parcela única no início da temporada
  if (
    policy.salariesEnabled &&
    policy.salaryBillingCycle === "season_upfront" &&
    roundSalaryTotal > 0 &&
    currentRoundNumber > 0
  ) {
    const upfrontTotal = roundSalaryTotal * policy.totalSeasonRounds;
    operationalEntries.push({
      direction: "debit",
      amount: upfrontTotal,
      escrowDelta: 0,
      category: "salary_payroll",
      description: `Folha salarial anual (${roster.length} atletas × ${policy.totalSeasonRounds} rodadas)`,
      causeRef: `payroll:${federationId}:season-upfront`,
      counterpartyLabel: "Elenco Profissional",
      actorName: "Motor Financeiro",
      actorRole: "system",
      idempotencyKey: `seed:${seedBase}:payroll-upfront`,
      reversedEntryId: null,
      roundNumber: 1,
      createdAtIso: buildRoundTimestamp(1, 5),
      metadata: {
        playersCount: roster.length,
        rounds: policy.totalSeasonRounds,
      },
    });
  }

  for (let idx = 0; idx < currentRoundNumber; idx += 1) {
    const round = idx + 1;
    const outcome = roundOutcomes[idx] ?? "draw";
    const rivalName = pickRivalName(round + 1);
    const goalsFor =
      outcome === "win"
        ? seededInt(`${seedBase}:gf:${round}`, 1, 4)
        : outcome === "draw"
          ? seededInt(`${seedBase}:gf:${round}`, 0, 2)
          : seededInt(`${seedBase}:gf:${round}`, 0, 1);
    const goalsAgainst =
      outcome === "win"
        ? Math.max(0, goalsFor - seededInt(`${seedBase}:gd:${round}`, 1, Math.max(1, goalsFor)))
        : outcome === "draw"
          ? goalsFor
          : goalsFor + seededInt(`${seedBase}:gd:${round}`, 1, 2);

    // Receita fixa da rodada
    if (policy.fixedRoundRevenueEnabled && policy.fixedRoundRevenueAmount > 0) {
      operationalEntries.push({
        direction: "credit",
        amount: policy.fixedRoundRevenueAmount,
        escrowDelta: 0,
        category: "fixed_revenue",
        description: `Cota fixa da Rodada ${String(round).padStart(2, "0")} — ${club.divisionName}`,
        causeRef: `round:${round}:fixed-revenue`,
        counterpartyLabel: "Direitos & Patrocínio da Liga",
        actorName: "Motor Financeiro",
        actorRole: "system",
        idempotencyKey: `seed:${seedBase}:r${round}:fixed`,
        reversedEntryId: null,
        roundNumber: round,
        createdAtIso: buildRoundTimestamp(round, 10),
        metadata: { division: club.divisionName, round },
      });
    }

    // Bônus ou multa da partida
    let matchBonus = 0;
    const bonusParts: string[] = [];
    if (outcome === "win" && policy.winBonusEnabled && policy.winBonusAmount > 0) {
      matchBonus += policy.winBonusAmount;
      bonusParts.push("vitória");
    } else if (outcome === "draw" && policy.drawBonusEnabled && policy.drawBonusAmount > 0) {
      matchBonus += policy.drawBonusAmount;
      bonusParts.push("empate");
    }
    if (policy.goalScoredBonusEnabled && goalsFor > 0 && policy.goalScoredBonusAmount > 0) {
      matchBonus += goalsFor * policy.goalScoredBonusAmount;
      bonusParts.push(`${goalsFor} gol(s)`);
    }
    if (policy.cleanSheetBonusEnabled && goalsAgainst === 0 && policy.cleanSheetBonusAmount > 0) {
      matchBonus += policy.cleanSheetBonusAmount;
      bonusParts.push("sem sofrer gols");
    }

    if (matchBonus > 0) {
      const resultVerb =
        outcome === "win" ? "Vitória" : outcome === "draw" ? "Empate" : "Bônus ofensivo";
      operationalEntries.push({
        direction: "credit",
        amount: matchBonus,
        escrowDelta: 0,
        category: "match_bonus",
        description: `${resultVerb} ${goalsFor}×${goalsAgainst} vs ${rivalName} (${bonusParts.join(" + ")})`,
        causeRef: `match:${federationId}:r${round}:${club.id}`,
        counterpartyLabel: `Premiação de Partida • ${club.divisionName}`,
        actorName: "Súmula Confirmada",
        actorRole: "system",
        idempotencyKey: `seed:${seedBase}:r${round}:match-bonus`,
        reversedEntryId: null,
        roundNumber: round,
        createdAtIso: buildRoundTimestamp(round, 25),
        metadata: {
          opponent: rivalName,
          score: `${goalsFor}x${goalsAgainst}`,
          outcome,
          goalsFor,
          goalsAgainst,
        },
      });
    }

    if (outcome === "loss" && policy.lossPenaltyEnabled && policy.lossPenaltyAmount > 0) {
      operationalEntries.push({
        direction: "debit",
        amount: policy.lossPenaltyAmount,
        escrowDelta: 0,
        category: "match_penalty",
        description: `Penalidade por derrota ${goalsFor}×${goalsAgainst} vs ${rivalName}`,
        causeRef: `match:${federationId}:r${round}:${club.id}:penalty`,
        counterpartyLabel: "Tesouraria da Federação",
        actorName: "Motor Financeiro",
        actorRole: "system",
        idempotencyKey: `seed:${seedBase}:r${round}:match-penalty`,
        reversedEntryId: null,
        roundNumber: round,
        createdAtIso: buildRoundTimestamp(round, 26),
        metadata: { opponent: rivalName, score: `${goalsFor}x${goalsAgainst}` },
      });
    }

    // Folha salarial por rodada fechada
    if (
      policy.salariesEnabled &&
      policy.salaryBillingCycle === "per_closed_round" &&
      roundSalaryTotal > 0
    ) {
      operationalEntries.push({
        direction: "debit",
        amount: roundSalaryTotal,
        escrowDelta: 0,
        category: "salary_payroll",
        description: `Folha salarial — Rodada ${String(round).padStart(2, "0")} (${roster.length} atletas)`,
        causeRef: `payroll:${federationId}:r${round}`,
        counterpartyLabel: "Elenco Profissional",
        actorName: "Motor Financeiro",
        actorRole: "system",
        idempotencyKey: `seed:${seedBase}:r${round}:payroll`,
        reversedEntryId: null,
        roundNumber: round,
        createdAtIso: buildRoundTimestamp(round, 40),
        metadata: { playersCount: roster.length, round },
      });
    }

    // Evento de meio de temporada na rodada 5: bônus de fase de copa
    if (round === 5 && policy.cupPrizesEnabled && policy.cupPrizes.length > 0) {
      const mainCup = policy.cupPrizes[0]!;
      const stageBonus = roundToStep(
        Math.max(1_000_000, Math.trunc(mainCup.config.championAmount * 0.15)),
        250_000,
      );
      operationalEntries.push({
        direction: "credit",
        amount: stageBonus,
        escrowDelta: 0,
        category: "cup_prize",
        description: `Avanço de fase — ${mainCup.cupName}`,
        causeRef: `cup:${mainCup.cupId}:stage-advance`,
        counterpartyLabel: mainCup.cupName,
        actorName: "Comissão de Competições",
        actorRole: "system",
        idempotencyKey: `seed:${seedBase}:cup-stage-1`,
        reversedEntryId: null,
        roundNumber: round,
        createdAtIso: buildRoundTimestamp(round, 75),
        metadata: { cupName: mainCup.cupName, cupId: mainCup.cupId },
      });
    }
  }

  // Calcula saldo líquido operacional para calibrar o orçamento inicial
  // de modo que `accountingBalance === club.budget` no estado inicial
  let netOperationalFlow = 0;
  for (const item of operationalEntries) {
    netOperationalFlow += item.direction === "credit" ? item.amount : -item.amount;
  }

  const targetBudget = Math.max(1_000_000, Math.trunc(club.budget));
  const openingAmount = Math.max(10_000_000, targetBudget - netOperationalFlow);

  // Reserva de escrow ativa em leilão ao vivo (se política reserva saldo e clube não está congelado)
  const escrowEntries: DraftEntry[] = [];
  if (
    policy.economyEnabled &&
    policy.reserveBalanceOnBid &&
    !club.isEconomyFrozen &&
    currentRoundNumber > 0
  ) {
    const escrowAmount = roundToStep(
      Math.min(8_500_000, Math.max(3_500_000, Math.trunc(targetBudget * 0.05))),
      500_000,
    );
    if (escrowAmount > 0 && targetBudget > escrowAmount + 5_000_000) {
      escrowEntries.push({
        direction: "debit",
        amount: escrowAmount,
        escrowDelta: escrowAmount,
        category: "escrow_hold",
        description: "Reserva de lance ativo no Leilão ao Vivo (Lote #14 — Meia-Atacante)",
        causeRef: `auction:${federationId}:live-lot-14`,
        counterpartyLabel: "Escrow • Leilões Ativos",
        actorName: club.managerName ?? "Você (Técnico)",
        actorRole: "member",
        idempotencyKey: `seed:${seedBase}:escrow-hold-lot14`,
        reversedEntryId: null,
        roundNumber: currentRoundNumber,
        createdAtIso: buildRoundTimestamp(currentRoundNumber, 150),
        metadata: { auctionLot: "#14", reserveMode: "escrow_active" },
      });
    }
  }

  const openingEntry: DraftEntry = {
    direction: "credit",
    amount: openingAmount,
    escrowDelta: 0,
    category: "opening_balance",
    description: `Orçamento inicial da temporada — ${club.divisionName}`,
    causeRef: `season-opening:${federationId}:${club.id}`,
    counterpartyLabel: "Fundo Inicial da Federação",
    actorName: "Comissão Organizadora",
    actorRole: "system",
    idempotencyKey: `seed:${seedBase}:opening-balance`,
    reversedEntryId: null,
    roundNumber: 0,
    createdAtIso: buildRoundTimestamp(0, 0),
    metadata: { division: club.divisionName, budgetMode: policy.budgetMode },
  };

  const allDrafts = [openingEntry, ...operationalEntries, ...escrowEntries];

  const entries: FinancialLedgerEntry[] = allDrafts.map((item, idx) => {
    const seq = idx + 1;
    const signedAmount =
      item.direction === "credit" ? item.amount : -item.amount;
    return {
      id: `ldg-${federationId}-${club.id}-${String(seq).padStart(4, "0")}`,
      federationId,
      clubId: club.id,
      sequence: seq,
      direction: item.direction,
      amount: item.amount,
      signedAmount,
      escrowDelta: item.escrowDelta,
      category: item.category,
      description: item.description,
      causeRef: item.causeRef,
      counterpartyLabel: item.counterpartyLabel,
      actorName: item.actorName,
      actorRole: item.actorRole,
      idempotencyKey: item.idempotencyKey,
      reversedEntryId: item.reversedEntryId,
      roundNumber: item.roundNumber,
      createdAtIso: item.createdAtIso,
      metadata: item.metadata,
    };
  });

  const auditLog: FinanceAuditEntry[] = [
    {
      id: `fin-audit-${federationId}-${club.id}-init`,
      action: "ledger_initialized",
      actorName: "Motor Financeiro",
      summary: `Ledger imutável sincronizado com ${entries.length} lançamentos auditados (${currentRoundNumber} rodadas fechadas).`,
      timestampIso: entries[entries.length - 1]?.createdAtIso ?? buildRoundTimestamp(0, 0),
    },
  ];

  return {
    federationId,
    clubId: club.id,
    clubName: club.name,
    currencySymbol: policy.currencySymbol,
    currentRoundNumber,
    entries,
    auditLog,
    version: 1,
  };
}

function computeLedgerChecksum(entries: readonly FinancialLedgerEntry[]): string {
  const signature = entries
    .map(
      (e) =>
        `${e.sequence}:${e.id}:${e.signedAmount}:${e.escrowDelta}:${e.idempotencyKey}:${e.reversedEntryId ?? ""}`,
    )
    .join("|");
  const h1 = hashString32(signature).toString(16).toUpperCase().padStart(8, "0");
  const h2 = hashString32(`${signature}#legacy-ledger`)
    .toString(16)
    .toUpperCase()
    .padStart(8, "0");
  return `LDG-${h1.slice(0, 4)}-${h2.slice(0, 4)}`;
}

/**
 * Deriva TODOS os saldos exclusivamente da soma dos lançamentos do ledger.
 * Invariante: availableBalance === sum(signedAmount), escrowReserved === sum(escrowDelta),
 * accountingBalance === availableBalance + escrowReserved.
 */
export function computeLedgerBalances(
  entries: readonly FinancialLedgerEntry[],
  policy: Pick<FederationFinancePolicy, "negativeBalanceMode" | "negativeBalanceLimit">,
): LedgerBalanceSummary {
  let availableBalance = 0;
  let escrowReserved = 0;
  let openingBalance = 0;
  let totalOperationalCredits = 0;
  let totalOperationalDebits = 0;
  let reversalsCount = 0;
  let integrityVerified = true;

  const reversedEntryIds = new Set<string>();
  const runningBalanceById = new Map<string, number>();
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  let expectedSequence = 1;

  for (const entry of entries) {
    const expectedSigned =
      entry.direction === "credit" ? entry.amount : -entry.amount;
    if (
      !Number.isInteger(entry.amount) ||
      entry.amount <= 0 ||
      entry.signedAmount !== expectedSigned ||
      !Number.isInteger(entry.escrowDelta) ||
      entry.sequence !== expectedSequence ||
      seenIds.has(entry.id) ||
      seenKeys.has(entry.idempotencyKey)
    ) {
      integrityVerified = false;
    }

    if (entry.category === "reversal") {
      if (
        !entry.reversedEntryId ||
        !seenIds.has(entry.reversedEntryId) ||
        reversedEntryIds.has(entry.reversedEntryId)
      ) {
        integrityVerified = false;
      }
    } else if (entry.reversedEntryId !== null) {
      integrityVerified = false;
    }

    seenIds.add(entry.id);
    seenKeys.add(entry.idempotencyKey);
    expectedSequence += 1;

    availableBalance += entry.signedAmount;
    escrowReserved += entry.escrowDelta;
    if (escrowReserved < 0) {
      integrityVerified = false;
    }
    runningBalanceById.set(entry.id, availableBalance);

    if (entry.category === "opening_balance") {
      openingBalance += entry.signedAmount;
    } else if (entry.category === "reversal") {
      reversalsCount += 1;
      if (entry.reversedEntryId) {
        reversedEntryIds.add(entry.reversedEntryId);
      }
      if (entry.escrowDelta === 0) {
        if (entry.signedAmount > 0) totalOperationalCredits += entry.signedAmount;
        else totalOperationalDebits += Math.abs(entry.signedAmount);
      }
    } else if (
      entry.category !== "escrow_hold" &&
      entry.category !== "escrow_release"
    ) {
      if (entry.signedAmount > 0) {
        totalOperationalCredits += entry.signedAmount;
      } else {
        totalOperationalDebits += Math.abs(entry.signedAmount);
      }
    }
  }

  if (escrowReserved < 0) {
    integrityVerified = false;
  }

  const accountingBalance = availableBalance + escrowReserved;
  const negativeBuffer =
    policy.negativeBalanceMode === "allow_up_to_limit"
      ? Math.max(0, Math.trunc(policy.negativeBalanceLimit))
      : 0;
  const maxBidPower = Math.max(0, availableBalance + negativeBuffer);
  const netSeasonFlow = accountingBalance - openingBalance;

  return {
    availableBalance,
    escrowReserved,
    accountingBalance,
    maxBidPower,
    openingBalance,
    totalOperationalCredits,
    totalOperationalDebits,
    netSeasonFlow,
    entriesCount: entries.length,
    reversalsCount,
    reversedEntryIds,
    runningBalanceById,
    integrityVerified,
    ledgerChecksum: computeLedgerChecksum(entries),
  };
}

/**
 * Calcula folha salarial detalhada do elenco sob as faixas OVR da federação.
 */
export function computeClubPayrollSummary(params: {
  players: readonly SquadPlayer[];
  policy: FederationFinancePolicy;
  currentRoundNumber: number;
  availableBalance: number;
}): ClubPayrollSummary {
  const { players, policy, currentRoundNumber, availableBalance } = params;
  const remainingRounds = Math.max(
    0,
    policy.totalSeasonRounds - currentRoundNumber,
  );

  const rawRows = players.map((player) => {
    const resolved = policy.salariesEnabled
      ? resolvePlayerRoundSalary(player.overall, policy.ovrSalaryTiers)
      : { salaryPerRound: 0, tierLabel: "Sem salários" };
    const roundSalary = resolved.salaryPerRound;
    const seasonSalary = roundSalary * policy.totalSeasonRounds;
    const remainingSeasonSalary =
      policy.salaryBillingCycle === "season_upfront" && currentRoundNumber > 0
        ? 0
        : roundSalary * remainingRounds;

    return {
      playerId: player.id,
      shirtNumber: player.shirtNumber,
      name: player.name,
      position: player.position,
      positionCategory: player.positionCategory,
      overall: player.overall,
      age: player.age,
      roundSalary,
      seasonSalary,
      remainingSeasonSalary,
      payrollSharePercent: 0,
      marketValue: Math.trunc(player.marketValue),
      releaseClause: Math.trunc(player.releaseClause),
      contractSeasonsLeft: player.contractSeasonsLeft,
      contractOrigin: player.contractOrigin,
      transferListing: player.transferListing,
      goalsSeason: player.goalsSeason,
      assistsSeason: player.assistsSeason,
      matchesSeason: player.matchesSeason,
      tierLabel: resolved.tierLabel,
    };
  });

  const totalRoundSalary = rawRows.reduce((acc, r) => acc + r.roundSalary, 0);
  const totalSeasonSalary = rawRows.reduce((acc, r) => acc + r.seasonSalary, 0);
  const remainingSeasonSalary = rawRows.reduce(
    (acc, r) => acc + r.remainingSeasonSalary,
    0,
  );
  const totalMarketValue = rawRows.reduce((acc, r) => acc + r.marketValue, 0);
  const totalReleaseClauses = rawRows.reduce(
    (acc, r) => acc + r.releaseClause,
    0,
  );
  const listedForMarketCount = rawRows.filter(
    (r) => r.transferListing !== "none",
  ).length;

  const rows: PayrollPlayerRow[] = rawRows
    .map((row) => ({
      ...row,
      payrollSharePercent:
        totalRoundSalary > 0
          ? Number(((row.roundSalary / totalRoundSalary) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.roundSalary - a.roundSalary || b.overall - a.overall);

  const salaryCapAmount = policy.salaryCapAmount;
  const salaryCapUsagePercent =
    policy.salaryCapEnabled && salaryCapAmount > 0
      ? Math.round((totalRoundSalary / salaryCapAmount) * 100)
      : 0;
  const salaryCapHeadroom = policy.salaryCapEnabled
    ? salaryCapAmount - totalRoundSalary
    : 0;
  const isOverSalaryCap =
    policy.salaryCapEnabled && totalRoundSalary > salaryCapAmount;

  const payrollCoverageRounds =
    !policy.salariesEnabled || totalRoundSalary <= 0
      ? null
      : availableBalance <= 0
        ? 0
        : Math.floor(availableBalance / totalRoundSalary);

  const sectorOrder: readonly PositionCategory[] = ["GK", "DEF", "MID", "FWD"];
  const sectorBreakdown: PayrollSectorBreakdown[] = sectorOrder.map((cat) => {
    const subset = rows.filter((r) => r.positionCategory === cat);
    const sectorSalary = subset.reduce((acc, r) => acc + r.roundSalary, 0);
    const avgOvr =
      subset.length > 0
        ? Number(
            (
              subset.reduce((acc, r) => acc + r.overall, 0) / subset.length
            ).toFixed(1),
          )
        : 0;

    return {
      category: cat,
      label: SECTOR_LABELS[cat],
      playersCount: subset.length,
      roundSalary: sectorSalary,
      sharePercent:
        totalRoundSalary > 0
          ? Math.round((sectorSalary / totalRoundSalary) * 100)
          : 0,
      averageOverall: avgOvr,
    };
  });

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
    totalReleaseClauses,
    listedForMarketCount,
    sectorBreakdown,
    topEarners: rows.slice(0, 5),
  };
}

/**
 * Gera a série temporal de saldo por rodada para visualização gráfica.
 */
export function computeCashflowTimeline(
  entries: readonly FinancialLedgerEntry[],
): RoundCashflowPoint[] {
  if (entries.length === 0) return [];

  const buckets = new Map<
    number,
    { credits: number; debits: number; signedNet: number; escrowNet: number }
  >();

  let maxRound = 0;
  for (const entry of entries) {
    const round = entry.roundNumber ?? 0;
    if (round > maxRound) maxRound = round;
    const current = buckets.get(round) ?? {
      credits: 0,
      debits: 0,
      signedNet: 0,
      escrowNet: 0,
    };
    current.signedNet += entry.signedAmount;
    current.escrowNet += entry.escrowDelta;

    const isOperational =
      entry.category !== "opening_balance" &&
      entry.category !== "escrow_hold" &&
      entry.category !== "escrow_release" &&
      entry.escrowDelta === 0;
    if (isOperational) {
      if (entry.signedAmount > 0) current.credits += entry.signedAmount;
      else current.debits += Math.abs(entry.signedAmount);
    }
    buckets.set(round, current);
  }

  const points: RoundCashflowPoint[] = [];
  let runningAvailable = 0;
  let runningEscrow = 0;

  for (let r = 0; r <= maxRound; r += 1) {
    const bucket = buckets.get(r);
    if (!bucket && r > 0 && points.length > 0) {
      // Preserva continuidade da curva mesmo se uma rodada não teve lançamento
      points.push({
        roundNumber: r,
        label: `R${String(r).padStart(2, "0")}`,
        accountingBalance: runningAvailable + runningEscrow,
        availableBalance: runningAvailable,
        credits: 0,
        debits: 0,
        netDelta: 0,
      });
      continue;
    }
    if (!bucket) continue;
    runningAvailable += bucket.signedNet;
    runningEscrow += bucket.escrowNet;
    points.push({
      roundNumber: r,
      label: r === 0 ? "Início" : `R${String(r).padStart(2, "0")}`,
      accountingBalance: runningAvailable + runningEscrow,
      availableBalance: runningAvailable,
      credits: bucket.credits,
      debits: bucket.debits,
      netDelta: bucket.credits - bucket.debits,
    });
  }

  return points;
}

/**
 * Agrupa receitas e despesas operacionais por categoria de domínio.
 */
export function computeCategoryBreakdown(
  entries: readonly FinancialLedgerEntry[],
): CategoryBreakdownItem[] {
  const groups = new Map<
    LedgerCategoryGroup,
    { credits: number; debits: number; entriesCount: number }
  >();

  for (const entry of entries) {
    const meta = LEDGER_CATEGORY_META[entry.category];
    if (
      meta.group === "opening" ||
      meta.group === "escrow" ||
      entry.escrowDelta !== 0
    ) {
      continue;
    }

    const item = groups.get(meta.group) ?? {
      credits: 0,
      debits: 0,
      entriesCount: 0,
    };
    if (entry.signedAmount > 0) item.credits += entry.signedAmount;
    else item.debits += Math.abs(entry.signedAmount);
    item.entriesCount += 1;
    groups.set(meta.group, item);
  }

  const order: readonly LedgerCategoryGroup[] = [
    "matches",
    "prizes_revenue",
    "transfers_auctions",
    "salaries",
    "taxes_fines",
    "adjustments_reversals",
  ];

  return order
    .filter((group) => groups.has(group))
    .map((group) => {
      const item = groups.get(group)!;
      return {
        group,
        label: LEDGER_GROUP_LABELS[group],
        credits: item.credits,
        debits: item.debits,
        net: item.credits - item.debits,
        entriesCount: item.entriesCount,
      };
    });
}

/**
 * Avalia saúde financeira e alertas de Fair Play do clube.
 */
export function computeFinanceHealthAlerts(params: {
  balances: LedgerBalanceSummary;
  payroll: ClubPayrollSummary;
  policy: FederationFinancePolicy;
  currentRoundNumber: number;
  isEconomyFrozen: boolean;
}): FinanceHealthAlert[] {
  const { balances, payroll, policy, currentRoundNumber, isEconomyFrozen } =
    params;
  const alerts: FinanceHealthAlert[] = [];
  const symbol = policy.currencySymbol;
  const remainingRounds = Math.max(
    0,
    policy.totalSeasonRounds - currentRoundNumber,
  );

  if (!balances.integrityVerified) {
    alerts.push({
      id: "integrity-mismatch",
      severity: "error",
      title: "Divergência detectada no livro-razão",
      description:
        "A reconciliação matemática do ledger encontrou inconsistência de sequência ou chave de idempotência.",
    });
  }

  if (isEconomyFrozen) {
    alerts.push({
      id: "economy-frozen",
      severity: "warning",
      title: "Economia temporariamente congelada",
      description:
        "Enquanto o clube estiver vago no meio da temporada, salários, ajustes e operações de mercado permanecem congelados.",
    });
  }

  if (payroll.isOverSalaryCap) {
    const excess = payroll.totalRoundSalary - payroll.salaryCapAmount;
    alerts.push({
      id: "salary-cap-exceeded",
      severity: "error",
      title: `Teto salarial ultrapassado em ${formatFinanceCompact(excess, symbol)}/rod.`,
      description: `Regra ativa da federação: ${SALARY_CAP_ACTION_LABELS[policy.salaryCapExceedAction]}.`,
    });
  } else if (
    policy.salaryCapEnabled &&
    payroll.salaryCapUsagePercent >= 88
  ) {
    alerts.push({
      id: "salary-cap-near",
      severity: "warning",
      title: `Folha próxima do limite (${payroll.salaryCapUsagePercent}% do teto)`,
      description: `Restam apenas ${formatFinanceCompact(payroll.salaryCapHeadroom, symbol)}/rodada de margem antes de acionar penalidades.`,
    });
  }

  if (balances.availableBalance < 0) {
    alerts.push({
      id: "negative-balance",
      severity: "error",
      title: "Caixa disponível em saldo negativo",
      description: policy.negativeBalanceRoundFineEnabled
        ? `Saldo abaixo de zero aciona multa automática de ${formatFinanceCompact(policy.negativeBalanceRoundFineAmount, symbol)} a cada rodada fechada.`
        : "Regularize o fluxo de caixa com vendas ou bônus de partida antes de entrar em novos leilões.",
    });
  }

  if (
    policy.salariesEnabled &&
    payroll.payrollCoverageRounds !== null &&
    remainingRounds > 0 &&
    payroll.payrollCoverageRounds < remainingRounds
  ) {
    alerts.push({
      id: "payroll-coverage-low",
      severity: "warning",
      title: `Cobertura salarial atual: ${payroll.payrollCoverageRounds} de ${remainingRounds} rodadas restantes`,
      description:
        "Sem considerar bônus futuros de partida, o caixa livre atual não cobre toda a folha até o fim da temporada.",
    });
  }

  if (balances.escrowReserved > 0) {
    alerts.push({
      id: "escrow-active",
      severity: "info",
      title: `${formatFinanceCompact(balances.escrowReserved, symbol)} retidos em Escrow de leilões`,
      description:
        "Este valor permanece contabilizado no seu patrimônio, mas só volta à margem livre se seu lance for superado ou cancelado.",
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: "finance-healthy",
      severity: "success",
      title: "Tesouraria equilibrada e em conformidade",
      description:
        "Caixa positivo, folha sob controle dentro das regras da divisão e ledger 100% íntegro.",
    });
  }

  return alerts;
}

export function resolveDivisionPrizeForPosition(
  position: number,
  tiers: readonly DivisionPositionPrizeTier[],
): number {
  for (const tier of tiers) {
    if (position >= tier.positionFrom && position <= tier.positionTo) {
      return Math.max(0, Math.trunc(tier.amount));
    }
  }
  return 0;
}

/**
 * Calcula projeção de fechamento financeiro da temporada por cenário esportivo.
 */
export function computeSeasonProjection(params: {
  balances: LedgerBalanceSummary;
  payroll: ClubPayrollSummary;
  policy: FederationFinancePolicy;
  currentRoundNumber: number;
  scenarioId: ProjectionScenarioId;
  projectedFinalPosition: number;
  projectedCupStage: "none" | "semifinalist" | "runner_up" | "champion";
  clubWinRatePct?: number | null;
}): SeasonProjectionResult {
  const {
    balances,
    payroll,
    policy,
    currentRoundNumber,
    scenarioId,
    projectedFinalPosition,
    projectedCupStage,
    clubWinRatePct = null,
  } = params;

  const remainingRounds = Math.max(
    0,
    policy.totalSeasonRounds - currentRoundNumber,
  );
  const preset =
    PROJECTION_SCENARIO_META.find((item) => item.id === scenarioId) ??
    PROJECTION_SCENARIO_META[1]!;

  const effectiveWinRate =
    scenarioId === "current_pace" && clubWinRatePct !== null
      ? Math.max(15, Math.min(88, Math.round(clubWinRatePct)))
      : preset.winRatePct;
  const effectiveDrawRate = Math.min(
    100 - effectiveWinRate,
    preset.drawRatePct,
  );

  const expectedWins = Math.min(
    remainingRounds,
    Math.round((remainingRounds * effectiveWinRate) / 100),
  );
  const expectedDraws = Math.min(
    remainingRounds - expectedWins,
    Math.round((remainingRounds * effectiveDrawRate) / 100),
  );
  const expectedLosses = Math.max(
    0,
    remainingRounds - expectedWins - expectedDraws,
  );
  const expectedGoals = Math.round(remainingRounds * preset.avgGoalsFor);
  const expectedCleanSheets = Math.round(
    (remainingRounds * preset.cleanSheetPct) / 100,
  );

  let projectedMatchBonuses = 0;
  if (policy.winBonusEnabled) {
    projectedMatchBonuses += expectedWins * policy.winBonusAmount;
  }
  if (policy.drawBonusEnabled) {
    projectedMatchBonuses += expectedDraws * policy.drawBonusAmount;
  }
  if (policy.goalScoredBonusEnabled) {
    projectedMatchBonuses += expectedGoals * policy.goalScoredBonusAmount;
  }
  if (policy.cleanSheetBonusEnabled) {
    projectedMatchBonuses += expectedCleanSheets * policy.cleanSheetBonusAmount;
  }
  if (policy.lossPenaltyEnabled) {
    projectedMatchBonuses -= expectedLosses * policy.lossPenaltyAmount;
  }

  const projectedFixedRevenue = policy.fixedRoundRevenueEnabled
    ? remainingRounds * policy.fixedRoundRevenueAmount
    : 0;

  const projectedPayrollCost =
    policy.salariesEnabled &&
    !(policy.salaryBillingCycle === "season_upfront" && currentRoundNumber > 0)
      ? remainingRounds * payroll.totalRoundSalary
      : 0;

  const projectedPositionPrize = policy.positionPrizesEnabled
    ? resolveDivisionPrizeForPosition(
        projectedFinalPosition,
        policy.divisionPositionPrizes,
      )
    : 0;

  let projectedCupPrize = 0;
  if (policy.cupPrizesEnabled && policy.cupPrizes.length > 0 && projectedCupStage !== "none") {
    const primaryCup = policy.cupPrizes.find((c) => c.config.enabled);
    if (primaryCup) {
      if (projectedCupStage === "champion") {
        projectedCupPrize = primaryCup.config.championAmount;
      } else if (projectedCupStage === "runner_up") {
        projectedCupPrize = primaryCup.config.runnerUpAmount ?? 0;
      } else if (projectedCupStage === "semifinalist") {
        projectedCupPrize = primaryCup.config.semifinalistAmount ?? 0;
      }
    }
  }

  const preliminaryEndBalance =
    balances.availableBalance +
    projectedMatchBonuses +
    projectedFixedRevenue +
    projectedPositionPrize +
    projectedCupPrize -
    projectedPayrollCost;

  const projectedNegativeFines =
    preliminaryEndBalance < 0 && policy.negativeBalanceRoundFineEnabled
      ? Math.max(1, Math.ceil(remainingRounds / 3)) *
        policy.negativeBalanceRoundFineAmount
      : 0;

  const projectedEndBalance = preliminaryEndBalance - projectedNegativeFines;
  const projectedNetDelta = projectedEndBalance - balances.availableBalance;

  return {
    scenarioId,
    remainingRounds,
    currentAvailableBalance: balances.availableBalance,
    currentAccountingBalance: balances.accountingBalance,
    projectedPayrollCost,
    projectedMatchBonuses,
    projectedFixedRevenue,
    projectedPositionPrize,
    projectedCupPrize,
    projectedNegativeFines,
    projectedEndBalance,
    projectedNetDelta,
    expectedWinRatePct: effectiveWinRate,
    projectedFinalPosition,
  };
}

/**
 * Simulador puro "E se?" de impacto financeiro no mercado (compra/leilão + venda/dispensa).
 * Retorna TODAS as violações e avisos regulatórios (não apenas a primeira).
 */
export function simulateTransferImpact(params: {
  input: TransferSimulationInput;
  balances: LedgerBalanceSummary;
  payroll: ClubPayrollSummary;
  policy: FederationFinancePolicy;
  currentRoundNumber: number;
}): TransferSimulationResult {
  const { input, balances, payroll, policy, currentRoundNumber } = params;
  const symbol = policy.currencySymbol;
  const remainingRounds = Math.max(
    0,
    policy.totalSeasonRounds - currentRoundNumber,
  );

  const safePurchasePrice = Math.max(0, Math.trunc(input.purchasePrice));
  const marketTaxAmount =
    safePurchasePrice > 0 &&
    input.acquisitionType === "buy" &&
    policy.marketPurchaseTaxEnabled &&
    policy.marketPurchaseTaxPct > 0
      ? Math.trunc((safePurchasePrice * policy.marketPurchaseTaxPct) / 100)
      : 0;
  const purchaseTotalCost = safePurchasePrice + marketTaxAmount;

  const hasIncomingPlayer =
    safePurchasePrice > 0 || input.acquisitionType === "loan_in";
  const targetSalaryInfo =
    hasIncomingPlayer &&
    policy.salariesEnabled &&
    !(
      input.acquisitionType === "loan_in" &&
      policy.loanSalaryPayer === "origin_club"
    )
      ? resolvePlayerRoundSalary(input.targetOverall, policy.ovrSalaryTiers)
      : { salaryPerRound: 0, tierLabel: "—" };
  const targetPlayerRoundSalary = targetSalaryInfo.salaryPerRound;

  const departingSet = new Set(input.departingPlayerIds);
  let saleIncome = 0;
  let releaseRefundIncome = 0;
  let releasedRoundSalary = 0;

  for (const row of payroll.players) {
    if (!departingSet.has(row.playerId)) continue;
    releasedRoundSalary += row.roundSalary;
    const action = input.departureActionByPlayerId[row.playerId] ?? "sell";
    if (action === "sell") {
      const custom = input.customSalePriceByPlayerId[row.playerId];
      saleIncome += Math.max(
        0,
        Math.trunc(custom !== undefined ? custom : row.marketValue),
      );
    } else if (policy.playerReleaseRefundMode === "percentage") {
      releaseRefundIncome += Math.trunc(
        (row.marketValue * policy.playerReleaseRefundPct) / 100,
      );
    }
  }

  const totalInflow = saleIncome + releaseRefundIncome;
  const netCashDelta = totalInflow - purchaseTotalCost;
  const projectedAvailableBalance = balances.availableBalance + netCashDelta;
  const negativeFloor =
    policy.negativeBalanceMode === "allow_up_to_limit"
      ? -Math.max(0, policy.negativeBalanceLimit)
      : 0;
  const projectedMaxBidPower = Math.max(
    0,
    projectedAvailableBalance - negativeFloor,
  );

  const netRoundSalaryDelta = targetPlayerRoundSalary - releasedRoundSalary;
  const projectedRoundSalary = Math.max(
    0,
    payroll.totalRoundSalary + netRoundSalaryDelta,
  );
  const projectedSalaryCapUsagePercent =
    policy.salaryCapEnabled && policy.salaryCapAmount > 0
      ? Math.round((projectedRoundSalary / policy.salaryCapAmount) * 100)
      : 0;

  const projectedPayrollCoverageRounds =
    !policy.salariesEnabled || projectedRoundSalary <= 0
      ? null
      : projectedAvailableBalance <= 0
        ? 0
        : Math.floor(projectedAvailableBalance / projectedRoundSalary);

  const blockingReasons: string[] = [];
  const cautionReasons: string[] = [];

  if (projectedAvailableBalance < negativeFloor) {
    blockingReasons.push(
      `Operação ultrapassa o limite de caixa permitido (${formatFinanceCurrency(negativeFloor, symbol)}). Faltam ${formatFinanceCurrency(negativeFloor - projectedAvailableBalance, symbol)}.`,
    );
  } else if (projectedAvailableBalance < 0) {
    cautionReasons.push(
      `O clube entrará em saldo negativo (${formatFinanceCurrency(projectedAvailableBalance, symbol)}), dentro da tolerância da federação.`,
    );
  }

  if (
    policy.salaryCapEnabled &&
    projectedRoundSalary > policy.salaryCapAmount
  ) {
    const excess = projectedRoundSalary - policy.salaryCapAmount;
    if (policy.salaryCapExceedAction === "block_signings") {
      blockingReasons.push(
        `Folha projetada (${formatFinanceCompact(projectedRoundSalary, symbol)}/rod.) excede o teto salarial em ${formatFinanceCompact(excess, symbol)} — novas contratações são bloqueadas.`,
      );
    } else {
      cautionReasons.push(
        `Folha projetada excede o teto salarial em ${formatFinanceCompact(excess, symbol)}/rod. (${SALARY_CAP_ACTION_LABELS[policy.salaryCapExceedAction]}).`,
      );
    }
  } else if (
    policy.salaryCapEnabled &&
    projectedSalaryCapUsagePercent >= 90
  ) {
    cautionReasons.push(
      `Uso do teto salarial atingirá ${projectedSalaryCapUsagePercent}% — margem reduzida para novos reforços.`,
    );
  }

  if (
    policy.salariesEnabled &&
    projectedPayrollCoverageRounds !== null &&
    remainingRounds > 0 &&
    projectedPayrollCoverageRounds < remainingRounds
  ) {
    cautionReasons.push(
      `Após esta movimentação, o caixa livre cobrirá ~${projectedPayrollCoverageRounds} de ${remainingRounds} rodadas restantes de salários.`,
    );
  }

  if (policy.balanceCap !== null && projectedAvailableBalance > policy.balanceCap) {
    cautionReasons.push(
      `Saldo projetado excede o teto de acúmulo de caixa da liga (${formatFinanceCompact(policy.balanceCap, symbol)}).`,
    );
  }

  const verdict: TransferSimulationResult["verdict"] =
    blockingReasons.length > 0
      ? "blocked"
      : cautionReasons.length > 0
        ? "caution"
        : "viable";

  const reasons =
    blockingReasons.length > 0 || cautionReasons.length > 0
      ? [...blockingReasons, ...cautionReasons]
      : [
          "Movimentação totalmente viável: respeita saldo disponível, teto salarial e cobertura da folha.",
        ];

  return {
    purchasePrice: safePurchasePrice,
    marketTaxAmount,
    purchaseTotalCost,
    saleIncome,
    releaseRefundIncome,
    totalInflow,
    netCashDelta,
    projectedAvailableBalance,
    projectedMaxBidPower,
    targetPlayerRoundSalary,
    releasedRoundSalary,
    netRoundSalaryDelta,
    projectedRoundSalary,
    projectedSalaryCapUsagePercent,
    projectedPayrollCoverageRounds,
    verdict,
    reasons,
  };
}

/**
 * Monta prévia exata (linha por linha) da liquidação da próxima rodada financeira.
 */
export function buildRoundSettlementPreview(params: {
  state: ClubFinanceState;
  policy: FederationFinancePolicy;
  payroll: ClubPayrollSummary;
  outcome: RoundMatchOutcome;
  goalsFor: number;
  goalsAgainst: number;
  opponentName: string;
}): RoundSettlementPreview {
  const {
    state,
    policy,
    payroll,
    outcome,
    goalsFor,
    goalsAgainst,
    opponentName,
  } = params;
  const nextRoundNumber = state.currentRoundNumber + 1;
  const safeGoalsFor = Math.max(0, Math.min(20, Math.trunc(goalsFor)));
  const safeGoalsAgainst = Math.max(0, Math.min(20, Math.trunc(goalsAgainst)));
  const currentBalances = computeLedgerBalances(state.entries, policy);

  const lines: RoundSettlementPreviewLine[] = [];

  if (policy.fixedRoundRevenueEnabled && policy.fixedRoundRevenueAmount > 0) {
    lines.push({
      category: "fixed_revenue",
      direction: "credit",
      amount: policy.fixedRoundRevenueAmount,
      signedAmount: policy.fixedRoundRevenueAmount,
      description: `Cota fixa da Rodada ${String(nextRoundNumber).padStart(2, "0")}`,
      counterpartyLabel: "Direitos & Patrocínio da Liga",
    });
  }

  let matchBonus = 0;
  const bonusParts: string[] = [];
  if (outcome === "win" && policy.winBonusEnabled && policy.winBonusAmount > 0) {
    matchBonus += policy.winBonusAmount;
    bonusParts.push("vitória");
  } else if (outcome === "draw" && policy.drawBonusEnabled && policy.drawBonusAmount > 0) {
    matchBonus += policy.drawBonusAmount;
    bonusParts.push("empate");
  }
  if (policy.goalScoredBonusEnabled && safeGoalsFor > 0 && policy.goalScoredBonusAmount > 0) {
    matchBonus += safeGoalsFor * policy.goalScoredBonusAmount;
    bonusParts.push(`${safeGoalsFor} gol(s)`);
  }
  if (policy.cleanSheetBonusEnabled && safeGoalsAgainst === 0 && policy.cleanSheetBonusAmount > 0) {
    matchBonus += policy.cleanSheetBonusAmount;
    bonusParts.push("clean sheet");
  }

  if (matchBonus > 0) {
    const label =
      outcome === "win" ? "Vitória" : outcome === "draw" ? "Empate" : "Bônus";
    lines.push({
      category: "match_bonus",
      direction: "credit",
      amount: matchBonus,
      signedAmount: matchBonus,
      description: `${label} ${safeGoalsFor}×${safeGoalsAgainst} vs ${opponentName} (${bonusParts.join(" + ")})`,
      counterpartyLabel: "Premiação de Partida",
    });
  }

  if (outcome === "loss" && policy.lossPenaltyEnabled && policy.lossPenaltyAmount > 0) {
    lines.push({
      category: "match_penalty",
      direction: "debit",
      amount: policy.lossPenaltyAmount,
      signedAmount: -policy.lossPenaltyAmount,
      description: `Multa por derrota ${safeGoalsFor}×${safeGoalsAgainst} vs ${opponentName}`,
      counterpartyLabel: "Tesouraria da Federação",
    });
  }

  if (
    policy.salariesEnabled &&
    policy.salaryBillingCycle === "per_closed_round" &&
    payroll.totalRoundSalary > 0
  ) {
    lines.push({
      category: "salary_payroll",
      direction: "debit",
      amount: payroll.totalRoundSalary,
      signedAmount: -payroll.totalRoundSalary,
      description: `Folha salarial — Rodada ${String(nextRoundNumber).padStart(2, "0")} (${payroll.totalPlayersCount} atletas)`,
      counterpartyLabel: "Elenco Profissional",
    });
  }

  if (
    payroll.isOverSalaryCap &&
    policy.salaryCapExceedAction === "fine" &&
    policy.salaryCapFineAmount > 0
  ) {
    lines.push({
      category: "fine",
      direction: "debit",
      amount: policy.salaryCapFineAmount,
      signedAmount: -policy.salaryCapFineAmount,
      description: `Multa automática por exceder teto salarial — Rodada ${String(nextRoundNumber).padStart(2, "0")}`,
      counterpartyLabel: "Comissão de Fair Play Financeiro",
    });
  }

  const prelimNet = lines.reduce((acc, item) => acc + item.signedAmount, 0);
  const prelimBalance = currentBalances.availableBalance + prelimNet;

  if (
    prelimBalance < 0 &&
    policy.negativeBalanceRoundFineEnabled &&
    policy.negativeBalanceRoundFineAmount > 0
  ) {
    lines.push({
      category: "fine",
      direction: "debit",
      amount: policy.negativeBalanceRoundFineAmount,
      signedAmount: -policy.negativeBalanceRoundFineAmount,
      description: `Multa por encerrar Rodada ${String(nextRoundNumber).padStart(2, "0")} com saldo negativo`,
      counterpartyLabel: "Comissão de Fair Play Financeiro",
    });
  }

  const totalCredits = lines.reduce(
    (acc, item) => (item.signedAmount > 0 ? acc + item.signedAmount : acc),
    0,
  );
  const totalDebits = lines.reduce(
    (acc, item) => (item.signedAmount < 0 ? acc + Math.abs(item.signedAmount) : acc),
    0,
  );
  const netDelta = totalCredits - totalDebits;

  return {
    nextRoundNumber,
    lines,
    totalCredits,
    totalDebits,
    netDelta,
    projectedAvailableAfter: currentBalances.availableBalance + netDelta,
  };
}

/**
 * Lança um ajuste manual / multa / bônus administrativo no ledger (append-only e idempotente).
 */
export function postAdminAdjustment(params: {
  state: ClubFinanceState;
  actor: FinanceActor;
  policy: FederationFinancePolicy;
  isEconomyFrozen: boolean;
  direction: LedgerDirection;
  category: LedgerEntryCategory;
  amount: number;
  description: string;
  causeRef: string;
  counterpartyLabel?: string;
  idempotencyKey: string;
  nowIso: string;
}): FinanceActionResult {
  const {
    state,
    actor,
    policy,
    isEconomyFrozen,
    direction,
    category,
    amount,
    description,
    causeRef,
    counterpartyLabel,
    idempotencyKey,
    nowIso,
  } = params;

  if (actor.federationId !== state.federationId) {
    return {
      ok: false,
      code: "FORBIDDEN_TENANT",
      message: "Operação bloqueada: escopo de federação incompatível.",
    };
  }
  if (actor.role === "member") {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message:
        "Apenas organizadores, administradores ou comissários podem lançar ajustes manuais.",
    };
  }
  if (!policy.economyEnabled) {
    return {
      ok: false,
      code: "ECONOMY_DISABLED",
      message: "O módulo financeiro está desativado nesta federação.",
    };
  }
  if (!policy.manualAdminAdjustmentEnabled) {
    return {
      ok: false,
      code: "MANUAL_ADJUSTMENT_DISABLED",
      message:
        "Ajustes manuais de tesouraria estão desabilitados nas regras desta federação.",
    };
  }
  if (isEconomyFrozen) {
    return {
      ok: false,
      code: "ECONOMY_FROZEN",
      message:
        "A economia deste clube está congelada até a assunção por um técnico.",
    };
  }
  if (!ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES.has(category)) {
    return {
      ok: false,
      code: "INVALID_CATEGORY",
      message: "Categoria inválida para lançamento administrativo manual.",
    };
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    return {
      ok: false,
      code: "INVALID_AMOUNT",
      message: "Informe um valor inteiro positivo para o lançamento.",
    };
  }

  const cleanDesc = description.trim();
  const cleanKey = idempotencyKey.trim();
  if (cleanDesc.length < 4 || cleanKey.length < 4) {
    return {
      ok: false,
      code: "INVALID_REASON",
      message:
        "Informe uma justificativa clara (mínimo 4 caracteres) para auditoria do ledger.",
    };
  }

  // Idempotência: se chave já existe, retorna estado intacto sem duplicar lançamento
  const existing = state.entries.find((e) => e.idempotencyKey === cleanKey);
  if (existing) {
    return {
      ok: true,
      state,
      message: "Operação já processada anteriormente (idempotência garantida).",
      idempotentHit: true,
      postedEntryIds: [existing.id],
    };
  }

  const signedAmount = direction === "credit" ? amount : -amount;
  const currentBalances = computeLedgerBalances(state.entries, policy);
  const negativeFloor =
    policy.negativeBalanceMode === "allow_up_to_limit"
      ? -Math.max(0, policy.negativeBalanceLimit)
      : 0;
  if (
    direction === "debit" &&
    category !== "fine" &&
    currentBalances.availableBalance + signedAmount < negativeFloor
  ) {
    return {
      ok: false,
      code: "NEGATIVE_LIMIT_EXCEEDED",
      message: `Este débito deixaria o caixa abaixo do piso permitido (${formatFinanceCurrency(negativeFloor, policy.currencySymbol)}).`,
    };
  }

  const nextSeq = state.entries.length + 1;
  const newEntry: FinancialLedgerEntry = {
    id: `ldg-${state.federationId}-${state.clubId}-${String(nextSeq).padStart(4, "0")}`,
    federationId: state.federationId,
    clubId: state.clubId,
    sequence: nextSeq,
    direction,
    amount,
    signedAmount,
    escrowDelta: 0,
    category,
    description: cleanDesc,
    causeRef: causeRef.trim() || `admin-adj:${nextSeq}`,
    counterpartyLabel:
      counterpartyLabel?.trim() || "Comissão Organizadora • Tesouraria",
    actorName: actor.displayName,
    actorRole: actor.role,
    idempotencyKey: cleanKey,
    reversedEntryId: null,
    roundNumber: state.currentRoundNumber,
    createdAtIso: nowIso,
    metadata: {
      manualAdjustment: true,
      categoryLabel: LEDGER_CATEGORY_META[category].label,
    },
  };

  const auditEntry: FinanceAuditEntry = {
    id: `fin-audit-${nextSeq}-${hashString32(cleanKey).toString(16)}`,
    action: "admin_adjustment_posted",
    actorName: actor.displayName,
    summary: `${direction === "credit" ? "Crédito" : "Débito"} de ${formatFinanceCurrency(amount, policy.currencySymbol)} (${LEDGER_CATEGORY_META[category].shortLabel}): ${cleanDesc}.`,
    timestampIso: nowIso,
  };

  const nextState: ClubFinanceState = {
    ...state,
    entries: [...state.entries, newEntry],
    auditLog: [auditEntry, ...state.auditLog].slice(0, 60),
    version: state.version + 1,
  };

  return {
    ok: true,
    state: nextState,
    message: `Lançamento #${nextSeq} registrado no ledger (${formatSignedFinanceCurrency(signedAmount, policy.currencySymbol)}).`,
    idempotentHit: false,
    postedEntryIds: [newEntry.id],
  };
}

/**
 * Estorna um lançamento existente gerando um NOVO lançamento imutável (`reversal`).
 * Nunca edita nem exclui o lançamento original. Bloqueia duplo estorno.
 */
export function reverseLedgerEntry(params: {
  state: ClubFinanceState;
  actor: FinanceActor;
  policy: FederationFinancePolicy;
  isEconomyFrozen: boolean;
  targetEntryId: string;
  reason: string;
  idempotencyKey: string;
  nowIso: string;
}): FinanceActionResult {
  const {
    state,
    actor,
    policy,
    isEconomyFrozen,
    targetEntryId,
    reason,
    idempotencyKey,
    nowIso,
  } = params;

  if (actor.federationId !== state.federationId) {
    return {
      ok: false,
      code: "FORBIDDEN_TENANT",
      message: "Operação bloqueada: escopo de federação incompatível.",
    };
  }
  if (actor.role === "member") {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message:
        "Apenas organizadores, administradores ou comissários podem emitir estornos.",
    };
  }
  if (!policy.economyEnabled) {
    return {
      ok: false,
      code: "ECONOMY_DISABLED",
      message: "O módulo financeiro está desativado nesta federação.",
    };
  }
  if (isEconomyFrozen) {
    return {
      ok: false,
      code: "ECONOMY_FROZEN",
      message: "Não é possível emitir estornos com a economia do clube congelada.",
    };
  }

  const cleanReason = reason.trim();
  const cleanKey = idempotencyKey.trim();
  if (cleanReason.length < 4 || cleanKey.length < 4) {
    return {
      ok: false,
      code: "INVALID_REASON",
      message: "Informe uma justificativa de estorno (mínimo 4 caracteres).",
    };
  }

  const existingByKey = state.entries.find((e) => e.idempotencyKey === cleanKey);
  if (existingByKey) {
    return {
      ok: true,
      state,
      message: "Estorno já aplicado anteriormente (idempotência garantida).",
      idempotentHit: true,
      postedEntryIds: [existingByKey.id],
    };
  }

  const target = state.entries.find((e) => e.id === targetEntryId);
  if (!target) {
    return {
      ok: false,
      code: "ENTRY_NOT_FOUND",
      message: "Lançamento de origem não encontrado neste ledger.",
    };
  }

  if (REVERSIBLE_EXCLUDED_CATEGORIES.has(target.category)) {
    return {
      ok: false,
      code: "ENTRY_NOT_REVERSIBLE",
      message:
        target.category === "opening_balance"
          ? "O lançamento de orçamento inicial não pode ser estornado."
          : "Um estorno não pode ser estornado diretamente; lance um ajuste se necessário.",
    };
  }

  const alreadyReversed = state.entries.some(
    (e) => e.reversedEntryId === target.id,
  );
  if (alreadyReversed) {
    return {
      ok: false,
      code: "ALREADY_REVERSED",
      message: `O lançamento #${target.sequence} já foi estornado anteriormente.`,
    };
  }

  const nextSeq = state.entries.length + 1;
  const reverseDirection: LedgerDirection =
    target.direction === "credit" ? "debit" : "credit";
  const reverseSignedAmount = -target.signedAmount;
  const reverseEscrowDelta = -target.escrowDelta;

  if (reverseEscrowDelta !== 0) {
    const currentBalances = computeLedgerBalances(state.entries, policy);
    if (currentBalances.escrowReserved + reverseEscrowDelta < 0) {
      return {
        ok: false,
        code: "ENTRY_NOT_REVERSIBLE",
        message:
          "Esta reserva de escrow já foi liberada anteriormente e não pode ser estornada.",
      };
    }
  }

  const reversalEntry: FinancialLedgerEntry = {
    id: `ldg-${state.federationId}-${state.clubId}-${String(nextSeq).padStart(4, "0")}`,
    federationId: state.federationId,
    clubId: state.clubId,
    sequence: nextSeq,
    direction: reverseDirection,
    amount: target.amount,
    signedAmount: reverseSignedAmount,
    escrowDelta: reverseEscrowDelta,
    category: "reversal",
    description: `Estorno do lançamento #${target.sequence} (${LEDGER_CATEGORY_META[target.category].shortLabel}): ${cleanReason}`,
    causeRef: `reversal:${target.id}`,
    counterpartyLabel: target.counterpartyLabel,
    actorName: actor.displayName,
    actorRole: actor.role,
    idempotencyKey: cleanKey,
    reversedEntryId: target.id,
    roundNumber: state.currentRoundNumber,
    createdAtIso: nowIso,
    metadata: {
      originalSequence: target.sequence,
      originalCategory: target.category,
      reason: cleanReason,
    },
  };

  const reversalAuditEntry: FinanceAuditEntry = {
    id: `fin-audit-rev-${nextSeq}-${hashString32(cleanKey).toString(16)}`,
    action: "entry_reversed",
    actorName: actor.displayName,
    summary: `Estorno #${nextSeq} aplicado ao lançamento #${target.sequence} (${formatSignedFinanceCurrency(reverseSignedAmount, policy.currencySymbol)}).`,
    timestampIso: nowIso,
  };

  const nextState: ClubFinanceState = {
    ...state,
    entries: [...state.entries, reversalEntry],
    auditLog: [reversalAuditEntry, ...state.auditLog].slice(0, 60),
    version: state.version + 1,
  };

  return {
    ok: true,
    state: nextState,
    message: `Estorno #${nextSeq} gravado com sucesso. O saldo retornou ao estado anterior.`,
    idempotentHit: false,
    postedEntryIds: [reversalEntry.id],
  };
}

/**
 * Liquida atomicamente a próxima rodada financeira (receita fixa, bônus de partida, folha e multas).
 */
export function settleNextFinancialRound(params: {
  state: ClubFinanceState;
  actor: FinanceActor;
  policy: FederationFinancePolicy;
  payroll: ClubPayrollSummary;
  isEconomyFrozen: boolean;
  outcome: RoundMatchOutcome;
  goalsFor: number;
  goalsAgainst: number;
  opponentName: string;
  nowIso: string;
}): FinanceActionResult {
  const {
    state,
    actor,
    policy,
    payroll,
    isEconomyFrozen,
    outcome,
    goalsFor,
    goalsAgainst,
    opponentName,
    nowIso,
  } = params;

  if (actor.federationId !== state.federationId) {
    return {
      ok: false,
      code: "FORBIDDEN_TENANT",
      message: "Operação bloqueada: escopo de federação incompatível.",
    };
  }
  if (actor.role === "member") {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      message:
        "Apenas organizadores, administradores ou comissários podem fechar rodadas financeiras.",
    };
  }
  if (!policy.economyEnabled) {
    return {
      ok: false,
      code: "ECONOMY_DISABLED",
      message: "O módulo financeiro está desativado nesta federação.",
    };
  }
  if (isEconomyFrozen) {
    return {
      ok: false,
      code: "ECONOMY_FROZEN",
      message: "Economia congelada — não é possível liquidar rodada.",
    };
  }
  if (state.currentRoundNumber >= policy.totalSeasonRounds) {
    return {
      ok: false,
      code: "SEASON_COMPLETED",
      message: "Todas as rodadas financeiras desta temporada já foram liquidadas.",
    };
  }

  const preview = buildRoundSettlementPreview({
    state,
    policy,
    payroll,
    outcome,
    goalsFor,
    goalsAgainst,
    opponentName,
  });

  const roundKeyPrefix = `settlement:${state.federationId}:${state.clubId}:r${preview.nextRoundNumber}:`;
  const alreadySettled = state.entries.some((entry) =>
    entry.idempotencyKey.startsWith(roundKeyPrefix),
  );
  if (alreadySettled) {
    return {
      ok: true,
      state,
      message: `Rodada ${preview.nextRoundNumber} já liquidada anteriormente (idempotência garantida).`,
      idempotentHit: true,
      postedEntryIds: [],
    };
  }

  let seqCursor = state.entries.length;
  const newEntries: FinancialLedgerEntry[] = preview.lines.map((line, idx) => {
    seqCursor += 1;
    return {
      id: `ldg-${state.federationId}-${state.clubId}-${String(seqCursor).padStart(4, "0")}`,
      federationId: state.federationId,
      clubId: state.clubId,
      sequence: seqCursor,
      direction: line.direction,
      amount: line.amount,
      signedAmount: line.signedAmount,
      escrowDelta: 0,
      category: line.category,
      description: line.description,
      causeRef: `round-settlement:${state.federationId}:r${preview.nextRoundNumber}`,
      counterpartyLabel: line.counterpartyLabel,
      actorName: actor.displayName,
      actorRole: actor.role,
      idempotencyKey: `${roundKeyPrefix}${line.category}:${idx + 1}`,
      reversedEntryId: null,
      roundNumber: preview.nextRoundNumber,
      createdAtIso: nowIso,
      metadata: {
        round: preview.nextRoundNumber,
        opponent: opponentName,
        outcome,
      },
    };
  });

  const roundAuditEntry: FinanceAuditEntry = {
    id: `fin-audit-round-${preview.nextRoundNumber}-${seqCursor}`,
    action: "round_settled",
    actorName: actor.displayName,
    summary: `Rodada ${String(preview.nextRoundNumber).padStart(2, "0")} liquidada (${newEntries.length} lançamentos • líquido ${formatSignedFinanceCurrency(preview.netDelta, policy.currencySymbol)}).`,
    timestampIso: nowIso,
  };

  const nextState: ClubFinanceState = {
    ...state,
    currentRoundNumber: preview.nextRoundNumber,
    entries: [...state.entries, ...newEntries],
    auditLog: [roundAuditEntry, ...state.auditLog].slice(0, 60),
    version: state.version + 1,
  };

  return {
    ok: true,
    state: nextState,
    message: `Rodada ${String(preview.nextRoundNumber).padStart(2, "0")} liquidada com ${newEntries.length} lançamentos (${formatSignedFinanceCurrency(preview.netDelta, policy.currencySymbol)}).`,
    idempotentHit: false,
    postedEntryIds: newEntries.map((e) => e.id),
  };
}

/**
 * Monta o ranking financeiro dos clubes da federação respeitando `balanceVisibility`.
 */
export function buildLeagueFinanceStandings(params: {
  clubs: readonly OnboardingClub[];
  activeClubId: string | null;
  activeClubAccountingBalance: number | null;
  activeClubRoundPayroll: number | null;
  activeClubTransferMargin: number | null;
  policy: FederationFinancePolicy;
  viewerRole: UserFederationRole;
}): LeagueClubFinanceRow[] {
  const {
    clubs,
    activeClubId,
    activeClubAccountingBalance,
    activeClubRoundPayroll,
    activeClubTransferMargin,
    policy,
    viewerRole,
  } = params;

  const isAdminViewer = viewerRole !== "member";

  return clubs
    .map((club) => {
      const isCurrentUserClub = club.id === activeClubId;
      const isMasked =
        policy.balanceVisibility === "club_and_admins" &&
        !isCurrentUserClub &&
        !isAdminViewer;

      const estimatedPayroll = isCurrentUserClub && activeClubRoundPayroll !== null
        ? activeClubRoundPayroll
        : roundToStep(
            Math.max(
              600_000,
              Math.trunc(
                (club.averageOvr ?? 80) * 24_500 -
                  (club.divisionLevel - 1) * 280_000,
              ),
            ),
            25_000,
          );

      const balance =
        isCurrentUserClub && activeClubAccountingBalance !== null
          ? activeClubAccountingBalance
          : Math.trunc(club.budget);

      const transferMargin =
        isCurrentUserClub && activeClubTransferMargin !== null
          ? activeClubTransferMargin
          : Math.max(0, balance - estimatedPayroll * 6);

      const capPct =
        policy.salaryCapEnabled && policy.salaryCapAmount > 0
          ? Math.round((estimatedPayroll / policy.salaryCapAmount) * 100)
          : null;

      return {
        clubId: club.id,
        clubName: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl,
        divisionId: club.divisionId,
        divisionName: club.divisionName,
        divisionLevel: club.divisionLevel,
        managerName: club.managerName,
        isCurrentUserClub,
        isEconomyFrozen: club.isEconomyFrozen,
        isMasked,
        accountingBalance: isMasked ? null : balance,
        estimatedRoundPayroll: isMasked ? null : estimatedPayroll,
        transferMargin: isMasked ? null : transferMargin,
        salaryCapUsagePercent: isMasked ? null : capPct,
        averageOvr: club.averageOvr,
        standingPosition: club.standing?.position ?? null,
      };
    })
    .sort((a, b) => {
      if (a.divisionLevel !== b.divisionLevel) {
        return a.divisionLevel - b.divisionLevel;
      }
      if (a.accountingBalance !== null && b.accountingBalance !== null) {
        return b.accountingBalance - a.accountingBalance;
      }
      if (a.isCurrentUserClub !== b.isCurrentUserClub) {
        return a.isCurrentUserClub ? -1 : 1;
      }
      return a.clubName.localeCompare(b.clubName, "pt-BR");
    });
}

function escapeCsvTextCell(raw: string): string {
  // Neutraliza injeção de fórmulas em planilhas (Excel/Sheets) para campos textuais
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",;\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Serializa lançamentos do ledger em CSV UTF-8 seguro para auditoria externa.
 */
export function exportLedgerToCsv(params: {
  entries: readonly FinancialLedgerEntry[];
  runningBalanceById: ReadonlyMap<string, number>;
  currencySymbol: string;
}): string {
  const { entries, runningBalanceById, currencySymbol } = params;
  const header = [
    "Sequencia",
    "DataISO",
    "Rodada",
    "Categoria",
    "Direcao",
    "ValorInteiro",
    "Moeda",
    "SaldoApos",
    "Descricao",
    "Contrapartida",
    "ReferenciaCausa",
    "Ator",
    "ChaveIdempotencia",
    "EstornaLancamento",
  ].join(",");

  const rows = entries.map((entry) => {
    const running = runningBalanceById.get(entry.id) ?? 0;
    return [
      String(Math.trunc(entry.sequence)),
      escapeCsvTextCell(entry.createdAtIso),
      entry.roundNumber !== null ? String(Math.trunc(entry.roundNumber)) : "",
      escapeCsvTextCell(LEDGER_CATEGORY_META[entry.category].label),
      entry.direction === "credit" ? "Credito" : "Debito",
      String(Math.trunc(entry.signedAmount)),
      escapeCsvTextCell(currencySymbol),
      String(Math.trunc(running)),
      escapeCsvTextCell(entry.description),
      escapeCsvTextCell(entry.counterpartyLabel),
      escapeCsvTextCell(entry.causeRef),
      escapeCsvTextCell(entry.actorName),
      escapeCsvTextCell(entry.idempotencyKey),
      escapeCsvTextCell(entry.reversedEntryId ?? ""),
    ].join(",");
  });

  return [header, ...rows].join("\n");
}
