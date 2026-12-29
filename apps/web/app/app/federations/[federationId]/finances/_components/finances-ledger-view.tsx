"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { FINANCE_MAX_LEDGER_SEARCH_LENGTH } from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import {
  formatFinanceCurrency,
  formatLedgerTimestampBr,
  formatSignedFinanceCurrency,
  getLedgerCategoryMeta,
  LEDGER_CATEGORY_META,
  LEDGER_GROUP_LABELS,
  type FederationFinancePolicy,
  type FinancialLedgerEntry,
  type LedgerBalanceSummary,
} from "./finance-engine";
import type {
  LedgerDirectionFilter,
  LedgerGroupFilter,
} from "./use-federation-finances";

interface FinancesLedgerViewProps {
  policy: FederationFinancePolicy;
  balances: LedgerBalanceSummary;
  entries: FinancialLedgerEntry[];
  federationTimezone: string;
  search: string;
  onSearchChange: (value: string) => void;
  directionFilter: LedgerDirectionFilter;
  onDirectionFilterChange: (value: LedgerDirectionFilter) => void;
  groupFilter: LedgerGroupFilter;
  onGroupFilterChange: (value: LedgerGroupFilter) => void;
  roundFilter: string;
  onRoundFilterChange: (value: string) => void;
  availableRounds: number[];
  totalFilteredCount: number;
  hasActiveFilters: boolean;
  hasMoreEntries: boolean;
  isLoadingEntries?: boolean;
  isLoadingMoreEntries: boolean;
  isExportingCsv?: boolean;
  filterError?: string | null;
  onRetry?: () => void;
  onLoadMoreEntries: () => Promise<void>;
  onResetFilters: () => void;
  onInspectEntry: (entryId: string) => void;
  onExportCsv: () => void | Promise<void>;
}

const GROUP_FILTER_OPTIONS: ReadonlyArray<{
  value: LedgerGroupFilter;
  label: string;
}> = [
  { value: "all", label: "Todas as Categorias" },
  { value: "transfers_auctions", label: LEDGER_GROUP_LABELS.transfers_auctions },
  { value: "salaries", label: LEDGER_GROUP_LABELS.salaries },
  { value: "matches", label: LEDGER_GROUP_LABELS.matches },
  { value: "prizes_revenue", label: LEDGER_GROUP_LABELS.prizes_revenue },
  { value: "taxes_fines", label: LEDGER_GROUP_LABELS.taxes_fines },
  { value: "escrow", label: LEDGER_GROUP_LABELS.escrow },
  {
    value: "adjustments_reversals",
    label: LEDGER_GROUP_LABELS.adjustments_reversals,
  },
  { value: "opening", label: LEDGER_GROUP_LABELS.opening },
];

const CATEGORY_TONE_CLASSES: Record<
  (typeof LEDGER_CATEGORY_META)[keyof typeof LEDGER_CATEGORY_META]["tone"],
  string
> = {
  primary: "border-primary/40 bg-primary/12 text-primary",
  secondary: "border-secondary/40 bg-secondary/12 text-secondary",
  tertiary: "border-tertiary/45 bg-tertiary/12 text-tertiary",
  quaternary: "border-quaternary/45 bg-quaternary/12 text-quaternary",
  muted: "border-border/80 bg-muted/60 text-muted-foreground",
};

export function FinancesLedgerView({
  policy,
  balances,
  entries,
  federationTimezone,
  search,
  onSearchChange,
  directionFilter,
  onDirectionFilterChange,
  groupFilter,
  onGroupFilterChange,
  roundFilter,
  onRoundFilterChange,
  availableRounds,
  totalFilteredCount,
  hasActiveFilters,
  hasMoreEntries,
  isLoadingEntries = false,
  isLoadingMoreEntries,
  isExportingCsv = false,
  filterError = null,
  onRetry,
  onLoadMoreEntries,
  onResetFilters,
  onInspectEntry,
  onExportCsv,
}: FinancesLedgerViewProps) {
  const symbol = policy.currencySymbol;
  const loadedNet = entries.reduce((acc, e) => acc + e.signedAmount, 0);

  return (
    <div className="flex flex-col gap-5">
      {/* Banner de Integridade Append-Only */}
      <section
        className={cn(
          "flex flex-col gap-3 rounded-2xl border bg-bento-card p-4 sm:flex-row sm:items-center sm:justify-between",
          balances.integrityVerified
            ? "border-primary/35"
            : "border-tertiary/55",
        )}
      >
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl border",
              balances.integrityVerified
                ? "border-primary/40 bg-primary/12 text-primary"
                : "border-tertiary/50 bg-tertiary/12 text-tertiary",
            )}
          >
            {balances.integrityVerified ? (
              <ShieldCheck className="size-5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="size-5" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Livro-Razão Imutável (Append-Only)
              </h2>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold",
                  balances.integrityVerified
                    ? "border-primary/40 bg-primary/12 text-primary"
                    : "border-tertiary/55 bg-tertiary/12 text-tertiary",
                )}
              >
                {balances.integrityVerified ? (
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="size-3" aria-hidden="true" />
                )}
                <span>
                  {balances.integrityVerified
                    ? "Saldo == Soma dos Lançamentos"
                    : "Inconsistência Detectada"}
                </span>
              </span>
            </div>
            <p className="font-sans text-xs text-muted-foreground">
              Nenhum lançamento pode ser editado ou apagado. Correções geram um
              novo lançamento de estorno vinculado ao original.
              {balances.carryOverBalance !== 0 && (
                <>
                  {" "}
                  Saldo transportado da temporada anterior:{" "}
                  <strong className="font-mono text-foreground">
                    {formatFinanceCurrency(balances.carryOverBalance, symbol)}
                  </strong>
                  .
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1.5 font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
            <Lock className="size-3 text-primary" aria-hidden="true" />
            <span>{balances.ledgerChecksum}</span>
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void onExportCsv()}
            disabled={isExportingCsv || totalFilteredCount === 0}
            className="h-8 cursor-pointer gap-1.5 border-secondary/45 bg-secondary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
          >
            {isExportingCsv ? (
              <Loader2
                className="size-3.5 motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Download className="size-3.5" aria-hidden="true" />
            )}
            <span>{isExportingCsv ? "Exportando..." : "Exportar CSV"}</span>
          </Button>
        </div>
      </section>

      {/* Tabela do Ledger */}
      <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        {/* Barra de Filtros Server-Side */}
        <div className="flex flex-col gap-3 border-b border-border/75 bg-card/65 px-5 py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={search}
                  maxLength={FINANCE_MAX_LEDGER_SEARCH_LENGTH}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Buscar descrição, atleta, #seq..."
                  aria-label="Filtrar lançamentos do ledger"
                  className="h-8 border-border/80 bg-background/85 pl-8 pr-7 text-xs"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Limpar busca do extrato"
                    onClick={() => onSearchChange("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div
                role="group"
                aria-label="Filtrar por direção do lançamento"
                className="flex items-center gap-1"
              >
                {(
                  [
                    { value: "all", label: "Todos" },
                    { value: "credit", label: "Entradas (+)" },
                    { value: "debit", label: "Saídas (-)" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={directionFilter === opt.value}
                    onClick={() => onDirectionFilterChange(opt.value)}
                    className={cn(
                      "cursor-pointer rounded-sm border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      directionFilter === opt.value
                        ? opt.value === "credit"
                          ? "border-primary/60 bg-primary/15 text-primary"
                          : opt.value === "debit"
                            ? "border-tertiary/60 bg-tertiary/15 text-tertiary"
                            : "border-secondary/60 bg-secondary/15 text-secondary"
                        : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={groupFilter}
                onValueChange={(val) =>
                  onGroupFilterChange(val as LedgerGroupFilter)
                }
              >
                <SelectTrigger
                  aria-label="Filtrar por categoria"
                  className="h-8 w-48 border-border/80 bg-background/85 text-xs"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                  {GROUP_FILTER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={roundFilter} onValueChange={onRoundFilterChange}>
                <SelectTrigger
                  aria-label="Filtrar por rodada"
                  className="h-8 w-36 border-border/80 bg-background/85 text-xs"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                  <SelectItem value="all">Todas rodadas</SelectItem>
                  {availableRounds.map((round) => (
                    <SelectItem key={round} value={String(round)}>
                      {round === 0
                        ? "Pré-Temporada"
                        : `Rodada ${String(round).padStart(2, "0")}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetFilters}
                  className="h-8 cursor-pointer border-border/80 bg-background/80 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                >
                  Limpar
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-2">
              <span>
                Exibindo{" "}
                <strong className="text-foreground">{entries.length}</strong> de{" "}
                <strong className="text-foreground">
                  {totalFilteredCount}
                </strong>{" "}
                lançamento(s) • {balances.reversalsCount} estorno(s) no período
              </span>
              {isLoadingEntries && (
                <Loader2
                  aria-label="Atualizando extrato"
                  className="size-3.5 text-secondary motion-safe:animate-spin"
                />
              )}
            </span>
            <span>
              Resultado carregado:{" "}
              <strong
                className={loadedNet >= 0 ? "text-primary" : "text-tertiary"}
              >
                {formatSignedFinanceCurrency(loadedNet, symbol)}
              </strong>
            </span>
          </div>

          {filterError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-tertiary/55 bg-tertiary/12 px-3.5 py-2.5 text-xs text-foreground"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className="size-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <span>{filterError}</span>
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onResetFilters}
                    className="h-7 cursor-pointer border-border/80 bg-card px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground"
                  >
                    Limpar Filtros
                  </Button>
                )}
                {onRetry && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onRetry}
                    className="h-7 cursor-pointer gap-1 border-tertiary/55 bg-card px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-tertiary"
                  >
                    <RefreshCw className="size-3" aria-hidden="true" />
                    <span>Tentar Novamente</span>
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tabela Responsiva */}
        <div className="overflow-x-auto scrollbar-thin">
          <table
            aria-label="Extrato completo do livro-razão financeiro do clube"
            className="w-full min-w-[860px] border-collapse text-left"
          >
            <thead>
              <tr className="border-b border-border/75 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  Seq
                </th>
                <th scope="col" className="px-3 py-3">
                  Data / Rod.
                </th>
                <th scope="col" className="px-3 py-3">
                  Categoria
                </th>
                <th scope="col" className="px-3 py-3">
                  Descrição &amp; Contrapartida
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Valor
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Saldo Após
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Recibo
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/55 text-xs">
              {entries.map((entry) => {
                const meta = getLedgerCategoryMeta(entry.category);
                const isReversed =
                  Boolean(entry.isReversed) ||
                  balances.reversedEntryIds.has(entry.id);
                const isReversal = entry.category === "reversal";
                const runningBalance =
                  entry.runningBalance ??
                  balances.runningBalanceById.get(entry.id) ??
                  0;

                return (
                  <tr
                    key={entry.id}
                    className={cn(
                      "transition-colors hover:bg-card/70",
                      isReversed && "bg-muted/15",
                    )}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-bold text-muted-foreground tabular-nums">
                      #{String(entry.sequence).padStart(3, "0")}
                    </td>

                    <td className="px-3 py-3 font-mono text-[11px] text-muted-foreground tabular-nums">
                      <div>
                        {formatLedgerTimestampBr(
                          entry.createdAtIso,
                          federationTimezone,
                        )}
                      </div>
                      <div className="text-[10px] text-foreground/75">
                        {entry.roundNumber === null
                          ? "Avulso"
                          : entry.roundNumber === 0
                            ? "Abertura"
                            : `Rodada ${String(entry.roundNumber).padStart(2, "0")}`}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                            CATEGORY_TONE_CLASSES[meta.tone],
                          )}
                        >
                          {isReversal && (
                            <RotateCcw
                              className="size-2.5"
                              aria-hidden="true"
                            />
                          )}
                          <span>{meta.shortLabel}</span>
                        </span>
                        {isReversed && (
                          <span className="rounded-sm border border-quaternary/45 bg-quaternary/12 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-quaternary">
                            Estornado
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <p
                        className={cn(
                          "font-sans text-xs font-medium",
                          isReversed
                            ? "line-through text-muted-foreground"
                            : "text-foreground",
                        )}
                      >
                        {entry.description}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                        {entry.counterpartyLabel} • {entry.causeRef}
                      </p>
                    </td>

                    <td
                      className={cn(
                        "px-3 py-3 text-right font-mono text-xs font-bold tabular-nums",
                        isReversed
                          ? "line-through text-muted-foreground"
                          : entry.signedAmount >= 0
                            ? "text-primary"
                            : "text-tertiary",
                      )}
                    >
                      {formatSignedFinanceCurrency(entry.signedAmount, symbol)}
                    </td>

                    <td
                      className={cn(
                        "px-3 py-3 text-right font-mono text-xs font-semibold tabular-nums",
                        runningBalance >= 0
                          ? "text-foreground"
                          : "text-tertiary",
                      )}
                    >
                      {formatFinanceCurrency(runningBalance, symbol)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectEntry(entry.id)}
                        aria-label={`Abrir recibo auditável do lançamento #${entry.sequence}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border/80 bg-card px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground transition-colors hover:border-secondary/55 hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Eye className="size-3" aria-hidden="true" />
                        <span>Recibo</span>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {entries.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-10 text-center font-sans text-xs text-muted-foreground"
                  >
                    <div className="flex flex-col items-center gap-3">
                      <p>
                        Nenhum lançamento encontrado com os filtros aplicados.
                      </p>
                      {hasActiveFilters && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={onResetFilters}
                          className="h-8 cursor-pointer border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/55 hover:text-secondary"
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

        {hasMoreEntries && (
          <div className="flex items-center justify-center border-t border-border/75 bg-card/50 px-5 py-3.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoadingMoreEntries}
              onClick={() => void onLoadMoreEntries()}
              className="h-8 cursor-pointer gap-2 border-secondary/50 bg-secondary/10 px-4 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
            >
              {isLoadingMoreEntries && (
                <Loader2
                  className="size-3.5 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>
                {isLoadingMoreEntries
                  ? "Carregando lançamentos..."
                  : "Carregar mais lançamentos"}
              </span>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
