"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Coins,
  Gavel,
  History,
  Landmark,
  Layers,
  Server,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type {
  ClubBindingAuditEntry,
  OnboardingClub,
} from "../federations/_shared/club-assignment";
import {
  MARKET_STATUS_LABELS,
  type UserFederationMembership,
} from "../federations/_shared/user-memberships";
import type { FederationOnboardingScenario } from "../federations/[federationId]/onboarding/_components/onboarding-mock-data";
import { formatCompactCurrencyAmount } from "../federations/new/finances/_components/finances-types";
import {
  computeDivisionOccupancy,
  formatAuditTimestampBr,
  type ClubFinanceBreakdown,
  type FederationCatalogMetadata,
} from "./active-federation-dashboard-utils";

interface FederationSidebarPanelsProps {
  membership: UserFederationMembership;
  scenario: FederationOnboardingScenario;
  liveClubs: readonly OnboardingClub[];
  auditLog: readonly ClubBindingAuditEntry[];
  metadata: FederationCatalogMetadata;
  finance: ClubFinanceBreakdown | null;
}

export function FederationSidebarPanels({
  membership,
  scenario,
  liveClubs,
  auditLog,
  metadata,
  finance,
}: FederationSidebarPanelsProps) {
  const club = membership.club;
  const fedId = scenario.federationId;
  const hubHref = `/app/federations/${fedId}`;
  const marketHref = `/app/league/${fedId}/market`;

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

  return (
    <aside
      aria-label="Economia, estrutura e atividades da federação"
      className="flex min-w-0 flex-col gap-5"
    >
      {/* Módulo 1: Pulso Financeiro & Janela de Mercado */}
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
              {MARKET_STATUS_LABELS[membership.marketStatus].replace(
                "Mercado: ",
                "",
              )}
            </span>
          </span>
        </div>

        <div className="space-y-4 p-5">
          {club && finance ? (
            <>
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <div>
                  <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Saldo Disponível ({club.abbreviation})
                  </p>
                  <p className="mt-0.5 font-heading text-3xl font-black text-primary">
                    {formatCompactCurrencyAmount(
                      finance.totalBudget,
                      club.currencySymbol,
                    )}
                  </p>
                </div>
                {metadata.economyModel && (
                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {metadata.economyModel}
                  </span>
                )}
              </div>

              {/* Barra de alocação Margem Livre vs Reserva Salarial */}
              <div className="space-y-2">
                <div
                  role="img"
                  aria-label={`Margem livre para lances: ${finance.marginPercent}%. Reserva salarial estimada: ${finance.payrollPercent}%.`}
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-background/90"
                >
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${finance.marginPercent}%` }}
                  />
                  <div
                    className="h-full bg-secondary/75 transition-all"
                    style={{ width: `${finance.payrollPercent}%` }}
                  />
                </div>

                <dl className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                  <div className="rounded-lg border border-border/65 bg-background/60 p-2.5">
                    <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-primary"
                      />
                      <span>Margem Lances</span>
                    </dt>
                    <dd className="mt-1 font-heading text-sm font-black text-foreground">
                      {formatCompactCurrencyAmount(
                        finance.transferMargin,
                        club.currencySymbol,
                      )}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-border/65 bg-background/60 p-2.5">
                    <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-secondary"
                      />
                      <span>Reserva Salarial</span>
                    </dt>
                    <dd className="mt-1 font-heading text-sm font-black text-foreground">
                      {formatCompactCurrencyAmount(
                        finance.estimatedPayroll,
                        club.currencySymbol,
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button
                  asChild
                  variant="default"
                  size="sm"
                  className="h-9 gap-1.5 bg-primary font-heading text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                >
                  <Link href={marketHref}>
                    <Gavel className="size-3.5" aria-hidden="true" />
                    <span>Ir p/ Mercado</span>
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 border-border/80 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
                >
                  <Link href={`${hubHref}?tab=finances`}>
                    <Landmark className="size-3.5" aria-hidden="true" />
                    <span>Ver Ledger</span>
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

      {/* Módulo 2: Estrutura da Federação (Divisões + Ficha Técnica) */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Estrutura da Federação
            </h2>
          </div>

          <Link
            href={`${hubHref}?tab=competitions`}
            className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>Detalhes</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>

        <div className="space-y-4 p-5">
          {/* Ocupação por Divisão */}
          <div className="space-y-2.5">
            {scenario.divisions.map((division) => {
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
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-card">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${divOccupancy.occupancyPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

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
                {metadata.connectionType ?? "PES6J Server"}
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
                {metadata.scheduleCadence ?? "Semanal"}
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

      {/* Módulo 3: Atividade Recente da Federação */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Atividade Recente
            </h2>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {auditLog.length}
          </span>
        </div>

        <div className="p-5">
          {auditLog.length === 0 ? (
            <p className="font-sans text-xs text-muted-foreground">
              Nenhum evento registrado nesta federação durante esta sessão.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {auditLog.slice(0, 5).map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-lg border border-border/60 bg-background/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="truncate font-heading font-bold uppercase tracking-wider text-primary">
                      {entry.actorName}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                      {formatAuditTimestampBr(entry.timestampIso)}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-[11px] leading-relaxed text-muted-foreground">
                    {entry.summary}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </aside>
  );
}
