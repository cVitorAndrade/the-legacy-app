"use client";

import { memo, useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Coins,
  Gavel,
  Landmark,
  LayoutDashboard,
  Lock,
  Radio,
  Shirt,
  Tag,
  Timer,
  type LucideIcon,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../../../federations/_components/federation-types";
import type { OnboardingClub } from "../../../../federations/_shared/club-assignment";
import { AuctionCountdown } from "./auction-countdown";
import {
  formatMarketCompactCurrency,
  MARKET_VIEW_DESCRIPTORS,
  type MarketKpiSummary,
  type MarketPolicy,
  type MarketViewTab,
} from "./market-engine";
import type { MarketConnectionState } from "./use-federation-market";

const TAB_ICONS: Record<MarketViewTab, LucideIcon> = {
  open: Gavel,
  my_bids: Radio,
  my_sales: Tag,
  watchlist: Bookmark,
};

const CONNECTION_META: Readonly<
  Record<
    MarketConnectionState,
    { label: string; subtitle: string; dotClass: string }
  >
> = {
  connected: {
    label: "Servidor Conectado",
    subtitle: "Relógio e liquidação oficiais",
    dotClass: "bg-primary motion-safe:animate-pulse",
  },
  syncing: {
    label: "Sincronizando lance...",
    subtitle: "Aguardando confirmação oficial",
    dotClass: "bg-quaternary motion-safe:animate-pulse",
  },
  reconnecting: {
    label: "Reconectando...",
    subtitle: "Lances pausados temporariamente",
    dotClass: "bg-quaternary motion-safe:animate-pulse",
  },
  disconnected: {
    label: "Desconectado",
    subtitle: "Verifique sua conexão",
    dotClass: "bg-tertiary",
  },
};

interface MarketHeaderProps {
  federationId: string;
  federationName: string;
  seasonLabel: string;
  patchLabel: string;
  logoUrl?: string;
  activeClub: OnboardingClub | null;
  isMemberOfFederation: boolean;
  connectionState: MarketConnectionState;
  serverOffsetMs: number;
  policy: MarketPolicy;
  kpiSummary: MarketKpiSummary;
  activeTab: MarketViewTab;
  onSelectTab: (tab: MarketViewTab) => void;
  onWindowExpired: () => void;
}

export const MarketHeader = memo(function MarketHeader({
  federationId,
  federationName,
  seasonLabel,
  patchLabel,
  logoUrl,
  activeClub,
  isMemberOfFederation,
  connectionState,
  serverOffsetMs,
  policy,
  kpiSummary,
  activeTab,
  onSelectTab,
  onWindowExpired,
}: MarketHeaderProps) {
  const { selectFederation } = useActiveFederation();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const safeAvatarUrl = getSafeImageUrl(logoUrl);
  const avatarFallback = activeClub
    ? activeClub.abbreviation
    : getFederationInitials(federationName);

  const symbol = policy.currencySymbol;
  const connectionMeta = CONNECTION_META[connectionState];

  const minIncrementLabel =
    policy.minIncrementMode === "percentage"
      ? `+${policy.minIncrementPct}%`
      : `+${formatMarketCompactCurrency(policy.minIncrementFixed, symbol)}`;

  const getTabCount = (tab: MarketViewTab): number => {
    switch (tab) {
      case "open":
        return kpiSummary.openLotsCount;
      case "my_bids":
        return kpiSummary.myBidsCount;
      case "my_sales":
        return kpiSummary.mySalesCount;
      case "watchlist":
        return kpiSummary.watchlistCount;
    }
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = MARKET_VIEW_DESCRIPTORS.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % total;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = total - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = MARKET_VIEW_DESCRIPTORS[nextIndex];
      if (target) {
        onSelectTab(target.key);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  const windowBadgeConfig =
    policy.windowStatus === "closed"
      ? {
          label: "Janela Fechada",
          wrapperClass: "border-tertiary/45 bg-tertiary/12 text-tertiary",
          dotClass: "bg-tertiary",
        }
      : policy.windowStatus === "closing_soon"
        ? {
            label: "Janela Encerrando",
            wrapperClass:
              "border-quaternary/45 bg-quaternary/12 text-quaternary",
            dotClass: "bg-quaternary motion-safe:animate-pulse",
          }
        : {
            label: "Janela de Transferências Aberta",
            wrapperClass: "border-primary/45 bg-primary/12 text-primary",
            dotClass: "bg-primary motion-safe:animate-pulse",
          };

  return (
    <div className="flex flex-col gap-4">
      {/* Breadcrumb + atalhos entre módulos da federação */}
      <nav
        aria-label="Navegação da federação"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link
            href="/app/federations"
            className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Federações</span>
          </Link>
          <span aria-hidden="true">/</span>
          {isMemberOfFederation ? (
            <button
              type="button"
              onClick={() =>
                selectFederation(federationId, { navigateTo: "dashboard" })
              }
              className="cursor-pointer font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {federationName}
            </button>
          ) : (
            <span className="font-heading font-bold uppercase tracking-wider text-muted-foreground">
              {federationName}
            </span>
          )}
          <span aria-hidden="true">/</span>
          <span
            aria-current="page"
            className="font-heading font-bold uppercase tracking-wider text-primary"
          >
            Mercado &amp; Leilões
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:bg-card hover:text-primary"
          >
            <Link href={`/app/federations/${federationId}/squad`}>
              <Shirt className="size-3.5 text-primary" aria-hidden="true" />
              <span>Elenco</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={`/app/federations/${federationId}/finances`}>
              <Landmark
                className="size-3.5 text-secondary"
                aria-hidden="true"
              />
              <span>Financeiro</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-primary"
          >
            <Link href="/app">
              <LayoutDashboard
                className="size-3.5 text-primary"
                aria-hidden="true"
              />
              <span>Painel</span>
            </Link>
          </Button>
        </div>
      </nav>

      {/* Cabeçalho Hero do Mercado */}
      <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-quaternary/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
              <Avatar className="size-14 shrink-0 rounded-xl border border-primary/40 bg-card shadow-lg sm:size-16">
                {safeAvatarUrl && (
                  <AvatarImage
                    src={safeAvatarUrl}
                    alt={
                      activeClub
                        ? `Escudo de ${activeClub.name}`
                        : `Escudo de ${federationName}`
                    }
                    className={
                      activeClub ? "object-contain p-1.5" : "object-cover"
                    }
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/12 font-heading text-base font-black uppercase text-primary">
                  {avatarFallback}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                      windowBadgeConfig.wrapperClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full",
                        windowBadgeConfig.dotClass,
                      )}
                    />
                    <span>{windowBadgeConfig.label}</span>
                  </span>

                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                    {seasonLabel}
                  </span>

                  <span className="hidden rounded-sm border border-border/70 bg-background/60 px-2 py-0.5 font-sans text-[10px] font-medium text-muted-foreground sm:inline-block">
                    {patchLabel}
                  </span>
                </div>

                <h1 className="font-heading text-3xl font-black uppercase tracking-tighter text-foreground sm:text-4xl">
                  Mercado &amp;{" "}
                  <span className="text-primary">Leilões</span>
                </h1>

                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Dispute reforços em tempo real com validação oficial do
                  servidor, reserva automática de saldo em lances ativos e
                  extensão anti-sniping de{" "}
                  <strong className="font-semibold text-foreground tabular-nums">
                    +{Math.round(policy.antiSnipingExtensionSec / 60)} min
                  </strong>
                  .
                </p>
              </div>
            </div>

            {/* Indicador acessível de conexão / autoridade do servidor */}
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="flex shrink-0 items-center gap-2 self-start rounded-lg border border-border/80 bg-background/75 px-3 py-2"
            >
              <span
                aria-hidden="true"
                className={cn("size-2 rounded-full", connectionMeta.dotClass)}
              />
              <div className="flex flex-col">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                  {connectionMeta.label}
                </span>
                <span className="font-sans text-[10px] text-muted-foreground">
                  {connectionMeta.subtitle}
                </span>
              </div>
            </div>
          </div>

          {/* 4 KPIs de alta legibilidade responsivos ao estado da Sidebar */}
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-4 tabular-nums">
            {/* KPI 1: Saldo Livre */}
            <div className="rounded-xl border border-border/80 bg-background/70 p-4 transition-colors hover:border-primary/45">
              <dt className="flex items-center justify-between gap-2 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Saldo Livre p/ Lances</span>
                <Coins className="size-4 text-primary" aria-hidden="true" />
              </dt>
              <dd className="mt-2">
                <p className="font-heading text-2xl font-black text-primary">
                  {formatMarketCompactCurrency(
                    kpiSummary.availableBudget,
                    symbol,
                  )}
                </p>
                <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                  Liquidez{" "}
                  <strong className="text-foreground">
                    {kpiSummary.liquidityPercent}%
                  </strong>{" "}
                  do caixa total (
                  {formatMarketCompactCurrency(
                    kpiSummary.accountingBalance,
                    symbol,
                  )}
                  )
                </p>
              </dd>
            </div>

            {/* KPI 2: Reservado em Lances (Escrow) */}
            <div className="rounded-xl border border-border/80 bg-background/70 p-4 transition-colors hover:border-secondary/45">
              <dt className="flex items-center justify-between gap-2 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Reservado em Lances</span>
                <Lock className="size-4 text-secondary" aria-hidden="true" />
              </dt>
              <dd className="mt-2">
                <p className="font-heading text-2xl font-black text-foreground">
                  {formatMarketCompactCurrency(
                    kpiSummary.reservedInBids,
                    symbol,
                  )}
                </p>
                <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                  <strong className="text-secondary">
                    {kpiSummary.leadingBidsCount}
                  </strong>{" "}
                  {kpiSummary.leadingBidsCount === 1
                    ? "leilão liderado"
                    : "leilões liderados"}{" "}
                  com escrow retido
                </p>
              </dd>
            </div>

            {/* KPI 3: Atenção / Disputas Ativas */}
            <div
              className={cn(
                "rounded-xl border bg-background/70 p-4 transition-colors",
                kpiSummary.outbidCount > 0
                  ? "border-tertiary/55 hover:border-tertiary"
                  : "border-border/80 hover:border-border",
              )}
            >
              <dt className="flex items-center justify-between gap-2 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Status das Disputas</span>
                {kpiSummary.outbidCount > 0 ? (
                  <AlertTriangle
                    className="size-4 text-tertiary"
                    aria-hidden="true"
                  />
                ) : (
                  <Gavel
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
              </dt>
              <dd className="mt-2">
                <button
                  type="button"
                  onClick={() => onSelectTab("my_bids")}
                  className="group flex w-full cursor-pointer flex-col items-start rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      "block font-heading text-2xl font-black",
                      kpiSummary.outbidCount > 0
                        ? "text-tertiary"
                        : "text-foreground",
                    )}
                  >
                    {kpiSummary.outbidCount > 0
                      ? `${kpiSummary.outbidCount} Superado${kpiSummary.outbidCount > 1 ? "s" : ""}`
                      : `${kpiSummary.myBidsCount} Em andamento`}
                  </span>
                  <span className="mt-1 block font-sans text-[11px] text-muted-foreground group-hover:text-foreground">
                    {kpiSummary.outbidCount > 0
                      ? "Clique para cobrir seus lances"
                      : `${kpiSummary.openLotsCount} atletas ativos na vitrine`}
                  </span>
                </button>
              </dd>
            </div>

            {/* KPI 4: Fechamento da Janela */}
            <div className="rounded-xl border border-border/80 bg-background/70 p-4 transition-colors hover:border-border">
              <dt className="flex items-center justify-between gap-2 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Fechamento da Janela</span>
                <Timer className="size-4 text-quaternary" aria-hidden="true" />
              </dt>
              <dd className="mt-2">
                <div className="text-2xl font-black leading-tight">
                  <AuctionCountdown
                    endsAtMs={policy.windowEndsAtMs}
                    serverOffsetMs={serverOffsetMs}
                    urgentThresholdSec={1800}
                    onExpired={onWindowExpired}
                    className="text-2xl font-black"
                  />
                </div>
                <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                  Incremento mín. padrão:{" "}
                  <strong className="text-foreground">
                    {minIncrementLabel}
                  </strong>
                </p>
              </dd>
            </div>
          </dl>

          {/* Navegação por Abas Acessível */}
          <div
            role="tablist"
            aria-label="Seções do mercado de transferências"
            className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4"
          >
            {MARKET_VIEW_DESCRIPTORS.map((descriptor, index) => {
              const Icon = TAB_ICONS[descriptor.key];
              const isSelected = activeTab === descriptor.key;
              const count = getTabCount(descriptor.key);
              const showOutbidAlert =
                descriptor.key === "my_bids" && kpiSummary.outbidCount > 0;

              return (
                <button
                  key={descriptor.key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`market-tab-${descriptor.key}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`market-panel-${descriptor.key}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onSelectTab(descriptor.key)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={cn(
                    "relative inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 font-heading text-xs font-bold uppercase tracking-wider transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary/60 bg-primary/14 text-primary shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                      : "border-border/80 bg-background/60 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{descriptor.label}</span>
                  <span
                    className={cn(
                      "rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-black tabular-nums",
                      showOutbidAlert
                        ? "border border-tertiary/55 bg-background/95 text-tertiary"
                        : isSelected
                          ? "bg-primary/20 text-primary"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {String(count).padStart(2, "0")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>
    </div>
  );
});
