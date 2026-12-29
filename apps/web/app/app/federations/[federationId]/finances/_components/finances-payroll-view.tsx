"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Crown,
  EyeOff,
  Layers,
  Search,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import type { PayrollContractOrigin } from "../../../../../../types/finances";
import type { PositionCategory } from "../../../../../../types/players";
import {
  formatFinanceCompact,
  formatFinanceCurrency,
  resolvePolicySalaryCapAmount,
  SALARY_CAP_ACTION_LABELS,
  type ClubPayrollSummary,
  type FederationFinancePolicy,
} from "./finance-engine";

interface FinancesPayrollViewProps {
  federationId: string;
  clubId: string;
  policy: FederationFinancePolicy;
  payroll: ClubPayrollSummary;
  currentRoundNumber: number;
  isRosterMasked?: boolean;
  participatedInSeason?: boolean;
}

type PayrollFilter = "ALL" | PositionCategory;

const SECTOR_BAR_COLORS: Record<PositionCategory, string> = {
  GK: "bg-pos-goalkeeper",
  DEF: "bg-pos-defender",
  MID: "bg-pos-midfielder",
  FWD: "bg-pos-forward",
};

const CONTRACT_ORIGIN_META: Record<
  PayrollContractOrigin,
  { label: string; className: string }
> = {
  draft: {
    label: "Draft",
    className: "border-primary/45 bg-primary/12 text-primary",
  },
  pre_allocated: {
    label: "Pré-Alocado",
    className: "border-border/75 bg-background/70 text-muted-foreground",
  },
  loan: {
    label: "Empréstimo",
    className: "border-secondary/55 bg-secondary/12 text-secondary",
  },
};

export function FinancesPayrollView({
  federationId,
  clubId,
  policy,
  payroll,
  currentRoundNumber,
  isRosterMasked = false,
  participatedInSeason = true,
}: FinancesPayrollViewProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PayrollFilter>("ALL");

  const symbol = policy.currencySymbol;
  const remainingRounds = Math.max(
    0,
    policy.totalSeasonRounds - currentRoundNumber,
  );
  const effectiveSalaryCap = resolvePolicySalaryCapAmount(policy);
  const capScale =
    effectiveSalaryCap !== null
      ? Math.min(1, payroll.salaryCapUsagePercent / 100)
      : 0;

  const resolvedSquadValue =
    payroll.resolvedTotalMarketValue ??
    (payroll.totalMarketValue > 0 ? payroll.totalMarketValue : null);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return payroll.players.filter((row) => {
      if (filter !== "ALL" && row.positionCategory !== filter) {
        return false;
      }
      if (!query) return true;
      return (
        row.name.toLowerCase().includes(query) ||
        row.position.toLowerCase().includes(query) ||
        row.contractTierLabel.toLowerCase().includes(query) ||
        row.projectedTierLabel.toLowerCase().includes(query) ||
        String(row.shirtNumber) === query
      );
    });
  }, [payroll.players, search, filter]);

  const hasActiveFilters = search.trim() !== "" || filter !== "ALL";
  const manageClubSquadHref = `/app/federations/${encodeURIComponent(federationId)}/squad?tab=roster&club=${encodeURIComponent(clubId)}`;

  return (
    <div className="flex flex-col gap-5">
      {isRosterMasked && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-secondary/45 bg-secondary/10 px-4 py-3 text-xs text-foreground"
        >
          <EyeOff
            className="mt-0.5 size-4 shrink-0 text-secondary"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-heading font-black uppercase tracking-wider text-secondary">
              Elenco pré-sorteado mascarado (sigilo de escolha)
            </p>
            <p className="font-sans text-muted-foreground">
              A composição e a folha detalhada deste clube vago permanecem
              ocultas até que um técnico assuma o clube.
            </p>
          </div>
        </div>
      )}

      {!participatedInSeason && !isRosterMasked && (
        <div
          role="status"
          className="rounded-xl border border-border/80 bg-bento-card px-4 py-3 text-xs text-muted-foreground"
        >
          Este clube não participou da temporada selecionada; não há contratos
          ativos vinculados à folha neste período histórico.
        </div>
      )}

      {/* Faixa de KPIs de Folha Salarial */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-4">
        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Folha por Rodada
            </span>
            <Banknote className="size-4 text-quaternary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-heading text-2xl font-black leading-none text-foreground tabular-nums">
            {policy.salariesEnabled
              ? formatFinanceCurrency(payroll.totalRoundSalary, symbol)
              : "Desligada"}
          </p>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground tabular-nums">
            Cobrança por rodada fechada • {payroll.totalPlayersCount} atletas
          </p>
        </div>

        <div
          className={cn(
            "rounded-2xl border bg-bento-card p-4",
            payroll.isOverSalaryCap ? "border-tertiary/55" : "border-border/80",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            {/* Regra: FIN-CAP-01 / A15 Decisão #6 — teto salarial único global da federação */}
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Teto Salarial da Federação
            </span>
            <ShieldAlert
              className={cn(
                "size-4",
                payroll.isOverSalaryCap ? "text-tertiary" : "text-primary",
              )}
              aria-hidden="true"
            />
          </div>
          {effectiveSalaryCap !== null ? (
            <>
              <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
                <span className="font-heading text-2xl font-black leading-none text-foreground">
                  {payroll.salaryCapUsagePercent}%
                </span>
                <span
                  className={cn(
                    "font-mono text-[11px] font-bold",
                    payroll.salaryCapHeadroom >= 0
                      ? "text-primary"
                      : "text-tertiary",
                  )}
                >
                  {payroll.salaryCapHeadroom >= 0 ? "Folga " : "Excesso "}
                  {formatFinanceCompact(
                    Math.abs(payroll.salaryCapHeadroom),
                    symbol,
                  )}
                </span>
              </div>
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
              <p className="mt-1.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                Limite: {formatFinanceCurrency(effectiveSalaryCap, symbol)}/rod.
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 font-heading text-xl font-black text-muted-foreground">
                Sem Teto Ativo
              </p>
              <p className="mt-2 font-sans text-[11px] text-muted-foreground">
                Esta federação não impõe limite salarial fixo por rodada.
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Custo Restante ({remainingRounds} rod.)
            </span>
            <Layers className="size-4 text-secondary" aria-hidden="true" />
          </div>
          <p className="mt-2 font-heading text-2xl font-black leading-none text-secondary tabular-nums">
            {formatFinanceCompact(payroll.remainingSeasonSalary, symbol)}
          </p>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground tabular-nums">
            Total temp.:{" "}
            {formatFinanceCompact(payroll.totalSeasonSalary, symbol)}
          </p>
        </div>

        {/* Regra: FIN-VAL-01 (A15-05, Decisão #5) — KPI híbrido Valor do Elenco */}
        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Valor do Elenco
            </span>
            <TrendingUp className="size-4 text-primary" aria-hidden="true" />
          </div>
          <p
            className={cn(
              "mt-2 font-heading text-2xl font-black leading-none tabular-nums",
              payroll.marketValueBasis === "disabled" ||
                resolvedSquadValue === null
                ? "text-muted-foreground"
                : "text-primary",
            )}
          >
            {payroll.marketValueBasis === "disabled" ||
            resolvedSquadValue === null
              ? "—"
              : formatFinanceCompact(resolvedSquadValue, symbol)}
          </p>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground tabular-nums">
            {payroll.marketValueBasis === "disabled" ||
            resolvedSquadValue === null
              ? "Tabela OVR desativada"
              : payroll.marketValueBasis === "acquisition_cost"
                ? "Base: custo de aquisição"
                : payroll.marketValueBasis === "ovr_reference"
                  ? `${payroll.totalPlayersCount} ${payroll.totalPlayersCount === 1 ? "atleta" : "atletas"} • Tabela OVR ativa`
                  : "—"}
          </p>
        </div>
      </div>

      {/* Alerta se acima do teto salarial */}
      {payroll.isOverSalaryCap && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-tertiary/55 bg-tertiary/12 px-4 py-3 text-xs text-foreground"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-tertiary"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-heading font-black uppercase tracking-wider text-tertiary">
              Folha acima do teto salarial da federação
            </p>
            <p className="font-sans text-muted-foreground">
              Consequência ativa nesta federação:{" "}
              <strong className="text-foreground">
                {SALARY_CAP_ACTION_LABELS[policy.salaryCapExceedAction]}
              </strong>
              . Use o Simulador de Mercado para avaliar vendas ou dispensas que
              enquadrem sua folha.
            </p>
          </div>
        </div>
      )}

      {/* Bloco 3 colunas: Setores + Top 5 Salários + Tabela OVR da Federação */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
        {/* Distribuição por Setor */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card">
          <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-secondary" aria-hidden="true" />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Folha por Setor
              </h2>
            </div>
            <span className="font-mono text-[10px] text-muted-foreground">
              {payroll.totalPlayersCount} atl.
            </span>
          </div>

          <div className="space-y-3.5 p-5">
            {payroll.sectorBreakdown.map((sector) => (
              <div key={sector.category} className="space-y-1.5 tabular-nums">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "size-2 rounded-full",
                        SECTOR_BAR_COLORS[sector.category],
                      )}
                      aria-hidden="true"
                    />
                    <span className="font-heading font-bold uppercase tracking-wider text-foreground">
                      {sector.label}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      ({sector.playersCount} • OVR {sector.averageOverall})
                    </span>
                  </div>
                  <span className="font-mono font-bold text-foreground">
                    {sector.sharePercent}%
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="h-2 w-full overflow-hidden rounded-full bg-card"
                >
                  <div
                    className={cn(
                      "h-full w-full origin-left rounded-full",
                      SECTOR_BAR_COLORS[sector.category],
                    )}
                    style={{
                      transform: `scaleX(${sector.sharePercent / 100})`,
                    }}
                  />
                </div>

                <p className="font-mono text-[10px] text-muted-foreground">
                  {formatFinanceCurrency(sector.roundSalary, symbol)} / rodada
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Top 5 Maiores Salários */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card">
          <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Crown className="size-4 text-quaternary" aria-hidden="true" />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Top 5 Maiores Salários
              </h2>
            </div>
            <span className="font-mono text-[10px] text-muted-foreground">
              % da folha
            </span>
          </div>

          {payroll.topEarners.length === 0 ? (
            <p className="px-5 py-8 text-center font-sans text-xs text-muted-foreground">
              Nenhum atleta vinculado ao elenco nesta temporada.
            </p>
          ) : (
            <ol className="divide-y divide-border/55">
              {payroll.topEarners.map((player, index) => {
                const posStyle = getPlayerPositionStyle(player.position);
                return (
                  <li
                    key={player.playerId}
                    className="flex items-center justify-between gap-3 px-5 py-3 tabular-nums"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-4 font-mono text-xs font-bold text-muted-foreground">
                        {index + 1}.
                      </span>
                      <span
                        className={cn(
                          "rounded-sm border px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase",
                          posStyle.bg,
                          posStyle.border,
                          posStyle.text,
                        )}
                      >
                        {player.position}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-heading text-xs font-black uppercase text-foreground">
                          {player.name}
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          OVR {player.overall} • {player.payrollSharePercent}%
                          {player.isLoanedOut ? " • Cedido" : ""}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold text-quaternary">
                      {formatFinanceCompact(player.roundSalary, symbol)}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Tabela de Faixas OVR → Salário da Federação */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card">
          <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Banknote className="size-4 text-primary" aria-hidden="true" />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Tabela OVR → Salário
              </h2>
            </div>
            <span className="font-mono text-[10px] text-muted-foreground">
              assinatura / virada
            </span>
          </div>

          <div className="space-y-2 p-5">
            {policy.ovrSalaryTiers.map((tier) => {
              const countInTier = payroll.players.filter(
                (p) =>
                  p.overall >= tier.minOverall && p.overall <= tier.maxOverall,
              ).length;
              return (
                <div
                  key={tier.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/65 bg-background/60 px-3 py-2 text-xs tabular-nums"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded-sm border border-primary/35 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                      {tier.minOverall}–{tier.maxOverall}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {countInTier}{" "}
                      {countInTier === 1 ? "atleta" : "atletas"}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-foreground">
                    {formatFinanceCurrency(tier.salaryPerRound, symbol)}
                  </span>
                </div>
              );
            })}
            <p className="pt-1 font-sans text-[11px] leading-relaxed text-muted-foreground">
              Contratos mantêm o salário vigente na temporada e são recalculados
              simetricamente na virada ou em transferências.
            </p>
          </div>
        </section>
      </div>

      {/* Tabela Analítica Completa por Atleta */}
      <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div className="flex flex-col gap-3 border-b border-border/75 bg-card/65 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Detalhamento Salarial do Elenco ({filteredRows.length})
            </h2>
            <p className="mt-0.5 font-sans text-xs text-muted-foreground">
              Contrato vigente por atleta, projeção de renovação na próxima
              temporada e referência de mercado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar atleta ou faixa..."
                aria-label="Filtrar folha salarial por atleta"
                className="h-8 border-border/80 bg-background/85 pl-8 pr-7 text-xs"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Limpar busca da folha"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filtrar folha por setor"
              className="flex flex-wrap items-center gap-1"
            >
              {(
                [
                  { value: "ALL", label: "Todos" },
                  { value: "GK", label: "GK" },
                  { value: "DEF", label: "DEF" },
                  { value: "MID", label: "MID" },
                  { value: "FWD", label: "FWD" },
                ] as const
              ).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={filter === item.value}
                  onClick={() => setFilter(item.value)}
                  className={cn(
                    "cursor-pointer rounded-sm border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    filter === item.value
                      ? "border-quaternary/60 bg-quaternary/15 text-quaternary"
                      : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table
            aria-label="Folha salarial detalhada por atleta"
            className="w-full min-w-[920px] border-collapse text-left"
          >
            <thead>
              <tr className="border-b border-border/75 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  Atleta
                </th>
                <th scope="col" className="px-3 py-3 text-center">
                  OVR / Contrato
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Salário / Rod.
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Restante Temp.
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  % Folha
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Valor Mercado
                </th>
                <th scope="col" className="px-3 py-3">
                  Origem / Vínculo
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Elenco
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/55 text-xs tabular-nums">
              {filteredRows.map((row) => {
                const posStyle = getPlayerPositionStyle(row.position);
                const originMeta =
                  CONTRACT_ORIGIN_META[row.contractOrigin] ??
                  CONTRACT_ORIGIN_META.pre_allocated;
                const renewalDelta =
                  row.projectedNextSeasonSalary - row.roundSalary;
                const isRenewalIncrease = renewalDelta > 0;

                return (
                  <tr
                    key={row.playerId}
                    className="transition-colors hover:bg-card/70"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 font-mono text-[11px] font-bold text-muted-foreground">
                          #{row.shirtNumber}
                        </span>
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {row.position}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-heading text-sm font-black uppercase text-foreground">
                            {row.name}
                          </p>
                          <p className="font-mono text-[10px] text-muted-foreground">
                            {row.age} anos •{" "}
                            {row.isLoanedOut
                              ? "Cedido (folha na origem)"
                              : originMeta.label}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Regra: FIN-SAL-01 / T03-02 — contrato vigente + projeção discreta de renovação */}
                    <td className="px-3 py-3 text-center">
                      <span
                        className={cn(
                          "font-heading text-base font-black",
                          getRatingTextColor(row.overall),
                        )}
                      >
                        {row.overall}
                      </span>
                      <div className="font-mono text-[9px] text-muted-foreground">
                        {row.contractTierLabel}
                      </div>
                      {policy.salariesEnabled && row.hasRenewalSalaryChange && (
                        <div
                          title={`Na virada de temporada o salário será reajustado pela faixa ${row.projectedTierLabel} (${formatFinanceCurrency(row.projectedNextSeasonSalary, symbol)}/rod.)`}
                          className={cn(
                            "mt-1 inline-flex items-center gap-0.5 rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-bold",
                            isRenewalIncrease
                              ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                              : "border-primary/40 bg-primary/12 text-primary",
                          )}
                        >
                          {isRenewalIncrease ? (
                            <ArrowUpRight
                              className="size-2.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowDownRight
                              className="size-2.5"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            Próx. temp.: {row.projectedTierLabel} (
                            {formatFinanceCompact(
                              row.projectedNextSeasonSalary,
                              symbol,
                            )}
                            )
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono font-bold text-quaternary">
                      {formatFinanceCurrency(row.roundSalary, symbol)}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-muted-foreground">
                      {formatFinanceCompact(row.remainingSeasonSalary, symbol)}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-foreground">
                      {row.payrollSharePercent}%
                    </td>

                    {/* Regra: FIN-VAL-01 / A15-05 — "—" ("Livre") quando tabela OVR desligada e acquiredPrice === 0 */}
                    <td className="px-3 py-3 text-right font-mono">
                      {row.resolvedMarketValue === null ? (
                        <div className="inline-flex flex-col items-end">
                          <span className="text-muted-foreground">—</span>
                          <span className="text-[9px] uppercase text-muted-foreground/80">
                            Livre
                          </span>
                        </div>
                      ) : (
                        <span className="text-secondary">
                          {formatFinanceCompact(
                            row.resolvedMarketValue,
                            symbol,
                          )}
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-3">
                      {row.isLoanedOut ? (
                        <span className="inline-block rounded-sm border border-quaternary/50 bg-quaternary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary">
                          Cedido • Salário pago pela origem
                        </span>
                      ) : (
                        <span
                          className={cn(
                            "inline-block rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                            originMeta.className,
                          )}
                        >
                          {originMeta.label}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <Link
                        href={manageClubSquadHref}
                        aria-label={`Gerir ${row.name} no elenco`}
                        className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-card px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground transition-colors hover:border-primary/55 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span>Gerir</span>
                        <ArrowUpRight className="size-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                );
              })}

              {filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-10 text-center font-sans text-xs text-muted-foreground"
                  >
                    <div className="flex flex-col items-center gap-3">
                      <p>Nenhum atleta encontrado com os filtros aplicados.</p>
                      {hasActiveFilters && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSearch("");
                            setFilter("ALL");
                          }}
                          className="h-8 cursor-pointer border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-quaternary/55 hover:text-quaternary"
                        >
                          Limpar Filtros
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
