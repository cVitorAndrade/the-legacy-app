"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Coins,
  Dices,
  Gavel,
  History,
  Landmark,
  Layers,
  Server,
  ShieldCheck,
  Swords,
  Wallet,
} from "lucide-react";
import { formatCompactCurrency } from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type {
  DashboardClubFinanceState,
  DashboardCupSummary,
  DashboardDivisionSummary,
  FederationCatalogMetadata,
} from "../../../types/federation-dashboard";
import type { ClubBindingAuditEntry } from "../federations/_shared/club-assignment";
import {
  MARKET_STATUS_SHORT_LABELS,
  type UserFederationClubSummary,
  type UserFederationMembership,
} from "../federations/_shared/user-memberships";
import type { FederationOnboardingScenario } from "../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import {
  computeDivisionOccupancy,
  formatAuditTimestamp,
} from "./active-federation-dashboard-utils";

interface FederationSidebarPanelsProps {
  membership: UserFederationMembership;
  club: UserFederationClubSummary | null;
  scenario: FederationOnboardingScenario;
  divisions: readonly DashboardDivisionSummary[];
  cups: readonly DashboardCupSummary[];
  liveClubs: readonly UserFederationClubSummary[];
  auditLog: readonly ClubBindingAuditEntry[];
  metadata: FederationCatalogMetadata;
  finance: DashboardClubFinanceState | null;
  federationTimezone?: string;
}

const DEFAULT_VISIBLE_AUDIT_LOGS = 5;

const CUP_FORMAT_LABELS: Record<string, string> = {
  knockout: "Mata-Mata",
  groups_knockout: "Grupos + Mata-Mata",
  league_knockout: "Liga + Mata-Mata",
};

export function FederationSidebarPanels({
  membership,
  club,
  scenario,
  divisions,
  cups,
  liveClubs,
  auditLog,
  metadata,
  finance,
  federationTimezone,
}: FederationSidebarPanelsProps) {
  const [showAllAuditLogs, setShowAllAuditLogs] = useState(false);

  const fedId = scenario.federationId;
  const draftHref = `/app/federations/${fedId}/draft`;
  const marketHref = `/app/federations/${fedId}/market`;
  const financesHref = `/app/federations/${fedId}/finances`;

  const marketDotClass =
    membership.marketStatus === "open"
      ? "bg-primary motion-safe:animate-pulse"
      : membership.marketStatus === "closing_soon"
        ? "bg-quaternary motion-safe:animate-pulse"
        : "bg-tertiary";

  const marketTextClass =
    membership.marketStatus === "open"
      ? "text-primary"
      : membership.marketStatus === "closing_soon"
        ? "text-quaternary"
        : "text-tertiary";

  const isNegativeAccounting = (finance?.accountingBalance ?? 0) < 0;
  const isNegativeAvailable = (finance?.availableBalance ?? 0) < 0;
  const displayedAuditLogs = showAllAuditLogs
    ? auditLog
    : auditLog.slice(0, DEFAULT_VISIBLE_AUDIT_LOGS);
  const canExpandAuditLogs = auditLog.length > DEFAULT_VISIBLE_AUDIT_LOGS;

  const structureCountLabel = [
    divisions.length > 0 ? `${divisions.length} div.` : null,
    cups.length > 0
      ? `${cups.length} ${cups.length === 1 ? "copa" : "copas"}`
      : null,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <aside
      aria-label="Economia, estrutura e atividades da federação"
      className="flex min-w-0 flex-col gap-5"
    >
      {/* Módulo 1: Pulso Financeiro & Janela de Mercado (A02-01: dados reais do ledger + folha real) */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
          <div className="flex items-center gap-2">
            <Wallet className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Economia &amp; Mercado
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest">
            <span
              aria-hidden="true"
              className={cn("size-2 rounded-full", marketDotClass)}
            />
            <span className={marketTextClass}>
              {MARKET_STATUS_SHORT_LABELS[membership.marketStatus]}
            </span>
          </span>
        </div>

        <div className="space-y-4 p-5">
          {club && finance ? (
            <>
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <div>
                  <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Saldo Contábil ({club.abbreviation})
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 font-heading text-3xl font-black",
                      isNegativeAccounting ? "text-tertiary" : "text-primary",
                    )}
                  >
                    {formatCompactCurrency(
                      finance.accountingBalance,
                      finance.currencySymbol,
                    )}
                  </p>
                </div>
                {metadata.economyModel && (
                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {metadata.economyModel}
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                <div className="rounded-lg border border-border/65 bg-background/60 p-2.5">
                  <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-2 rounded-full",
                        isNegativeAvailable ? "bg-tertiary" : "bg-primary",
                      )}
                    />
                    <span>Saldo Disponível</span>
                  </dt>
                  <dd
                    className={cn(
                      "mt-1 font-heading text-sm font-black",
                      isNegativeAvailable ? "text-tertiary" : "text-foreground",
                    )}
                  >
                    {formatCompactCurrency(
                      finance.availableBalance,
                      finance.currencySymbol,
                    )}
                  </dd>
                </div>

                <div className="rounded-lg border border-border/65 bg-background/60 p-2.5">
                  <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full bg-quaternary"
                    />
                    <span>Em Escrow</span>
                  </dt>
                  <dd className="mt-1 font-heading text-sm font-black text-foreground">
                    {formatCompactCurrency(
                      finance.escrowReserved,
                      finance.currencySymbol,
                    )}
                  </dd>
                </div>

                <div className="col-span-2 flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                  <dt className="font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Folha Salarial / Rodada
                  </dt>
                  <dd className="font-heading text-xs font-black text-foreground">
                    {!finance.salariesEnabled
                      ? "Desativada"
                      : scenario.isLiveDraftPending
                        ? "Após o Draft"
                        : formatCompactCurrency(
                            finance.estimatedRoundPayroll,
                            finance.currencySymbol,
                          )}
                  </dd>
                </div>
              </dl>

              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                {scenario.isLiveDraftPending ? (
                  <Button
                    asChild
                    variant="default"
                    size="sm"
                    className="h-9 w-full gap-1.5 bg-primary font-heading text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  >
                    <Link href={draftHref}>
                      <Dices className="size-3.5" aria-hidden="true" />
                      <span>Sala de Draft</span>
                    </Link>
                  </Button>
                ) : (
                  <Button
                    asChild
                    variant="default"
                    size="sm"
                    className="h-9 w-full gap-1.5 bg-primary font-heading text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  >
                    <Link href={marketHref}>
                      <Gavel className="size-3.5" aria-hidden="true" />
                      <span>Mercado</span>
                    </Link>
                  </Button>
                )}
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 w-full gap-1.5 border-border/80 bg-background/75 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
                >
                  <Link href={financesHref}>
                    <Landmark
                      className="size-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>Financeiro</span>
                  </Link>
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                A tesouraria e o limite de lances são ativados assim que você
                vincular um clube nesta federação.
              </p>
              <div className="flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2.5 text-xs">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Modelo Econômico
                </span>
                <span className="font-heading font-bold uppercase text-foreground">
                  {metadata.economyModel ?? "Ledger Isolado"}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Módulo 2: Estrutura da Federação (Divisões + Copas + Ficha Técnica sem fallbacks falsos — A02-12) */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Estrutura da Federação
            </h2>
          </div>

          <span className="font-mono text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">
            {structureCountLabel || "0 comp."}
          </span>
        </div>

        <div className="space-y-4 p-5">
          {/* Ocupação por Divisão */}
          {divisions.length > 0 && (
            <div className="space-y-2.5">
              {divisions.map((division) => {
                const divOccupancy = computeDivisionOccupancy(
                  division,
                  liveClubs,
                );
                return (
                  <div
                    key={division.id}
                    className="rounded-lg border border-border/65 bg-background/60 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                        {division.name}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-primary">
                        {divOccupancy.occupiedClubs}/{divOccupancy.totalClubs}
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-card"
                    >
                      <div
                        className="h-full w-full origin-left rounded-full bg-primary transition-transform motion-reduce:transition-none"
                        style={{
                          transform: `scaleX(${divOccupancy.occupancyPercent / 100})`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Copas da Temporada (A02-12) */}
          {cups.length > 0 && (
            <div className="space-y-2 border-t border-border/60 pt-3.5">
              <p className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Swords className="size-3 text-secondary" aria-hidden="true" />
                <span>Copas da Temporada</span>
              </p>
              <ul className="space-y-1.5">
                {cups.map((cup) => (
                  <li
                    key={cup.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/55 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-xs font-bold uppercase tracking-wide text-foreground">
                        {cup.name}
                      </p>
                      <p className="font-sans text-[10px] text-muted-foreground">
                        {CUP_FORMAT_LABELS[cup.format] ?? cup.format}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-secondary">
                      {cup.clubsCount} clubes
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Ficha Técnica Rápida */}
          <dl className="grid grid-cols-2 gap-2.5 border-t border-border/60 pt-4 text-xs">
            <div className="rounded-lg border border-border/60 bg-card/50 p-2.5">
              <dt className="flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                <Server
                  className="size-3 text-secondary"
                  aria-hidden="true"
                />
                <span>Conexão</span>
              </dt>
              <dd className="mt-1 truncate font-heading text-xs font-bold text-foreground">
                {metadata.connectionType?.trim() || "Não informado"}
              </dd>
            </div>

            <div className="rounded-lg border border-border/60 bg-card/50 p-2.5">
              <dt className="flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                <CalendarClock
                  className="size-3 text-primary"
                  aria-hidden="true"
                />
                <span>Cadência</span>
              </dt>
              <dd className="mt-1 truncate font-heading text-xs font-bold text-foreground">
                {metadata.scheduleCadence?.trim() || "Não informado"}
              </dd>
            </div>

            <div className="rounded-lg border border-border/60 bg-card/50 p-2.5">
              <dt className="flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                <ShieldCheck
                  className="size-3 text-quaternary"
                  aria-hidden="true"
                />
                <span>Organização</span>
              </dt>
              <dd className="mt-1 truncate font-heading text-xs font-bold text-foreground">
                {scenario.organizerName}
              </dd>
            </div>

            <div className="rounded-lg border border-border/60 bg-card/50 p-2.5">
              <dt className="flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                <Coins className="size-3 text-primary" aria-hidden="true" />
                <span>Formato</span>
              </dt>
              <dd className="mt-1 truncate font-heading text-xs font-bold text-foreground">
                {membership.formatLabel}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Módulo 3: Atividade Recente da Federação (A02-14, A02-19) */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Atividade Recente
            </h2>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {displayedAuditLogs.length === auditLog.length
              ? auditLog.length
              : `${displayedAuditLogs.length}/${auditLog.length}`}
          </span>
        </div>

        <div className="p-5">
          {auditLog.length === 0 ? (
            <p className="font-sans text-xs text-muted-foreground">
              Nenhum evento recente registrado nesta federação.
            </p>
          ) : (
            <div className="space-y-3">
              <ol className="space-y-2.5">
                {displayedAuditLogs.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-lg border border-border/60 bg-background/60 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="truncate font-heading font-bold uppercase tracking-wider text-primary">
                        {entry.actorName}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                        {formatAuditTimestamp(
                          entry.timestampIso,
                          federationTimezone,
                        )}
                      </span>
                    </div>
                    <p className="mt-1 font-sans text-[11px] leading-relaxed text-muted-foreground">
                      {entry.summary}
                    </p>
                  </li>
                ))}
              </ol>

              {canExpandAuditLogs && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAllAuditLogs((prev) => !prev)}
                  className="h-8 w-full cursor-pointer gap-1.5 border border-border/70 bg-background/50 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:border-primary/40 hover:text-primary"
                >
                  {showAllAuditLogs ? (
                    <>
                      <ChevronUp className="size-3.5" aria-hidden="true" />
                      <span>Mostrar menos</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="size-3.5" aria-hidden="true" />
                      <span>Ver todos ({auditLog.length})</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </div>
      </section>
    </aside>
  );
}
