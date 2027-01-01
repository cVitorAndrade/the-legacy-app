"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Coins,
  Dices,
  Gamepad2,
  Gavel,
  Landmark,
  LayoutDashboard,
  Lock,
  Shirt,
  Snowflake,
  UserCheck,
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
  FederationBridgeNoticeCard,
  FederationRouteErrorCard,
} from "../../../../../../components/federation-route-feedback";
import {
  AUCTION_OPENER_LABELS,
  WINDOW_REGIME_LABELS,
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
  getFederationInitials,
  getSafeImageUrl,
} from "../../../../../../lib/formatters";
import FederationMarketLoading from "../loading";
import { useFederationMarket } from "./use-federation-market";

interface MarketPageShellProps {
  federationId: string;
}

export function MarketPageShell({ federationId }: MarketPageShellProps) {
  const { selectFederation } = useActiveFederation();
  const {
    isLoading,
    isNotFound,
    loadError,
    retry,
    scenario,
    activeClub,
    viewerClubFinance,
    operationsSummary,
    marketStatus,
    hasActiveSeason,
    isDraftLocked,
    isSeasonFinished,
    isMemberOfFederation,
  } = useFederationMarket({ federationId });

  if (isLoading) {
    return <FederationMarketLoading />;
  }

  if (isNotFound) {
    notFound();
  }

  if (loadError || !scenario) {
    return (
      <FederationRouteErrorCard
        title="Não Foi Possível Carregar o Mercado"
        description={
          loadError?.message ??
          "Não foi possível obter os dados de mercado e finanças desta federação."
        }
        errorCode={loadError?.code}
        onRetry={retry}
      />
    );
  }

  const safeAvatarUrl = getSafeImageUrl(activeClub?.logoUrl || scenario.logo);
  const avatarFallback = activeClub
    ? activeClub.abbreviation
    : getFederationInitials(scenario.federationName);
  const currencySymbol =
    viewerClubFinance?.currencySymbol ?? scenario.currencySymbol ?? "€";

  const windowBadge = !hasActiveSeason
    ? {
        label: "Entre Temporadas",
        wrapperClass: "border-border/80 bg-background/75 text-muted-foreground",
        dotClass: "bg-muted-foreground",
      }
    : isDraftLocked
      ? {
          label: "Aguardando Conclusão do Draft",
          wrapperClass: "border-secondary/45 bg-secondary/12 text-secondary",
          dotClass: "bg-secondary motion-safe:animate-pulse",
        }
      : isSeasonFinished
        ? {
            label: "Temporada Encerrada",
            wrapperClass:
              "border-border/80 bg-background/75 text-muted-foreground",
            dotClass: "bg-muted-foreground",
          }
        : !operationsSummary.economyEnabled
          ? {
              label: "Economia Desativada",
              wrapperClass: "border-tertiary/45 bg-tertiary/12 text-tertiary",
              dotClass: "bg-tertiary",
            }
          : marketStatus === "closed"
            ? {
                label: "Janela Fechada",
                wrapperClass: "border-tertiary/45 bg-tertiary/12 text-tertiary",
                dotClass: "bg-tertiary",
              }
            : marketStatus === "closing_soon"
              ? {
                  label: "Janela Encerrando",
                  wrapperClass:
                    "border-quaternary/45 bg-quaternary/12 text-quaternary",
                  dotClass: "bg-quaternary motion-safe:animate-pulse",
                }
              : {
                  label: "Regime de Mercado Configurado",
                  wrapperClass: "border-primary/45 bg-primary/12 text-primary",
                  dotClass: "bg-primary motion-safe:animate-pulse",
                };

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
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
              {scenario.federationName}
            </button>
          ) : (
            <span className="font-heading font-bold uppercase tracking-wider text-muted-foreground">
              {scenario.federationName}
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
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              selectFederation(federationId, { navigateTo: "dashboard" })
            }
            className="h-8 cursor-pointer gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-primary"
          >
            <LayoutDashboard
              className="size-3.5 text-primary"
              aria-hidden="true"
            />
            <span>Painel</span>
          </Button>
        </div>
      </nav>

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
                        : `Escudo de ${scenario.federationName}`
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
                      windowBadge.wrapperClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("size-1.5 rounded-full", windowBadge.dotClass)}
                    />
                    <span>{windowBadge.label}</span>
                  </span>
                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                    {scenario.seasonLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Gamepad2
                      className="size-3 text-primary"
                      aria-hidden="true"
                    />
                    <span>{scenario.patchLabel}</span>
                  </span>
                </div>

                <h1 className="font-heading text-2xl font-black uppercase tracking-tighter text-foreground sm:text-3xl">
                  Mercado &amp;{" "}
                  <span className="text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]">
                    Leilões
                  </span>
                </h1>
                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
                  {activeClub
                    ? `Caixa real do ledger de ${activeClub.name} e regulamento de transferências de ${scenario.federationName}.`
                    : `Visão do mercado e regras de negociação da federação ${scenario.federationName} (modo observador/staff sem clube vinculado).`}
                </p>
              </div>
            </div>

            {viewerClubFinance && activeClub && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/80 bg-background/70 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Coins
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Saldo Livre ({activeClub.abbreviation})
                    </p>
                    <p
                      className={cn(
                        "font-heading text-base font-black tabular-nums",
                        viewerClubFinance.availableBalance < 0
                          ? "text-tertiary"
                          : "text-primary",
                      )}
                      title={formatCurrencyAmount(
                        viewerClubFinance.availableBalance,
                        currencySymbol,
                      )}
                    >
                      {formatCompactCurrencyAmount(
                        viewerClubFinance.availableBalance,
                        currencySymbol,
                      )}
                    </p>
                  </div>
                </div>

                <div className="h-8 w-px bg-border/80" aria-hidden="true" />

                <div>
                  <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Em Escrow
                  </p>
                  <p className="font-heading text-sm font-black tabular-nums text-quaternary">
                    {formatCompactCurrencyAmount(
                      viewerClubFinance.escrowReserved,
                      currencySymbol,
                    )}
                  </p>
                </div>

                {viewerClubFinance.isEconomyFrozen && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/45 bg-secondary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                    <Snowflake className="size-3" aria-hidden="true" />
                    <span>Congelada</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {!hasActiveSeason ? (
        <FederationBridgeNoticeCard
          tone="secondary"
          eyebrow="Entre Temporadas"
          title="Nenhuma Temporada Ativa Nesta Federação"
          icon={<Gavel className="size-6" aria-hidden="true" />}
          description={
            <>
              A federação{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              está entre temporadas. As regras de negociação e o saldo do ledger
              aparecerão aqui quando uma nova temporada for aberta.
            </>
          }
          actions={
            <Button
              asChild
              className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href="/app">
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                <span>Voltar ao Painel</span>
              </Link>
            </Button>
          }
        />
      ) : isDraftLocked ? (
        <FederationBridgeNoticeCard
          tone="secondary"
          eyebrow="Pré-Temporada • Aguardando Sala de Draft"
          title="Mercado Liberado Após o Encerramento do Draft"
          icon={<Dices className="size-6" aria-hidden="true" />}
          description={
            <>
              Enquanto a Sala de Draft de{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              estiver pendente, transferências, propostas e leilões contínuos da
              temporada permanecem bloqueados.
            </>
          }
          actions={
            <>
              <Button
                asChild
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href={`/app/federations/${federationId}/draft`}>
                  <Dices className="size-3.5" aria-hidden="true" />
                  <span>Abrir Sala de Draft</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/onboarding`}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Vínculo &amp; Lobby</span>
                </Link>
              </Button>
            </>
          }
        />
      ) : !operationsSummary.economyEnabled ? (
        <FederationBridgeNoticeCard
          tone="tertiary"
          eyebrow="Regulamento Econômico da Federação"
          title="Mercado Financeiro Desativado Nesta Temporada"
          icon={<Lock className="size-6" aria-hidden="true" />}
          description="A economia monetária está desligada para esta federação. Negociações com valores e leilões em dinheiro não são aplicadas nesta temporada."
          actions={
            <Button
              asChild
              variant="outline"
              className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
            >
              <Link href={`/app/federations/${federationId}/squad`}>
                <Shirt className="size-3.5" aria-hidden="true" />
                <span>Ver Elenco</span>
              </Link>
            </Button>
          }
        />
      ) : (
        <FederationBridgeNoticeCard
          tone="primary"
          eyebrow="Mercado 4 Abas & Leilões em Tempo Real • Fase 6 em Implantação"
          title="Nenhum Leilão ou Negociação Aberta no Momento"
          icon={<Gavel className="size-6" aria-hidden="true" />}
          description={
            <>
              O Mercado está conectado ao ledger financeiro real e às regras
              oficiais de{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>
              . Leilões contínuos em tempo real (Socket.IO/BullMQ), propostas
              diretas, trocas N×M, empréstimos e agentes livres serão liberados
              na Fase 6 sem vitrines ou saldos fictícios.
            </>
          }
          actions={
            <>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
              >
                <Link href={`/app/federations/${federationId}/finances`}>
                  <Landmark className="size-3.5" aria-hidden="true" />
                  <span>Abrir Tesouraria</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/squad`}>
                  <Shirt className="size-3.5" aria-hidden="true" />
                  <span>Gerir Vitrine do Elenco</span>
                </Link>
              </Button>
            </>
          }
        >
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Regime de Janelas
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground">
                {WINDOW_REGIME_LABELS[operationsSummary.windowRegime]}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                {operationsSummary.reserveBalanceOnBid
                  ? "Escrow retido automaticamente nos lances"
                  : "Sem bloqueio prévio de escrow"}
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Abertura de Leilões
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground">
                {AUCTION_OPENER_LABELS[operationsSummary.auctionOpenerRole]}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                Reserva oculta:{" "}
                {operationsSummary.auctionHiddenReserveEnabled
                  ? "Habilitada"
                  : "Desabilitada"}
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Propostas &amp; Trocas
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground">
                {operationsSummary.directProposalsEnabled
                  ? "Propostas Diretas Ativas"
                  : "Somente Leilões"}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                Trocas:{" "}
                {operationsSummary.allowPlayerSwaps ? "Permitidas" : "Bloqueadas"}{" "}
                • Empréstimos:{" "}
                {operationsSummary.loansEnabled ? "Ativos" : "Desativados"}
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Caixa Real do Clube
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase tabular-nums text-foreground">
                {viewerClubFinance && activeClub
                  ? formatCompactCurrencyAmount(
                      viewerClubFinance.accountingBalance,
                      currencySymbol,
                    )
                  : "Sem clube vinculado"}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                {viewerClubFinance && activeClub
                  ? `Disponível: ${formatCompactCurrencyAmount(viewerClubFinance.availableBalance, currencySymbol)}`
                  : "Modo observador — lances desabilitados"}
              </p>
            </div>
          </dl>
        </FederationBridgeNoticeCard>
      )}
    </div>
  );
}
