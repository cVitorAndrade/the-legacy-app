import {
  ALLOWED_DIRECTIONS_BY_ADMIN_ADJUSTMENT_CATEGORY,
  DEFAULT_FEDERATION_TIMEZONE,
  MANUALLY_REVERSIBLE_LEDGER_CATEGORIES,
  MAX_OVR,
  MAX_SQUAD_SIZE,
  MIN_OVR,
  MIN_SQUAD_SIZE,
  applyPercentHalfUpNumber,
  formatCompactCurrency as formatCompactCurrencyAmount,
  formatExactCurrency as formatCurrencyAmount,
  isAllowedAdminAdjustmentDirection,
  type DivisionPositionPrizeTier,
  type IndividualPrizeValues,
  type MatchBonusValues,
  type OvrSalaryTier,
  type SalaryCapExceedAction,
} from "@repo/contracts";
import type {
  AllowedAdminAdjustmentCategory,
  CategoryBreakdownItem,
  ClubFinanceState,
  ClubPayrollSummary,
  CupPrizePolicyItem,
  CupProjectionStage,
  DepartureActionType,
  FederationFinancePolicy,
  FinanceAuditEntry,
  FinanceHealthAlert,
  FinanceViewTab,
  FinancialLedgerEntry,
  LeagueClubFinanceRow,
  LedgerBalanceSummary,
  LedgerCategoryGroup,
  LedgerDirection,
  LedgerEntryCategory,
  PayrollPlayerRow,
  PayrollSectorBreakdown,
  ProjectionScenarioId,
  RoundCashflowPoint,
  SeasonProjectionResult,
  TransferAcquisitionType,
  TransferSimulationInput,
  TransferSimulationResult,
} from "../../../../../../types/finances";

export type {
  AllowedAdminAdjustmentCategory,
  CategoryBreakdownItem,
  ClubFinanceState,
  ClubPayrollSummary,
  CupPrizePolicyItem,
  CupProjectionStage,
  DepartureActionType,
  FederationFinancePolicy,
  FinanceAuditEntry,
  FinanceHealthAlert,
  FinanceViewTab,
  FinancialLedgerEntry,
  LeagueClubFinanceRow,
  LedgerBalanceSummary,
  LedgerCategoryGroup,
  LedgerDirection,
  LedgerEntryCategory,
  PayrollPlayerRow,
  PayrollSectorBreakdown,
  ProjectionScenarioId,
  RoundCashflowPoint,
  SeasonProjectionResult,
  TransferAcquisitionType,
  TransferSimulationInput,
  TransferSimulationResult,
};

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
    description: "Ranking financeiro da divisão, regras e ações da administração",
  },
];

// Regra: FIN-LED-02 (A15-02) — conjunto canônico das 10 categorias unilaterais permitidas para estorno manual
const MANUALLY_REVERSIBLE_CATEGORY_SET = new Set<string>(
  MANUALLY_REVERSIBLE_LEDGER_CATEGORIES,
);

export function isManuallyReversibleLedgerCategory(
  category: LedgerEntryCategory | string,
): boolean {
  return MANUALLY_REVERSIBLE_CATEGORY_SET.has(category);
}

// Regra: FIN-LED-03 (A15-06) — re-exporta fonte única de @repo/contracts (sem duplicação)
export {
  ALLOWED_DIRECTIONS_BY_ADMIN_ADJUSTMENT_CATEGORY,
  isAllowedAdminAdjustmentDirection,
};

export interface LedgerCategoryMeta {
  label: string;
  shortLabel: string;
  group: LedgerCategoryGroup;
  tone: "primary" | "secondary" | "tertiary" | "quaternary" | "muted";
}

export const LEDGER_CATEGORY_META: Record<
  LedgerEntryCategory,
  LedgerCategoryMeta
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
    label: "Multa Disciplinar / W.O. / Teto",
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
  season_rollover_injection: {
    label: "Injeção de Temporada",
    shortLabel: "Injeção",
    group: "opening",
    tone: "secondary",
  },
  division_movement_adjustment: {
    label: "Ajuste de Acesso / Descenso",
    shortLabel: "Divisão",
    group: "prizes_revenue",
    tone: "primary",
  },
  balance_cap_adjustment: {
    label: "Corte de Teto de Saldo",
    shortLabel: "Teto Saldo",
    group: "adjustments_reversals",
    tone: "quaternary",
  },
};

const FALLBACK_CATEGORY_META: LedgerCategoryMeta = {
  label: "Lançamento Financeiro",
  shortLabel: "Outro",
  group: "adjustments_reversals",
  tone: "muted",
};

/**
 * Fallback defensivo para categorias aditivas futuras da API (evita crash de renderização).
 */
export function getLedgerCategoryMeta(category: string): LedgerCategoryMeta {
  return (
    LEDGER_CATEGORY_META[category as LedgerEntryCategory] ??
    FALLBACK_CATEGORY_META
  );
}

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

/**
 * Regra: PLT-TIM-01 / A15-11 — formata timestamps usando `Federation.timezone`
 * e inclui o ano (`dd/MM/yy HH:mm`) para evitar ambiguidade no histórico multi-temporada.
 */
export function formatLedgerTimestampBr(
  iso: string,
  timeZone: string = DEFAULT_FEDERATION_TIMEZONE,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";

  const resolvedTz = timeZone?.trim() || DEFAULT_FEDERATION_TIMEZONE;
  const formatWithTz = (tz: string) => {
    const parts = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: tz,
    }).formatToParts(date);

    const day = parts.find((p) => p.type === "day")?.value ?? "00";
    const month = parts.find((p) => p.type === "month")?.value ?? "00";
    const year = parts.find((p) => p.type === "year")?.value ?? "00";
    const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
    const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
    return `${day}/${month}/${year} ${hour}:${minute}`;
  };

  try {
    return formatWithTz(resolvedTz);
  } catch {
    return formatWithTz(DEFAULT_FEDERATION_TIMEZONE);
  }
}

// TODO(fonte-unica): espelha resolveSalaryByOverall de apps/api/src/modules/finance/domain/services/finance-policy.service.ts — mover para @repo/contracts quando consolidar helpers de simulação
export function resolvePlayerRoundSalary(
  overall: number,
  tiers: readonly OvrSalaryTier[],
): { salaryPerRound: number; tierLabel: string } {
  const safeOverall = Number.isFinite(overall) ? Math.trunc(overall) : MIN_OVR;
  const clampedOvr = Math.max(MIN_OVR, Math.min(MAX_OVR, safeOverall));
  for (const tier of tiers) {
    if (clampedOvr >= tier.minOverall && clampedOvr <= tier.maxOverall) {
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
 * Regra: T04-02 — resolve os bônus/penalidades de partida efetivos para uma liga/divisão,
 * respeitando `matchBonusOverridesByCompetition` (`disabled | custom | inherit`) e `matchBonusAppliesTo.leagues`.
 * TODO(fonte-unica): espelha resolveCompetitionMatchBonuses do backend (mantido em sync até migrar para @repo/contracts).
 */
export function resolveEffectiveDivisionMatchBonuses(
  policy: FederationFinancePolicy,
  divisionId?: string | null,
): MatchBonusValues {
  const zeroed: MatchBonusValues = {
    winBonusEnabled: false,
    winBonusAmount: 0,
    drawBonusEnabled: false,
    drawBonusAmount: 0,
    goalScoredBonusEnabled: false,
    goalScoredBonusAmount: 0,
    cleanSheetBonusEnabled: false,
    cleanSheetBonusAmount: 0,
    lossPenaltyEnabled: false,
    lossPenaltyAmount: 0,
  };

  const override =
    divisionId &&
    policy.matchBonusOverridesByCompetition &&
    Object.prototype.hasOwnProperty.call(
      policy.matchBonusOverridesByCompetition,
      divisionId,
    )
      ? policy.matchBonusOverridesByCompetition[divisionId]
      : undefined;

  if (override) {
    if (override.mode === "disabled") {
      return zeroed;
    }
    if (override.mode === "custom") {
      return {
        winBonusEnabled: override.winBonusEnabled,
        winBonusAmount: override.winBonusEnabled ? override.winBonusAmount : 0,
        drawBonusEnabled: override.drawBonusEnabled,
        drawBonusAmount: override.drawBonusEnabled
          ? override.drawBonusAmount
          : 0,
        goalScoredBonusEnabled: override.goalScoredBonusEnabled,
        goalScoredBonusAmount: override.goalScoredBonusEnabled
          ? override.goalScoredBonusAmount
          : 0,
        cleanSheetBonusEnabled: override.cleanSheetBonusEnabled,
        cleanSheetBonusAmount: override.cleanSheetBonusEnabled
          ? override.cleanSheetBonusAmount
          : 0,
        lossPenaltyEnabled: override.lossPenaltyEnabled,
        lossPenaltyAmount: override.lossPenaltyEnabled
          ? override.lossPenaltyAmount
          : 0,
      };
    }
  }

  const appliesToLeagues = policy.matchBonusAppliesTo?.leagues ?? true;
  if (!appliesToLeagues) {
    return zeroed;
  }

  return {
    winBonusEnabled: policy.winBonusEnabled,
    winBonusAmount: policy.winBonusEnabled ? policy.winBonusAmount : 0,
    drawBonusEnabled: policy.drawBonusEnabled,
    drawBonusAmount: policy.drawBonusEnabled ? policy.drawBonusAmount : 0,
    goalScoredBonusEnabled: policy.goalScoredBonusEnabled,
    goalScoredBonusAmount: policy.goalScoredBonusEnabled
      ? policy.goalScoredBonusAmount
      : 0,
    cleanSheetBonusEnabled: policy.cleanSheetBonusEnabled,
    cleanSheetBonusAmount: policy.cleanSheetBonusEnabled
      ? policy.cleanSheetBonusAmount
      : 0,
    lossPenaltyEnabled: policy.lossPenaltyEnabled,
    lossPenaltyAmount: policy.lossPenaltyEnabled ? policy.lossPenaltyAmount : 0,
  };
}

/**
 * Regra: FIN-PRZ-01 (T04-02) — resolve os 6 prêmios individuais efetivos para uma liga/divisão,
 * respeitando `individualPrizeOverridesByCompetition` (`disabled | custom | inherit`).
 * TODO(fonte-unica): espelha resolveCompetitionIndividualPrizes do backend (mantido em sync até migrar para @repo/contracts).
 */
export function resolveEffectiveDivisionIndividualPrizes(
  policy: FederationFinancePolicy,
  divisionId?: string | null,
): IndividualPrizeValues {
  const zeroed: IndividualPrizeValues = {
    topScorerPrizeEnabled: false,
    topScorerPrizeAmount: 0,
    bestGoalkeeperPrizeEnabled: false,
    bestGoalkeeperPrizeAmount: 0,
    fairPlayPrizeEnabled: false,
    fairPlayPrizeAmount: 0,
    topAssisterPrizeEnabled: false,
    topAssisterPrizeAmount: 0,
    mostMotmsPrizeEnabled: false,
    mostMotmsPrizeAmount: 0,
    highestAvgRatingPrizeEnabled: false,
    highestAvgRatingPrizeAmount: 0,
  };

  const override =
    divisionId &&
    policy.individualPrizeOverridesByCompetition &&
    Object.prototype.hasOwnProperty.call(
      policy.individualPrizeOverridesByCompetition,
      divisionId,
    )
      ? policy.individualPrizeOverridesByCompetition[divisionId]
      : undefined;

  if (override?.mode === "disabled") {
    return zeroed;
  }

  if (override?.mode === "custom") {
    return {
      topScorerPrizeEnabled: override.topScorerPrizeEnabled,
      topScorerPrizeAmount: override.topScorerPrizeEnabled
        ? override.topScorerPrizeAmount
        : 0,
      bestGoalkeeperPrizeEnabled: override.bestGoalkeeperPrizeEnabled,
      bestGoalkeeperPrizeAmount: override.bestGoalkeeperPrizeEnabled
        ? override.bestGoalkeeperPrizeAmount
        : 0,
      fairPlayPrizeEnabled: override.fairPlayPrizeEnabled,
      fairPlayPrizeAmount: override.fairPlayPrizeEnabled
        ? override.fairPlayPrizeAmount
        : 0,
      topAssisterPrizeEnabled: override.topAssisterPrizeEnabled,
      topAssisterPrizeAmount: override.topAssisterPrizeEnabled
        ? override.topAssisterPrizeAmount
        : 0,
      mostMotmsPrizeEnabled: override.mostMotmsPrizeEnabled,
      mostMotmsPrizeAmount: override.mostMotmsPrizeEnabled
        ? override.mostMotmsPrizeAmount
        : 0,
      highestAvgRatingPrizeEnabled: override.highestAvgRatingPrizeEnabled,
      highestAvgRatingPrizeAmount: override.highestAvgRatingPrizeEnabled
        ? override.highestAvgRatingPrizeAmount
        : 0,
    };
  }

  return {
    topScorerPrizeEnabled: policy.topScorerPrizeEnabled,
    topScorerPrizeAmount: policy.topScorerPrizeEnabled
      ? policy.topScorerPrizeAmount
      : 0,
    bestGoalkeeperPrizeEnabled: policy.bestGoalkeeperPrizeEnabled,
    bestGoalkeeperPrizeAmount: policy.bestGoalkeeperPrizeEnabled
      ? policy.bestGoalkeeperPrizeAmount
      : 0,
    fairPlayPrizeEnabled: policy.fairPlayPrizeEnabled,
    fairPlayPrizeAmount: policy.fairPlayPrizeEnabled
      ? policy.fairPlayPrizeAmount
      : 0,
    topAssisterPrizeEnabled: policy.topAssisterPrizeEnabled,
    topAssisterPrizeAmount: policy.topAssisterPrizeEnabled
      ? policy.topAssisterPrizeAmount
      : 0,
    mostMotmsPrizeEnabled: policy.mostMotmsPrizeEnabled,
    mostMotmsPrizeAmount: policy.mostMotmsPrizeEnabled
      ? policy.mostMotmsPrizeAmount
      : 0,
    highestAvgRatingPrizeEnabled: policy.highestAvgRatingPrizeEnabled,
    highestAvgRatingPrizeAmount: policy.highestAvgRatingPrizeEnabled
      ? policy.highestAvgRatingPrizeAmount
      : 0,
  };
}

export function resolvePolicySalaryCapAmount(
  policy: Pick<
    FederationFinancePolicy,
    "salaryCapEnabled" | "salaryCapAmount" | "resolvedSalaryCapAmount"
  >,
): number | null {
  if (!policy.salaryCapEnabled) return null;
  if (
    typeof policy.resolvedSalaryCapAmount === "number" &&
    policy.resolvedSalaryCapAmount > 0
  ) {
    return policy.resolvedSalaryCapAmount;
  }
  return policy.salaryCapAmount > 0 ? policy.salaryCapAmount : null;
}

/**
 * Fallback offline puro para agrupar o fluxo de caixa por rodada (preferir sempre `cashflowTimeline` vindo do servidor).
 * Desconta pares `(original + estorno)` quando ambos ocorrem na janela para espelhar `computeClubPeriodAnalyticsFromEntries`.
 */
export function computeCashflowTimeline(
  entries: readonly FinancialLedgerEntry[],
  currentEscrowReserved = 0,
): RoundCashflowPoint[] {
  const ordered = [...entries].sort((a, b) => a.sequence - b.sequence);
  if (ordered.length === 0) return [];

  const entryIds = new Set(ordered.map((entry) => entry.id));
  const canceledInWindow = new Set<string>();
  for (const entry of ordered) {
    if (
      entry.category === "reversal" &&
      entry.reversedEntryId &&
      entryIds.has(entry.reversedEntryId)
    ) {
      canceledInWindow.add(entry.reversedEntryId);
      canceledInWindow.add(entry.id);
    }
  }

  const firstEntry = ordered[0]!;
  let runningAvailable =
    typeof firstEntry.runningBalance === "number"
      ? firstEntry.runningBalance - firstEntry.signedAmount
      : 0;

  let windowEscrowNet = 0;
  for (const entry of ordered) {
    windowEscrowNet += entry.escrowDelta;
  }
  let runningEscrow = Math.max(0, currentEscrowReserved - windowEscrowNet);

  const buckets = new Map<
    number,
    {
      credits: number;
      debits: number;
      signedNet: number;
      escrowNet: number;
      lastRunningBalance: number | null;
      hasOffRound: boolean;
    }
  >();

  let minRound = Number.POSITIVE_INFINITY;
  let maxRound = 0;
  let lastSeenRound = 0;

  for (const entry of ordered) {
    if (entry.roundNumber !== null) {
      lastSeenRound = entry.roundNumber;
    }
    const round = entry.roundNumber ?? lastSeenRound;
    if (round < minRound) minRound = round;
    if (round > maxRound) maxRound = round;

    const current = buckets.get(round) ?? {
      credits: 0,
      debits: 0,
      signedNet: 0,
      escrowNet: 0,
      lastRunningBalance: null,
      hasOffRound: false,
    };

    current.signedNet += entry.signedAmount;
    current.escrowNet += entry.escrowDelta;
    if (entry.roundNumber === null) {
      current.hasOffRound = true;
    }
    if (typeof entry.runningBalance === "number") {
      current.lastRunningBalance = entry.runningBalance;
    }

    const isOperational =
      !canceledInWindow.has(entry.id) &&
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

  const startRound = Number.isFinite(minRound) ? minRound : 0;
  const points: RoundCashflowPoint[] = [];

  for (let r = startRound; r <= maxRound; r += 1) {
    const bucket = buckets.get(r);
    if (!bucket && points.length > 0) {
      points.push({
        roundNumber: r,
        label: r === 0 ? "Início" : `R${String(r).padStart(2, "0")}`,
        accountingBalance: runningAvailable + runningEscrow,
        availableBalance: runningAvailable,
        runningEscrow,
        credits: 0,
        debits: 0,
        netDelta: 0,
        isOffRound: false,
      });
      continue;
    }
    if (!bucket) continue;

    runningAvailable =
      bucket.lastRunningBalance !== null
        ? bucket.lastRunningBalance
        : runningAvailable + bucket.signedNet;
    runningEscrow = Math.max(0, runningEscrow + bucket.escrowNet);

    points.push({
      roundNumber: r,
      label: r === 0 ? "Início" : `R${String(r).padStart(2, "0")}`,
      accountingBalance: runningAvailable + runningEscrow,
      availableBalance: runningAvailable,
      runningEscrow,
      credits: bucket.credits,
      debits: bucket.debits,
      netDelta: bucket.credits - bucket.debits,
      isOffRound: bucket.hasOffRound && r === 0,
    });
  }

  return points;
}

/**
 * Fallback offline puro para quebra por categoria (preferir sempre `categoryBreakdown` vindo do servidor).
 * Desconta pares `(original + estorno)` quando ambos ocorrem na janela para espelhar `computeClubPeriodAnalyticsFromEntries`.
 */
export function computeCategoryBreakdown(
  entries: readonly FinancialLedgerEntry[],
): CategoryBreakdownItem[] {
  const entryIds = new Set(entries.map((entry) => entry.id));
  const canceledInWindow = new Set<string>();
  for (const entry of entries) {
    if (
      entry.category === "reversal" &&
      entry.reversedEntryId &&
      entryIds.has(entry.reversedEntryId)
    ) {
      canceledInWindow.add(entry.reversedEntryId);
      canceledInWindow.add(entry.id);
    }
  }

  const groups = new Map<
    LedgerCategoryGroup,
    { credits: number; debits: number; entriesCount: number }
  >();

  for (const entry of entries) {
    if (canceledInWindow.has(entry.id)) {
      continue;
    }
    const meta = getLedgerCategoryMeta(entry.category);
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
  const effectiveSalaryCap = resolvePolicySalaryCapAmount(policy);

  if (!balances.integrityVerified) {
    alerts.push({
      id: "integrity-mismatch",
      severity: "error",
      title: "Divergência detectada no livro-razão",
      description:
        "A reconciliação matemática do ledger encontrou inconsistência entre a projeção e os lançamentos. Acione a reconciliação na aba Liga & Tesouraria.",
    });
  }

  if (isEconomyFrozen) {
    alerts.push({
      id: "economy-frozen",
      severity: "warning",
      title: "Economia temporariamente congelada",
      description:
        "Enquanto o clube estiver vago na temporada, salários, ajustes e operações de mercado permanecem congelados.",
    });
  }

  if (payroll.isOverSalaryCap && effectiveSalaryCap !== null) {
    const excess = payroll.totalRoundSalary - effectiveSalaryCap;
    alerts.push({
      id: "salary-cap-exceeded",
      severity: "error",
      title: `Teto salarial ultrapassado em ${formatFinanceCompact(excess, symbol)}/rod.`,
      description: `Regra ativa da federação: ${SALARY_CAP_ACTION_LABELS[policy.salaryCapExceedAction]}.`,
    });
  } else if (
    effectiveSalaryCap !== null &&
    payroll.salaryCapUsagePercent >= 88
  ) {
    alerts.push({
      id: "salary-cap-near",
      severity: "warning",
      title: `Folha próxima do limite (${payroll.salaryCapUsagePercent}% do teto)`,
      description: `Restam apenas ${formatFinanceCompact(payroll.salaryCapHeadroom, symbol)}/rodada de margem antes de acionar penalidades.`,
    });
  }

  // Regra: FIN-CAP-01 (A15-04) — multa por saldo negativo incide exclusivamente sobre accountingBalance < 0
  if (balances.accountingBalance < 0) {
    alerts.push({
      id: "negative-balance",
      severity: "error",
      title: "Saldo contábil em território negativo",
      description: policy.negativeBalanceRoundFineEnabled
        ? `Saldo contábil abaixo de zero aciona multa automática de ${formatFinanceCompact(policy.negativeBalanceRoundFineAmount, symbol)} a cada rodada cobrada.`
        : "Regularize o fluxo de caixa com vendas ou premiações antes de entrar em novos leilões.",
    });
  } else if (balances.availableBalance < 0) {
    alerts.push({
      id: "negative-available-escrow",
      severity: "warning",
      title: "Caixa livre temporariamente negativo devido a Escrow",
      description:
        "Seu saldo contábil segue positivo (sem multa automática de saldo negativo), mas a margem livre para novos gastos está comprometida até o desfecho das reservas.",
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
        "Sem considerar receitas futuras, o caixa livre atual não cobre toda a folha até o fim da temporada.",
    });
  }

  if (balances.escrowReserved > 0) {
    alerts.push({
      id: "escrow-active",
      severity: "info",
      title: `${formatFinanceCompact(balances.escrowReserved, symbol)} retidos em Escrow de leilões`,
      description:
        "Este valor permanece contabilizado no patrimônio, mas só volta à margem livre se o lance for superado ou cancelado.",
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: "finance-healthy",
      severity: "success",
      title: "Tesouraria equilibrada e em conformidade",
      description:
        "Caixa positivo, folha sob controle dentro das regras da federação e ledger 100% íntegro.",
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

export function resolveCupPrizeForStage(
  cup: CupPrizePolicyItem,
  stage: CupProjectionStage,
): number {
  if (!cup.config.enabled || stage === "none") return 0;
  if (stage === "champion") {
    return Math.max(0, Math.trunc(cup.config.championAmount));
  }
  if (stage === "runner_up") {
    return Math.max(0, Math.trunc(cup.config.runnerUpAmount ?? 0));
  }
  if (stage === "semifinalist") {
    if (!cup.hasSemifinals) return 0;
    return Math.max(0, Math.trunc(cup.config.semifinalistAmount ?? 0));
  }
  return 0;
}

/**
 * Calcula projeção de fechamento financeiro da temporada por cenário esportivo,
 * respeitando overrides de bônus da divisão, todas as copas reais e simulação
 * rodada a rodada de multas por saldo contábil negativo (`accountingBalance < 0`).
 * Regras: A15-10, T04-02, FIN-CAP-01, FIN-SAL-01.
 */
export function computeSeasonProjection(params: {
  balances: LedgerBalanceSummary;
  payroll: ClubPayrollSummary;
  policy: FederationFinancePolicy;
  currentRoundNumber: number;
  scenarioId: ProjectionScenarioId;
  projectedFinalPosition: number;
  activeDivisionId?: string | null;
  projectedCupStagesByCupId?: Readonly<Record<string, CupProjectionStage>>;
  /** @deprecated Prefira `projectedCupStagesByCupId` para suportar múltiplas copas. */
  projectedCupStage?: CupProjectionStage;
  clubWinRatePct?: number | null;
}): SeasonProjectionResult {
  const {
    balances,
    payroll,
    policy,
    currentRoundNumber,
    scenarioId,
    projectedFinalPosition,
    activeDivisionId = null,
    projectedCupStagesByCupId,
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

  const effectiveBonuses = resolveEffectiveDivisionMatchBonuses(
    policy,
    activeDivisionId,
  );

  let projectedMatchBonuses = 0;
  if (effectiveBonuses.winBonusEnabled) {
    projectedMatchBonuses += expectedWins * effectiveBonuses.winBonusAmount;
  }
  if (effectiveBonuses.drawBonusEnabled) {
    projectedMatchBonuses += expectedDraws * effectiveBonuses.drawBonusAmount;
  }
  if (effectiveBonuses.goalScoredBonusEnabled) {
    projectedMatchBonuses +=
      expectedGoals * effectiveBonuses.goalScoredBonusAmount;
  }
  if (effectiveBonuses.cleanSheetBonusEnabled) {
    projectedMatchBonuses +=
      expectedCleanSheets * effectiveBonuses.cleanSheetBonusAmount;
  }
  if (effectiveBonuses.lossPenaltyEnabled) {
    projectedMatchBonuses -=
      expectedLosses * effectiveBonuses.lossPenaltyAmount;
  }

  const roundFixedRevenue = policy.fixedRoundRevenueEnabled
    ? Math.max(0, Math.trunc(policy.fixedRoundRevenueAmount))
    : 0;
  const projectedFixedRevenue = remainingRounds * roundFixedRevenue;

  // Regra: FIN-SAL-01 (A15-04) — folha exclusivamente per_closed_round
  const roundPayroll = policy.salariesEnabled
    ? Math.max(0, Math.trunc(payroll.totalRoundSalary))
    : 0;
  const projectedPayrollCost = remainingRounds * roundPayroll;

  const projectedPositionPrize = policy.positionPrizesEnabled
    ? resolveDivisionPrizeForPosition(
        projectedFinalPosition,
        policy.divisionPositionPrizes,
      )
    : 0;

  let projectedCupPrize = 0;
  if (policy.cupPrizesEnabled && policy.cupPrizes.length > 0) {
    const enabledCups = policy.cupPrizes.filter((c) => c.config.enabled);
    if (projectedCupStagesByCupId) {
      for (const cup of enabledCups) {
        const stage = projectedCupStagesByCupId[cup.cupId] ?? "none";
        projectedCupPrize += resolveCupPrizeForStage(cup, stage);
      }
    } else if (projectedCupStage && projectedCupStage !== "none") {
      for (const cup of enabledCups) {
        projectedCupPrize += resolveCupPrizeForStage(cup, projectedCupStage);
      }
    }
  }

  // Regra: A15-10 / FIN-CAP-01 — multa recorrente por teto salarial + multa rodada a rodada em accountingBalance < 0
  const effectiveSalaryCap = resolvePolicySalaryCapAmount(policy);
  const roundSalaryCapFine =
    effectiveSalaryCap !== null &&
    policy.salaryCapExceedAction === "fine" &&
    payroll.isOverSalaryCap &&
    policy.salaryCapFineAmount > 0
      ? Math.max(0, Math.trunc(policy.salaryCapFineAmount))
      : 0;
  const projectedSalaryCapFines = remainingRounds * roundSalaryCapFine;

  let projectedNegativeFines = 0;
  if (
    remainingRounds > 0 &&
    policy.negativeBalanceRoundFineEnabled &&
    policy.negativeBalanceRoundFineAmount > 0
  ) {
    const fineAmount = Math.max(
      0,
      Math.trunc(policy.negativeBalanceRoundFineAmount),
    );
    const baseBonusPerRound = Math.trunc(
      projectedMatchBonuses / remainingRounds,
    );
    const bonusRemainder =
      projectedMatchBonuses - baseBonusPerRound * remainingRounds;
    const remainderStep = bonusRemainder >= 0 ? 1 : -1;
    const remainderAbs = Math.abs(bonusRemainder);

    let simulatedAccountingBalance = balances.accountingBalance;
    for (let r = 0; r < remainingRounds; r += 1) {
      const roundBonus =
        baseBonusPerRound + (r < remainderAbs ? remainderStep : 0);
      simulatedAccountingBalance +=
        roundBonus + roundFixedRevenue - roundPayroll - roundSalaryCapFine;
      if (simulatedAccountingBalance < 0) {
        projectedNegativeFines += fineAmount;
        simulatedAccountingBalance -= fineAmount;
      }
    }
  }

  const projectedEndBalance =
    balances.availableBalance +
    projectedMatchBonuses +
    projectedFixedRevenue +
    projectedPositionPrize +
    projectedCupPrize -
    projectedPayrollCost -
    projectedSalaryCapFines -
    projectedNegativeFines;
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
    projectedSalaryCapFines,
    projectedNegativeFines,
    projectedEndBalance,
    projectedNetDelta,
    expectedWinRatePct: effectiveWinRate,
    projectedFinalPosition,
  };
}

function safePercentHalfUp(amount: number, pct: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(pct)) {
    return 0;
  }
  const safeAmount = Math.max(0, Math.trunc(amount));
  const safePercent = Math.min(100, Math.max(0, Math.round(pct)));
  if (
    safeAmount === 0 ||
    safePercent === 0 ||
    !Number.isSafeInteger(safeAmount)
  ) {
    return 0;
  }
  return applyPercentHalfUpNumber(safeAmount, safePercent);
}

function resolveRowMarketValueForSimulation(
  row: PayrollPlayerRow,
): number | null {
  if (row.resolvedMarketValue !== undefined) {
    if (
      row.resolvedMarketValue === null ||
      !Number.isFinite(row.resolvedMarketValue)
    ) {
      return null;
    }
    return Math.max(0, Math.trunc(row.resolvedMarketValue));
  }
  if (!Number.isFinite(row.marketValue) || row.marketValue <= 0) {
    return null;
  }
  return Math.trunc(row.marketValue);
}

/**
 * Simulador puro "E se?" de impacto financeiro no mercado (compra/leilão/agente livre + venda/dispensa).
 * Regras: FIN-LED-03, FIN-VAL-01, FIN-CAP-01, FIN-ROL-01, MKT-LOA-01, SQD-ELE-01, T03-05, A15-10.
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
  const effectiveSalaryCap = resolvePolicySalaryCapAmount(policy);

  const rawPurchasePrice = Number.isFinite(input.purchasePrice)
    ? Math.max(0, Math.trunc(input.purchasePrice))
    : 0;
  const hasIncomingPlayer =
    input.includeIncomingPlayer !== undefined
      ? input.includeIncomingPlayer
      : rawPurchasePrice > 0 || input.acquisitionType === "loan_in";
  const safePurchasePrice = hasIncomingPlayer ? rawPurchasePrice : 0;

  const loansAllowed = policy.loansEnabled ?? true;
  const isBlockedLoanAttempt =
    hasIncomingPlayer && input.acquisitionType === "loan_in" && !loansAllowed;

  const taxPercent =
    typeof policy.marketPurchaseTaxPercent === "number"
      ? policy.marketPurchaseTaxPercent
      : policy.marketPurchaseTaxPct;
  const refundPercent =
    typeof policy.playerReleaseRefundPercent === "number"
      ? policy.playerReleaseRefundPercent
      : policy.playerReleaseRefundPct;

  // Regra: FIN-LED-03 / T03-05 — cálculo exato em BigInt half_up (espelho do Money.applyBasisPoints)
  const marketTaxAmount =
    hasIncomingPlayer &&
    safePurchasePrice > 0 &&
    input.acquisitionType === "buy" &&
    policy.marketPurchaseTaxEnabled &&
    taxPercent > 0
      ? safePercentHalfUp(safePurchasePrice, taxPercent)
      : 0;
  const purchaseTotalCost = safePurchasePrice + marketTaxAmount;

  const targetSalaryInfo =
    hasIncomingPlayer &&
    policy.salariesEnabled &&
    !(
      input.acquisitionType === "loan_in" &&
      loansAllowed &&
      policy.loanSalaryPayer === "origin_club"
    )
      ? resolvePlayerRoundSalary(input.targetOverall, policy.ovrSalaryTiers)
      : { salaryPerRound: 0, tierLabel: "—" };
  const targetPlayerRoundSalary = targetSalaryInfo.salaryPerRound;

  const departingSet = new Set(input.departingPlayerIds);
  let saleIncome = 0;
  let releaseRefundIncome = 0;
  let releasedRoundSalary = 0;
  let departingOwnedCount = 0;

  // Regra: A15-10 / MKT-LOA-01 — atletas emprestados (`isOnLoan`) ou cedidos (`isLoanedOut`) não podem ser vendidos/dispensados
  for (const row of payroll.players) {
    if (!departingSet.has(row.playerId)) continue;
    if (row.isOnLoan || row.isLoanedOut) continue;

    departingOwnedCount += 1;
    releasedRoundSalary += row.roundSalary;
    const action = input.departureActionByPlayerId[row.playerId] ?? "sell";
    const resolvedVal = resolveRowMarketValueForSimulation(row);

    if (action === "sell") {
      const custom = input.customSalePriceByPlayerId[row.playerId];
      const saleValue =
        custom !== undefined && Number.isFinite(custom)
          ? Math.max(0, Math.trunc(custom))
          : (resolvedVal ?? 0);
      saleIncome += saleValue;
    } else if (
      policy.playerReleaseRefundMode === "percentage" &&
      resolvedVal !== null &&
      resolvedVal > 0
    ) {
      releaseRefundIncome += safePercentHalfUp(resolvedVal, refundPercent);
    }
  }

  const currentSquadCount = payroll.players.filter(
    (row) => !row.isLoanedOut,
  ).length;
  const projectedSquadCount = Math.max(
    0,
    currentSquadCount - departingOwnedCount + (hasIncomingPlayer ? 1 : 0),
  );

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
    effectiveSalaryCap !== null && effectiveSalaryCap > 0
      ? Number(
          (BigInt(projectedRoundSalary) * 1000n +
            BigInt(effectiveSalaryCap) / 2n) /
            BigInt(effectiveSalaryCap),
        ) / 10
      : 0;

  const projectedPayrollCoverageRounds =
    !policy.salariesEnabled || projectedRoundSalary <= 0
      ? null
      : projectedAvailableBalance <= 0
        ? 0
        : Math.min(999, Math.floor(projectedAvailableBalance / projectedRoundSalary));

  const blockingReasons: string[] = [];
  const cautionReasons: string[] = [];

  if (isBlockedLoanAttempt) {
    blockingReasons.push(
      "Empréstimos estão desativados no regulamento desta federação.",
    );
  }

  if (projectedSquadCount > MAX_SQUAD_SIZE) {
    blockingReasons.push(
      `Elenco projetado (${projectedSquadCount} atletas) ultrapassa o limite máximo de ${MAX_SQUAD_SIZE} jogadores do PES 6.`,
    );
  } else if (departingOwnedCount > 0 && projectedSquadCount < MIN_SQUAD_SIZE) {
    cautionReasons.push(
      `Elenco projetado ficará com ${projectedSquadCount} atleta(s), abaixo do mínimo recomendado de ${MIN_SQUAD_SIZE} titulares.`,
    );
  }

  // Regra: FIN-CAP-01 — limite de saldo negativo bloqueia apenas gastos voluntários (contratações/compras), nunca vendas/dispensas puras
  const isVoluntaryOutflowOperation =
    hasIncomingPlayer && purchaseTotalCost > 0;
  if (projectedAvailableBalance < negativeFloor) {
    if (isVoluntaryOutflowOperation) {
      blockingReasons.push(
        `Operação ultrapassa o limite de caixa permitido (${formatFinanceCurrency(negativeFloor, symbol)}). Faltam ${formatFinanceCurrency(negativeFloor - projectedAvailableBalance, symbol)}.`,
      );
    } else {
      cautionReasons.push(
        `O clube permanece abaixo do limite de caixa (${formatFinanceCurrency(negativeFloor, symbol)}); vendas e dispensas seguem permitidas para regularização, mas novos gastos voluntários permanecem bloqueados.`,
      );
    }
  } else if (projectedAvailableBalance < 0) {
    cautionReasons.push(
      `O clube entrará em saldo negativo (${formatFinanceCurrency(projectedAvailableBalance, symbol)}), dentro da tolerância da federação.`,
    );
  }

  // Regra: FIN-CAP-01 — `block_signings` bloqueia apenas novas contratações (hasIncomingPlayer === true), nunca vendas/dispensas puras
  if (
    effectiveSalaryCap !== null &&
    projectedRoundSalary > effectiveSalaryCap
  ) {
    const excess = projectedRoundSalary - effectiveSalaryCap;
    if (
      hasIncomingPlayer &&
      policy.salaryCapExceedAction === "block_signings"
    ) {
      blockingReasons.push(
        `Folha projetada (${formatFinanceCompact(projectedRoundSalary, symbol)}/rod.) excede o teto salarial da federação em ${formatFinanceCompact(excess, symbol)} — novas contratações são bloqueadas.`,
      );
    } else {
      cautionReasons.push(
        `Folha projetada ainda excede o teto salarial da federação em ${formatFinanceCompact(excess, symbol)}/rod. (${SALARY_CAP_ACTION_LABELS[policy.salaryCapExceedAction]}).`,
      );
    }
  } else if (
    effectiveSalaryCap !== null &&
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

  // Regra: FIN-ROL-01 (A15-10) — balanceCap atua somente na virada de temporada
  if (
    policy.balanceCap !== null &&
    projectedAvailableBalance > policy.balanceCap
  ) {
    cautionReasons.push(
      `Saldo projetado acima do teto de acúmulo (${formatFinanceCompact(policy.balanceCap, symbol)}): não trava vendas durante a temporada, mas eventual excedente será ajustado apenas na virada de temporada (balance_cap_adjustment).`,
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
          "Movimentação totalmente viável: respeita saldo disponível, limite de elenco, teto salarial e cobertura da folha.",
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
    projectedSquadCount,
    verdict,
    reasons,
  };
}

function escapeCsvTextCell(raw: string): string {
  // Neutraliza injeção de fórmulas em planilhas (Excel/Sheets — OWASP CSV Injection), alinhado ao backend
  const neutralized = /^[\t\r\n]|^\s*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",;\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Serializa lançamentos do ledger em CSV UTF-8 com BOM (`\uFEFF`) seguro para Excel/Sheets.
 * Regra: A15-17.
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
    const running =
      entry.runningBalance ?? runningBalanceById.get(entry.id) ?? 0;
    return [
      String(Math.trunc(entry.sequence)),
      escapeCsvTextCell(entry.createdAtIso),
      entry.roundNumber !== null ? String(Math.trunc(entry.roundNumber)) : "",
      escapeCsvTextCell(getLedgerCategoryMeta(entry.category).label),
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

  return `\uFEFF${[header, ...rows].join("\n")}`;
}
