"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  EyeOff,
  FastForward,
  History,
  Lock,
  Plus,
  ScrollText,
  ShieldCheck,
  Snowflake,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import type { OnboardingDivision } from "../../../_shared/club-assignment";
import {
  formatFinanceCompact,
  formatFinanceCurrency,
  formatLedgerTimestampBr,
  SALARY_CAP_ACTION_LABELS,
  type ClubFinanceState,
  type FederationFinancePolicy,
  type LeagueClubFinanceRow,
} from "./finance-engine";

interface FinancesLeagueViewProps {
  divisions: OnboardingDivision[];
  leagueRows: LeagueClubFinanceRow[];
  policy: FederationFinancePolicy;
  financeState: ClubFinanceState | null;
  isStaffOrAdmin: boolean;
  isEconomyFrozen: boolean;
  onOpenAdjustmentDialog: () => void;
  onOpenSettlementDialog: () => void;
}

export function FinancesLeagueView({
  divisions,
  leagueRows,
  policy,
  financeState,
  isStaffOrAdmin,
  isEconomyFrozen,
  onOpenAdjustmentDialog,
  onOpenSettlementDialog,
}: FinancesLeagueViewProps) {
  const [selectedDivisionId, setSelectedDivisionId] = useState<string>("all");
  const symbol = policy.currencySymbol;

  const filteredRows = useMemo(() => {
    if (selectedDivisionId === "all") return leagueRows;
    return leagueRows.filter((row) => row.divisionId === selectedDivisionId);
  }, [leagueRows, selectedDivisionId]);

  const canOperateTreasury =
    isStaffOrAdmin &&
    policy.economyEnabled &&
    !isEconomyFrozen &&
    Boolean(financeState);

  return (
    <div className="flex flex-col gap-5">
      {/* Ranking Financeiro da Federação */}
      <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div className="flex flex-col gap-3 border-b border-border/75 bg-card/65 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Building2
              className="mt-0.5 size-4 shrink-0 text-secondary"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Panorama Financeiro dos Clubes ({filteredRows.length})
              </h2>
              <p className="mt-0.5 font-sans text-xs text-muted-foreground">
                {policy.balanceVisibility === "public"
                  ? "Transparência pública ativa: saldos e margens visíveis para toda a federação."
                  : "Privacidade restrita: apenas a comissão organizadora visualiza o caixa dos clubes rivais."}
              </p>
            </div>
          </div>

          {divisions.length > 1 && (
            <div
              role="group"
              aria-label="Filtrar clubes por divisão"
              className="flex flex-wrap items-center gap-1"
            >
              <button
                type="button"
                aria-pressed={selectedDivisionId === "all"}
                onClick={() => setSelectedDivisionId("all")}
                className={cn(
                  "cursor-pointer rounded-sm border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectedDivisionId === "all"
                    ? "border-secondary/60 bg-secondary/15 text-secondary"
                    : "border-border/75 bg-background/60 text-muted-foreground hover:text-foreground",
                )}
              >
                Todas
              </button>
              {divisions.map((div) => (
                <button
                  key={div.id}
                  type="button"
                  aria-pressed={selectedDivisionId === div.id}
                  onClick={() => setSelectedDivisionId(div.id)}
                  className={cn(
                    "cursor-pointer rounded-sm border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selectedDivisionId === div.id
                      ? "border-secondary/60 bg-secondary/15 text-secondary"
                      : "border-border/75 bg-background/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {div.acronym}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table
            aria-label="Comparativo financeiro dos clubes da federação"
            className="w-full min-w-[760px] border-collapse text-left"
          >
            <thead>
              <tr className="border-b border-border/75 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  #
                </th>
                <th scope="col" className="px-3 py-3">
                  Clube
                </th>
                <th scope="col" className="px-3 py-3">
                  Divisão
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Saldo Contábil
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Folha Est. / Rod.
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Margem Lances
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/55 text-xs tabular-nums">
              {filteredRows.map((row, idx) => {
                const safeLogo = getSafeImageUrl(row.logoUrl);
                return (
                  <tr
                    key={row.clubId}
                    className={cn(
                      "transition-colors hover:bg-card/70",
                      row.isCurrentUserClub && "bg-primary/6",
                    )}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-bold text-muted-foreground">
                      {idx + 1}
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-7 shrink-0 rounded-md border border-border/80 bg-card">
                          {safeLogo && (
                            <AvatarImage
                              src={safeLogo}
                              alt={`Escudo de ${row.clubName}`}
                              className="object-contain p-0.5"
                            />
                          )}
                          <AvatarFallback className="rounded-md bg-background font-heading text-[9px] font-black text-foreground">
                            {row.abbreviation}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-heading text-sm font-black uppercase text-foreground">
                              {row.clubName}
                            </span>
                            {row.isCurrentUserClub && (
                              <span className="rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-primary">
                                Você
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-[10px] text-muted-foreground">
                            {row.managerName ?? "Clube Vago"}
                            {row.standingPosition
                              ? ` • ${row.standingPosition}º na tabela`
                              : ""}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3 font-heading text-[11px] font-bold uppercase text-muted-foreground">
                      {row.divisionName}
                    </td>

                    <td className="px-3 py-3 text-right font-mono font-bold">
                      {row.isMasked ? (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <EyeOff className="size-3" aria-hidden="true" />
                          <span>Privado</span>
                        </span>
                      ) : (
                        <span
                          className={
                            (row.accountingBalance ?? 0) >= 0
                              ? "text-primary"
                              : "text-tertiary"
                          }
                        >
                          {formatFinanceCompact(row.accountingBalance ?? 0, symbol)}
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-foreground">
                      {row.isMasked
                        ? "—"
                        : formatFinanceCompact(
                            row.estimatedRoundPayroll ?? 0,
                            symbol,
                          )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-secondary">
                      {row.isMasked
                        ? "—"
                        : formatFinanceCompact(row.transferMargin ?? 0, symbol)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {row.isEconomyFrozen ? (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/45 bg-secondary/12 px-2 py-0.5 font-heading text-[9px] font-bold uppercase text-secondary">
                          <Snowflake className="size-3" aria-hidden="true" />
                          <span>Congelada</span>
                        </span>
                      ) : row.salaryCapUsagePercent !== null &&
                        row.salaryCapUsagePercent > 100 ? (
                        <span className="inline-flex items-center rounded-sm border border-tertiary/50 bg-tertiary/12 px-2 py-0.5 font-heading text-[9px] font-bold uppercase text-tertiary">
                          Acima do Teto
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-sm border border-primary/40 bg-primary/10 px-2 py-0.5 font-heading text-[9px] font-bold uppercase text-primary">
                          Regular
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Grid Inferior: Regras Econômicas Ativas + Painel da Comissão / Auditoria */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
        {/* Cartilha de Regras Econômicas */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex items-center gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
            <ScrollText className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Regulamento Econômico Ativo
            </h2>
          </div>

          <dl className="divide-y divide-border/55 px-5 py-2 text-xs tabular-nums">
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-muted-foreground">Moeda Oficial</dt>
              <dd className="font-heading font-bold uppercase text-foreground">
                {policy.currencySymbol} (valores inteiros)
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-muted-foreground">Escrow em Leilões</dt>
              <dd className="font-heading font-bold uppercase text-primary">
                {policy.reserveBalanceOnBid
                  ? "Ativo (reserva saldo no lance)"
                  : "Desligado"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-muted-foreground">Saldo Negativo</dt>
              <dd className="font-heading font-bold uppercase text-foreground">
                {policy.negativeBalanceMode === "block"
                  ? "Bloqueado"
                  : `Tolerância até -${formatFinanceCompact(policy.negativeBalanceLimit, symbol)}`}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-muted-foreground">Teto Salarial</dt>
              <dd className="text-right font-heading font-bold uppercase text-foreground">
                {policy.salaryCapEnabled
                  ? `${formatFinanceCurrency(policy.salaryCapAmount, symbol)}/rod.`
                  : "Sem teto fixo"}
              </dd>
            </div>
            {policy.salaryCapEnabled && (
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted-foreground">
                  Penalidade de Teto
                </dt>
                <dd className="text-right font-sans text-muted-foreground">
                  {SALARY_CAP_ACTION_LABELS[policy.salaryCapExceedAction]}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-muted-foreground">Taxa de Mercado</dt>
              <dd className="font-mono font-bold text-foreground">
                {policy.marketPurchaseTaxEnabled
                  ? `${policy.marketPurchaseTaxPct}% por compra`
                  : "Isento"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-muted-foreground">Reembolso de Dispensa</dt>
              <dd className="font-mono font-bold text-foreground">
                {policy.playerReleaseRefundMode === "percentage"
                  ? `${policy.playerReleaseRefundPct}% do valor`
                  : "Sem reembolso"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-muted-foreground">Virada de Temporada</dt>
              <dd className="font-heading font-bold uppercase text-foreground">
                {policy.seasonRolloverMode === "accumulate"
                  ? "Acumula saldo"
                  : "Reseta orçamento"}
              </dd>
            </div>
          </dl>
        </section>

        {/* Tesouraria da Comissão + Log de Auditoria */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="size-4 text-quaternary"
                aria-hidden="true"
              />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Tesouraria &amp; Auditoria
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
              <Lock className="size-3 text-primary" aria-hidden="true" />
              <span>{isStaffOrAdmin ? "Acesso Staff" : "Somente Leitura"}</span>
            </span>
          </div>

          <div className="space-y-4 p-5">
            {canOperateTreasury ? (
              <div className="space-y-3 rounded-xl border border-quaternary/45 bg-quaternary/8 p-4">
                <p className="font-heading text-xs font-black uppercase tracking-wider text-quaternary">
                  Controles da Comissão Organizadora
                </p>
                <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                  Toda ação administrativa grava lançamentos imutáveis com chave
                  de idempotência única e trilha de auditoria permanente.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {policy.manualAdminAdjustmentEnabled && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onOpenAdjustmentDialog}
                      className="h-9 cursor-pointer gap-1.5 border-quaternary/55 bg-quaternary/15 px-3 font-heading text-[10px] font-black uppercase tracking-widest text-quaternary hover:bg-quaternary/25 hover:text-quaternary"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      <span>Ajuste / Multa / Bônus</span>
                    </Button>
                  )}

                  {financeState &&
                    financeState.currentRoundNumber <
                      policy.totalSeasonRounds && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={onOpenSettlementDialog}
                        className="h-9 cursor-pointer gap-1.5 bg-primary px-3 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                      >
                        <FastForward className="size-3.5" aria-hidden="true" />
                        <span>
                          Liquidar Rodada{" "}
                          {String(financeState.currentRoundNumber + 1).padStart(
                            2,
                            "0",
                          )}
                        </span>
                      </Button>
                    )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-border/75 bg-background/60 p-4 text-xs text-muted-foreground">
                Apenas organizadores, administradores ou comissários podem
                lançar ajustes manuais, emitir estornos ou liquidar rodadas
                financeiras.
              </div>
            )}

            {/* Trilha de Auditoria */}
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <History className="size-3.5 text-secondary" aria-hidden="true" />
                <span>Auditoria Financeira Recente</span>
              </h3>

              {financeState && financeState.auditLog.length > 0 ? (
                <ol className="space-y-2">
                  {financeState.auditLog.slice(0, 6).map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-border/65 bg-background/60 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="font-heading font-bold uppercase tracking-wider text-primary">
                          {item.actorName}
                        </span>
                        <span className="font-mono text-muted-foreground tabular-nums">
                          {formatLedgerTimestampBr(item.timestampIso)}
                        </span>
                      </div>
                      <p className="mt-1 font-sans text-[11px] leading-relaxed text-muted-foreground">
                        {item.summary}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="font-sans text-xs text-muted-foreground">
                  Nenhum evento de auditoria registrado nesta sessão.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
