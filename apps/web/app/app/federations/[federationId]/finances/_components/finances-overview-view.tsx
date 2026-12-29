"use client";

import { useId, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Coins,
  Info,
  Lock,
  ReceiptText,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import {
  formatFinanceCompact,
  formatFinanceCurrency,
  formatLedgerTimestampBr,
  formatSignedFinanceCurrency,
  getLedgerCategoryMeta,
  resolvePolicySalaryCapAmount,
  type CategoryBreakdownItem,
  type ClubFinanceState,
  type ClubPayrollSummary,
  type FederationFinancePolicy,
  type FinanceHealthAlert,
  type FinanceViewTab,
  type FinancialLedgerEntry,
  type LedgerBalanceSummary,
  type RoundCashflowPoint,
  type SeasonProjectionResult,
} from "./finance-engine";

interface FinancesOverviewViewProps {
  financeState: ClubFinanceState;
  recentEntries?: FinancialLedgerEntry[];
  policy: FederationFinancePolicy;
  balances: LedgerBalanceSummary;
  payroll: ClubPayrollSummary;
  cashflowTimeline: RoundCashflowPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  healthAlerts: FinanceHealthAlert[];
  seasonProjection: SeasonProjectionResult | null;
  federationTimezone: string;
  onSelectTab: (tab: FinanceViewTab) => void;
  onInspectEntry: (entryId: string) => void;
}

function CashflowEvolutionChart({
  timeline,
  currencySymbol,
  negativeFloor,
}: {
  timeline: RoundCashflowPoint[];
  currencySymbol: string;
  negativeFloor: number;
}) {
  const gradientId = useId();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  if (timeline.length < 2) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-border/70 bg-background/50 p-6 text-center text-xs text-muted-foreground">
        Os dados de evolução do caixa serão plotados conforme as rodadas forem
        liquidadas.
      </div>
    );
  }

  const width = 680;
  const height = 220;
  const padLeft = 64;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues = timeline.flatMap((p) => [
    p.accountingBalance,
    p.availableBalance,
  ]);
  const rawMin = Math.min(
    ...allValues,
    negativeFloor < 0 ? negativeFloor : allValues[0]!,
  );
  const rawMax = Math.max(...allValues);
  // Regra: A15-13 — escala proporcional à magnitude real (evita achatar moedas de baixa escala como 0..10.000)
  const magnitude = Math.max(Math.abs(rawMax), Math.abs(rawMin));
  const span = Math.max(1, rawMax - rawMin, magnitude * 0.05);
  const minVal = rawMin - span * 0.12;
  const maxVal = rawMax + span * 0.12;
  const range = Math.max(1, maxVal - minVal);

  const getX = (index: number) =>
    padLeft + (index / Math.max(1, timeline.length - 1)) * plotW;
  const getY = (value: number) =>
    padTop + plotH - ((value - minVal) / range) * plotH;

  const accountingPath = timeline
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(1)} ${getY(pt.accountingBalance).toFixed(1)}`,
    )
    .join(" ");

  const availablePath = timeline
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(1)} ${getY(pt.availableBalance).toFixed(1)}`,
    )
    .join(" ");

  const areaPath = `${accountingPath} L ${getX(timeline.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const activeIdx =
    selectedIndex !== null && selectedIndex < timeline.length
      ? selectedIndex
      : timeline.length - 1;
  const activePoint = timeline[activeIdx]!;

  const yTicks = [0, 0.5, 1].map((ratio) => {
    const value = minVal + range * ratio;
    return { value, y: getY(value) };
  });

  const showZeroLine = minVal < 0 && maxVal > 0;
  const zeroY = getY(0);

  return (
    <div className="space-y-3">
      {/* Telemetria da rodada selecionada */}
      <div
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/75 bg-background/65 px-3.5 py-2.5 text-xs tabular-nums"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-sm border border-primary/40 bg-primary/12 px-2 py-0.5 font-heading text-[10px] font-black uppercase tracking-widest text-primary">
            {activePoint.isOffRound
              ? `${activePoint.label} (Avulso)`
              : activePoint.roundNumber === 0
                ? "Abertura"
                : `Rodada ${String(activePoint.roundNumber).padStart(2, "0")}`}
          </span>
          <span className="font-heading text-sm font-black text-foreground">
            {formatFinanceCurrency(activePoint.accountingBalance, currencySymbol)}
          </span>
          {(activePoint.runningEscrow > 0 ||
            activePoint.accountingBalance !== activePoint.availableBalance) && (
            <span className="font-mono text-[10px] text-quaternary">
              (Livre:{" "}
              {formatFinanceCompact(
                activePoint.availableBalance,
                currencySymbol,
              )}
              {activePoint.runningEscrow > 0
                ? ` • Escrow: ${formatFinanceCompact(activePoint.runningEscrow, currencySymbol)}`
                : ""}
              )
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
          <span className="text-primary">
            +{formatFinanceCompact(activePoint.credits, currencySymbol)}
          </span>
          <span className="text-tertiary">
            -{formatFinanceCompact(activePoint.debits, currencySymbol)}
          </span>
          <span
            className={cn(
              "font-bold",
              activePoint.netDelta >= 0 ? "text-secondary" : "text-tertiary",
            )}
          >
            Líq.{" "}
            {formatSignedFinanceCurrency(activePoint.netDelta, currencySymbol)}
          </span>
        </div>
      </div>

      {/* Gráfico SVG */}
      <div className="overflow-x-auto scrollbar-thin">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="group"
          aria-label={`Evolução do saldo contábil do clube (${timeline[0]?.label ?? "Início"} até ${timeline[timeline.length - 1]?.label ?? "atual"})`}
          className="h-56 w-full min-w-[480px] select-none"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.28" />
              <stop
                offset="100%"
                stopColor="var(--primary)"
                stopOpacity="0.01"
              />
            </linearGradient>
          </defs>

          {/* Grid horizontal */}
          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke="var(--border)"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 3}
                textAnchor="end"
                fill="var(--muted-foreground)"
                fontSize="10"
                fontFamily="monospace"
              >
                {formatFinanceCompact(tick.value, currencySymbol)}
              </text>
            </g>
          ))}

          {/* Linha de zero se houver saldo negativo */}
          {showZeroLine && (
            <line
              x1={padLeft}
              y1={zeroY}
              x2={width - padRight}
              y2={zeroY}
              stroke="var(--tertiary)"
              strokeDasharray="4 3"
              strokeWidth="1.2"
            />
          )}

          {/* Área preenchida */}
          <path d={areaPath} fill={`url(#${gradientId})`} />

          {/* Linha de saldo disponível (quando diverge por escrow) */}
          <path
            d={availablePath}
            fill="none"
            stroke="var(--secondary)"
            strokeWidth="1.75"
            strokeDasharray="4 3"
            opacity="0.75"
          />

          {/* Linha principal (saldo contábil) */}
          <path
            d={accountingPath}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Linha guia vertical da rodada em foco */}
          <line
            x1={getX(activeIdx)}
            y1={padTop}
            x2={getX(activeIdx)}
            y2={padTop + plotH}
            stroke="var(--primary)"
            strokeOpacity="0.35"
            strokeDasharray="2 3"
            strokeWidth="1"
          />

          {/* Pontos interativos + labels X */}
          {timeline.map((pt, idx) => {
            const cx = getX(idx);
            const cy = getY(pt.accountingBalance);
            const isSelected = idx === activeIdx;
            const showLabel =
              timeline.length <= 12 ||
              idx === 0 ||
              idx === timeline.length - 1 ||
              idx % 2 === 0;

            return (
              <g
                key={`${pt.roundNumber}-${pt.isOffRound ? "off" : "r"}-${idx}`}
              >
                {focusedIndex === idx && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={10}
                    fill="none"
                    stroke="var(--ring)"
                    strokeWidth={2}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 5.5 : 3.2}
                  fill={isSelected ? "var(--primary)" : "var(--bento-card)"}
                  stroke="var(--primary)"
                  strokeWidth={isSelected ? 2 : 1.75}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={14}
                  fill="transparent"
                  role="button"
                  tabIndex={0}
                  aria-label={`${pt.label}: saldo contábil ${formatFinanceCurrency(pt.accountingBalance, currencySymbol)}`}
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onFocus={() => {
                    setSelectedIndex(idx);
                    setFocusedIndex(idx);
                  }}
                  onBlur={() => setFocusedIndex(null)}
                  onClick={() => setSelectedIndex(idx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedIndex(idx);
                    }
                  }}
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    fill={
                      isSelected ? "var(--primary)" : "var(--muted-foreground)"
                    }
                    fontSize="10"
                    fontWeight={isSelected ? "700" : "500"}
                    fontFamily="monospace"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legenda */}
      <div className="flex flex-wrap items-center gap-4 font-mono text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-0.5 w-4 rounded-full bg-primary"
            aria-hidden="true"
          />
          <span>Saldo Contábil</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-0.5 w-4 border-t-2 border-dashed border-secondary"
            aria-hidden="true"
          />
          <span>Caixa Livre (descontando Escrow)</span>
        </span>
      </div>
    </div>
  );
}

export function FinancesOverviewView({
  financeState,
  recentEntries: recentEntriesProp,
  policy,
  balances,
  payroll,
  cashflowTimeline,
  categoryBreakdown,
  healthAlerts,
  seasonProjection,
  federationTimezone,
  onSelectTab,
  onInspectEntry,
}: FinancesOverviewViewProps) {
  const symbol = policy.currencySymbol;
  const remainingRounds = Math.max(
    0,
    policy.totalSeasonRounds - financeState.currentRoundNumber,
  );
  const recentEntries: FinancialLedgerEntry[] =
    recentEntriesProp !== undefined
      ? recentEntriesProp.slice(0, 6)
      : [...financeState.entries].reverse().slice(0, 6);

  const effectiveSalaryCap = resolvePolicySalaryCapAmount(policy);
  const capScale =
    effectiveSalaryCap !== null
      ? Math.min(1, payroll.salaryCapUsagePercent / 100)
      : 0;

  const maxCategoryMagnitude = Math.max(
    1,
    ...categoryBreakdown.map((item) => Math.max(item.credits, item.debits)),
  );

  const negativeFloor =
    policy.negativeBalanceMode === "allow_up_to_limit"
      ? -policy.negativeBalanceLimit
      : 0;

  const resolvedSquadValue =
    payroll.resolvedTotalMarketValue ??
    (payroll.totalMarketValue > 0 ? payroll.totalMarketValue : null);

  return (
    <div className="flex flex-col gap-5">
      {/* Faixa de 4 KPIs principais */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-4">
        {/* KPI 1: Caixa Livre, Escrow & Poder de Lance simultâneos (A15-15) */}
        <div className="relative overflow-hidden rounded-2xl border border-primary/40 bg-bento-card p-4 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Caixa Livre Disponível
            </span>
            <Coins className="size-4 text-primary" aria-hidden="true" />
          </div>
          <p
            title={formatFinanceCurrency(balances.availableBalance, symbol)}
            className={cn(
              "mt-2 font-heading text-3xl font-black leading-none tabular-nums",
              balances.availableBalance >= 0 ? "text-primary" : "text-tertiary",
            )}
          >
            {formatFinanceCompact(balances.availableBalance, symbol)}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono text-[10px] text-muted-foreground tabular-nums">
            <span>
              Contábil:{" "}
              <strong className="text-foreground">
                {formatFinanceCompact(balances.accountingBalance, symbol)}
              </strong>
            </span>
            <span>
              Lance máx.:{" "}
              <strong className="text-secondary">
                {formatFinanceCompact(balances.maxBidPower, symbol)}
              </strong>
            </span>
            {balances.escrowReserved > 0 && (
              <span className="inline-flex items-center gap-0.5 text-quaternary">
                <Lock className="size-2.5" aria-hidden="true" />
                <span>
                  Escrow:{" "}
                  {formatFinanceCompact(balances.escrowReserved, symbol)}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* KPI 2: Folha por Rodada vs Teto */}
        <div
          className={cn(
            "rounded-2xl border bg-bento-card p-4",
            payroll.isOverSalaryCap ? "border-tertiary/55" : "border-border/80",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Folha Salarial / Rodada
            </span>
            <Banknote
              className={cn(
                "size-4",
                payroll.isOverSalaryCap ? "text-tertiary" : "text-quaternary",
              )}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
            <span className="font-heading text-2xl font-black leading-none text-foreground">
              {policy.salariesEnabled
                ? formatFinanceCompact(payroll.totalRoundSalary, symbol)
                : "Desligada"}
            </span>
            {effectiveSalaryCap !== null && (
              <span
                className={cn(
                  "font-mono text-xs font-bold",
                  payroll.isOverSalaryCap
                    ? "text-tertiary"
                    : payroll.salaryCapUsagePercent >= 88
                      ? "text-quaternary"
                      : "text-primary",
                )}
              >
                {payroll.salaryCapUsagePercent}% teto
              </span>
            )}
          </div>
          {effectiveSalaryCap !== null ? (
            <div
              aria-hidden="true"
              className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-card"
            >
              <div
                className={cn(
                  "h-full w-full origin-left rounded-full",
                  payroll.isOverSalaryCap
                    ? "bg-tertiary"
                    : payroll.salaryCapUsagePercent >= 88
                      ? "bg-quaternary"
                      : "bg-primary",
                )}
                style={{ transform: `scaleX(${capScale})` }}
              />
            </div>
          ) : (
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-card" />
          )}
          <p className="mt-1.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            {payroll.payrollCoverageRounds === null
              ? "Sem cobrança periódica ativa"
              : `Cobre ~${payroll.payrollCoverageRounds} rod. (${remainingRounds} rest.)`}
          </p>
        </div>

        {/* KPI 3: Balanço Operacional da Temporada */}
        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Fluxo da Temporada
            </span>
            {balances.netSeasonFlow >= 0 ? (
              <TrendingUp className="size-4 text-primary" aria-hidden="true" />
            ) : (
              <TrendingDown
                className="size-4 text-tertiary"
                aria-hidden="true"
              />
            )}
          </div>
          <p
            className={cn(
              "mt-2 font-heading text-2xl font-black leading-none tabular-nums",
              balances.netSeasonFlow >= 0 ? "text-primary" : "text-tertiary",
            )}
          >
            {balances.netSeasonFlow >= 0 ? "+" : ""}
            {formatFinanceCompact(balances.netSeasonFlow, symbol)}
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
            <span className="inline-flex items-center gap-0.5 text-primary">
              <ArrowUpRight className="size-3" aria-hidden="true" />
              {formatFinanceCompact(balances.totalOperationalCredits, symbol)}
            </span>
            <span className="inline-flex items-center gap-0.5 text-tertiary">
              <ArrowDownRight className="size-3" aria-hidden="true" />
              {formatFinanceCompact(balances.totalOperationalDebits, symbol)}
            </span>
          </div>
        </div>

        {/* KPI 4: Patrimônio & Projeção (FIN-VAL-01 híbrido) */}
        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Fechamento Projetado
            </span>
            <Wallet className="size-4 text-secondary" aria-hidden="true" />
          </div>
          <p
            className={cn(
              "mt-2 font-heading text-2xl font-black leading-none tabular-nums",
              (seasonProjection?.projectedEndBalance ?? 0) >= 0
                ? "text-secondary"
                : "text-tertiary",
            )}
          >
            {seasonProjection
              ? formatFinanceCompact(
                  seasonProjection.projectedEndBalance,
                  symbol,
                )
              : "—"}
          </p>
          <p className="mt-2.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            {payroll.marketValueBasis === "disabled" ||
            resolvedSquadValue === null ? (
              <>
                Valor do elenco: <strong className="text-foreground">—</strong>{" "}
                • Tabela OVR desativada
              </>
            ) : payroll.marketValueBasis === "acquisition_cost" ? (
              <>
                Elenco:{" "}
                <strong className="text-foreground">
                  {formatFinanceCompact(resolvedSquadValue, symbol)}
                </strong>{" "}
                • Base: custo de aquisição
              </>
            ) : payroll.marketValueBasis === "ovr_reference" ? (
              <>
                Elenco avaliado em{" "}
                <strong className="text-foreground">
                  {formatFinanceCompact(resolvedSquadValue, symbol)}
                </strong>
              </>
            ) : (
              <>
                Valor do elenco: <strong className="text-foreground">—</strong>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Grade Bento Principal: Gráfico + Alertas/Saúde */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.95fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.95fr)]">
        {/* Coluna Esquerda: Evolução de Caixa + Quebra por Categoria */}
        <div className="flex min-w-0 flex-col gap-5">
          <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
              <div>
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Evolução de Caixa por Rodada
                </h2>
                <p className="mt-0.5 font-sans text-xs text-muted-foreground">
                  Passe o mouse ou selecione uma rodada para inspecionar entradas
                  e saídas líquidas.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelectTab("simulator")}
                className="h-8 cursor-pointer gap-1.5 border-border/80 bg-background/70 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
              >
                <span>Simular Fechamento</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-5">
              <CashflowEvolutionChart
                timeline={cashflowTimeline}
                currencySymbol={symbol}
                negativeFloor={negativeFloor}
              />
            </div>
          </section>

          {/* Quebra Operacional por Categoria */}
          <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
              <div>
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Receitas &amp; Despesas por Origem
                </h2>
                <p className="mt-0.5 font-sans text-xs text-muted-foreground">
                  Distribuição acumulada de créditos e débitos operacionais no
                  período selecionado.
                </p>
              </div>
              <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                {balances.entriesCount} lanç.
              </span>
            </div>

            <div className="space-y-3.5 p-5">
              {categoryBreakdown.length === 0 ? (
                <p className="font-sans text-xs text-muted-foreground">
                  Nenhuma movimentação operacional registrada após a abertura do
                  orçamento.
                </p>
              ) : (
                categoryBreakdown.map((item) => {
                  const creditScale = Math.min(
                    1,
                    item.credits / maxCategoryMagnitude,
                  );
                  const debitScale = Math.min(
                    1,
                    item.debits / maxCategoryMagnitude,
                  );

                  return (
                    <div
                      key={item.group}
                      className="space-y-2 rounded-xl border border-border/65 bg-background/55 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                            {item.label}
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            ({item.entriesCount})
                          </span>
                        </div>
                        <span
                          className={cn(
                            "font-mono text-xs font-bold",
                            item.net >= 0 ? "text-primary" : "text-tertiary",
                          )}
                        >
                          {formatSignedFinanceCurrency(item.net, symbol)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
                            <span>Entradas</span>
                            <span className="text-primary">
                              +{formatFinanceCompact(item.credits, symbol)}
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            className="h-1.5 w-full overflow-hidden rounded-full bg-card"
                          >
                            <div
                              className="h-full w-full origin-left rounded-full bg-primary"
                              style={{ transform: `scaleX(${creditScale})` }}
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
                            <span>Saídas</span>
                            <span className="text-tertiary">
                              -{formatFinanceCompact(item.debits, symbol)}
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            className="h-1.5 w-full overflow-hidden rounded-full bg-card"
                          >
                            <div
                              className="h-full w-full origin-left rounded-full bg-tertiary"
                              style={{ transform: `scaleX(${debitScale})` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Coluna Direita: Saúde & Fair Play + Últimas Movimentações */}
        <div className="flex min-w-0 flex-col gap-5">
          {/* Alertas de Fair Play e Saúde Financeira */}
          <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Saúde Financeira &amp; Fair Play
                </h2>
              </div>
              <span
                className={cn(
                  "font-mono text-[10px] font-bold uppercase",
                  balances.integrityVerified
                    ? "text-primary"
                    : "text-tertiary",
                )}
              >
                {balances.integrityVerified ? "Íntegro" : "Verificar"}
              </span>
            </div>

            <ul className="space-y-2.5 p-5">
              {healthAlerts.map((alert) => {
                const styleMap = {
                  error: "border-tertiary/50 bg-tertiary/10 text-tertiary",
                  warning:
                    "border-quaternary/50 bg-quaternary/10 text-quaternary",
                  info: "border-secondary/45 bg-secondary/10 text-secondary",
                  success: "border-primary/45 bg-primary/10 text-primary",
                };
                const AlertIcon =
                  alert.severity === "error" || alert.severity === "warning"
                    ? AlertTriangle
                    : alert.severity === "info"
                      ? Info
                      : CheckCircle2;

                return (
                  <li
                    key={alert.id}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3.5",
                      styleMap[alert.severity],
                    )}
                  >
                    <AlertIcon
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-heading text-xs font-black uppercase tracking-wide text-foreground">
                        {alert.title}
                      </p>
                      <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
                        {alert.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Últimos Lançamentos do Ledger */}
          <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
              <div className="flex items-center gap-2">
                <ReceiptText
                  className="size-4 text-secondary"
                  aria-hidden="true"
                />
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Últimos Lançamentos
                </h2>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelectTab("ledger")}
                className="h-7 cursor-pointer gap-1 border-border/80 bg-background/70 px-2.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <span>Ver Extrato</span>
                <ArrowRight className="size-3" aria-hidden="true" />
              </Button>
            </div>

            {recentEntries.length === 0 ? (
              <p className="px-5 py-8 text-center font-sans text-xs text-muted-foreground">
                Nenhum lançamento registrado neste livro-razão até o momento.
              </p>
            ) : (
              <ul className="divide-y divide-border/55">
                {recentEntries.map((entry) => {
                  const meta = getLedgerCategoryMeta(entry.category);
                  const isReversed =
                    Boolean(entry.isReversed) ||
                    balances.reversedEntryIds.has(entry.id);
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => onInspectEntry(entry.id)}
                        className="flex w-full cursor-pointer items-start justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-card/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                              #{entry.sequence}
                            </span>
                            <span className="rounded-sm border border-border/80 bg-background/75 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider text-secondary">
                              {meta.shortLabel}
                            </span>
                            {isReversed && (
                              <span className="rounded-sm border border-quaternary/45 bg-quaternary/12 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-quaternary">
                                Estornado
                              </span>
                            )}
                          </div>
                          <p
                            className={cn(
                              "truncate font-sans text-xs font-medium",
                              isReversed
                                ? "line-through text-muted-foreground"
                                : "text-foreground",
                            )}
                          >
                            {entry.description}
                          </p>
                          <p className="font-mono text-[10px] text-muted-foreground">
                            {formatLedgerTimestampBr(
                              entry.createdAtIso,
                              federationTimezone,
                            )}{" "}
                            • {entry.counterpartyLabel}
                          </p>
                        </div>

                        <span
                          className={cn(
                            "shrink-0 font-mono text-xs font-bold tabular-nums",
                            isReversed
                              ? "line-through text-muted-foreground"
                              : entry.signedAmount >= 0
                                ? "text-primary"
                                : "text-tertiary",
                          )}
                        >
                          {formatSignedFinanceCurrency(
                            entry.signedAmount,
                            symbol,
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
