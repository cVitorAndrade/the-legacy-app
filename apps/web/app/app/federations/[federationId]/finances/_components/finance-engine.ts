import {
  applyPercentHalfUpNumber,
  formatCompactCurrency as formatCompactCurrencyAmount,
  formatExactCurrency as formatCurrencyAmount,
  type DivisionPositionPrizeTier,
  type OvrSalaryTier,
  type SalaryCapExceedAction,
} from "@repo/contracts";
import type {
  CategoryBreakdownItem,
  ClubFinanceState,
  ClubPayrollSummary,
  CupPrizePolicyItem,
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
  CategoryBreakdownItem,
  ClubFinanceState,
  ClubPayrollSummary,
  CupPrizePolicyItem,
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
 * Agrupa o fluxo de caixa por rodada ancorado no `runningBalance` autoritativo vindo do servidor
 * (preserva continuidade FIN-ROL-01 mesmo ao filtrar por temporada T2+ ou em janelas paginadas).
 */
export function computeCashflowTimeline(
  entries: readonly FinancialLedgerEntry[],
  currentEscrowReserved = 0,
): RoundCashflowPoint[] {
  const ordered = [...entries].sort((a, b) => a.sequence - b.sequence);
  if (ordered.length === 0) return [];

  // Deriva saldo base anterior ao primeiro lançamento da janela para preservar continuidade FIN-ROL-01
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
    };

    current.signedNet += entry.signedAmount;
    current.escrowNet += entry.escrowDelta;
    if (typeof entry.runningBalance === "number") {
      current.lastRunningBalance = entry.runningBalance;
    }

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
        credits: 0,
        debits: 0,
        netDelta: 0,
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
        ? `Saldo abaixo de zero aciona multa automática de ${formatFinanceCompact(policy.negativeBalanceRoundFineAmount, symbol)} a cada rodada cobrada.`
        : "Regularize o fluxo de caixa com vendas ou premiações antes de entrar em novos leilões.",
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
  if (
    policy.cupPrizesEnabled &&
    policy.cupPrizes.length > 0 &&
    projectedCupStage !== "none"
  ) {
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

/**
 * Simulador puro "E se?" de impacto financeiro no mercado (compra/leilão + venda/dispensa).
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
  // Regra: FIN-LED-03 / T03-05 — cálculo exato em BigInt half_up (espelho do Money.applyBasisPoints)
  const marketTaxAmount =
    safePurchasePrice > 0 &&
    input.acquisitionType === "buy" &&
    policy.marketPurchaseTaxEnabled &&
    policy.marketPurchaseTaxPct > 0
      ? safePercentHalfUp(safePurchasePrice, policy.marketPurchaseTaxPct)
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
      releaseRefundIncome += safePercentHalfUp(
        row.marketValue,
        policy.playerReleaseRefundPct,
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

  if (
    policy.balanceCap !== null &&
    projectedAvailableBalance > policy.balanceCap
  ) {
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

  return [header, ...rows].join("\n");
}
