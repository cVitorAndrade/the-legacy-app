"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Globe,
  LayoutGrid,
  Plus,
  RefreshCw,
  Shield,
  Ticket,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { FederationHeroBanner } from "./federation-hero-banner";
import { FederationMatchdayCard } from "./federation-matchday-card";
import { FederationSidebarPanels } from "./federation-sidebar-panels";
import { FederationSquadCard } from "./federation-squad-card";
import { FederationStandingsCard } from "./federation-standings-card";
import { useActiveFederationDashboard } from "./use-active-federation-dashboard";

function DashboardLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Carregando painel da federação ativa"
      className="flex flex-col gap-5 pb-10 pt-5"
    >
      <div className="h-11 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="h-72 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.95fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.95fr)]">
        <div className="space-y-5">
          <div className="h-56 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-80 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
        <div className="space-y-5">
          <div className="h-64 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-64 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function NoFederationEmptyState({
  onOpenJoinInviteModal,
}: {
  onOpenJoinInviteModal: () => void;
}) {
  return (
    <div className="flex flex-col gap-6 pb-10 pt-6">
      <section className="relative overflow-hidden rounded-2xl border border-border/80 bg-bento-card p-6 shadow-2xl sm:p-10">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-primary via-secondary to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center text-center">
          <div className="mb-4 flex size-16 items-center justify-center rounded-2xl border border-primary/40 bg-primary/12 text-primary shadow-lg">
            <Shield className="size-8" aria-hidden="true" />
          </div>

          <span className="mb-2 inline-flex items-center gap-1.5 rounded-sm border border-primary/35 bg-primary/10 px-2.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
            Central da Federação
          </span>

          <h1 className="font-heading text-3xl font-black uppercase tracking-tighter text-foreground sm:text-4xl">
            Comece Sua Carreira de PES 6
          </h1>

          <p className="mt-2.5 font-sans text-sm leading-relaxed text-muted-foreground">
            Você ainda não participa de nenhuma federação ativa. Assim que
            entrar em uma liga ou criar a sua própria, todo o centro tático dela
            (tabela, próximo confronto, elenco, caixa e leilões) aparecerá aqui
            em destaque.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              asChild
              variant="default"
              className="h-10 gap-2 bg-primary px-5 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_28%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href="/app/federations">
                <Globe className="size-4" aria-hidden="true" />
                <span>Explorar Federações</span>
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={onOpenJoinInviteModal}
              className="h-10 cursor-pointer gap-2 border-secondary/45 bg-secondary/10 px-4 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
            >
              <Ticket className="size-4" aria-hidden="true" />
              <span>Entrar com Convite</span>
            </Button>

            <Button
              asChild
              variant="outline"
              className="h-10 gap-2 border-border/80 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:text-primary"
            >
              <Link href="/app/federations/new">
                <Plus className="size-4" aria-hidden="true" />
                <span>Criar Federação</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function DashboardErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="py-6">
      <section
        role="alert"
        aria-label="Erro ao carregar painel da federação"
        className="relative overflow-hidden rounded-2xl border border-destructive/40 bg-bento-card p-6 shadow-xl md:p-8"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-destructive"
        />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-destructive/35 bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                Falha ao carregar o painel
              </h1>
              <p className="max-w-xl font-sans text-xs leading-relaxed text-muted-foreground">
                {message}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            className="h-10 cursor-pointer gap-2 border-destructive/40 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>Tentar novamente</span>
          </Button>
        </div>
      </section>
    </div>
  );
}

export function ActiveFederationDashboard() {
  const {
    isHydrated,
    dashboardError,
    retryDashboard,
    memberships,
    activeMembership,
    activeClub,
    scenario,
    divisions,
    cups,
    liveClubs,
    auditLog,
    metadata,
    federationTimezone,
    seasonStatus,
    adminPendingActionsCount,
    occupancy,
    finance,
    winRate,
    selectedDivisionId,
    setSelectedDivisionId,
    divisionStandings,
    switchFederationInPlace,
    openJoinInviteModal,
  } = useActiveFederationDashboard();

  if (!isHydrated) {
    return <DashboardLoadingSkeleton />;
  }

  if (dashboardError) {
    return (
      <DashboardErrorState message={dashboardError} onRetry={retryDashboard} />
    );
  }

  if (!activeMembership || !scenario) {
    return (
      <NoFederationEmptyState onOpenJoinInviteModal={openJoinInviteModal} />
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      {/* Barra superior compacta: troca rápida entre federações + acesso à visão consolidada */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-border/75 bg-bento-card/90 px-4 py-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="mr-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Federação em foco:
          </span>

          {memberships.map((item) => {
            const isActive =
              item.federationId === activeMembership.federationId;
            return (
              <button
                key={item.federationId}
                type="button"
                aria-pressed={isActive}
                onClick={() => switchFederationInPlace(item.federationId)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "border-primary/60 bg-primary/15 text-foreground"
                    : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "font-heading text-[10px] font-black uppercase",
                    isActive ? "text-primary" : "text-secondary",
                  )}
                >
                  {item.club ? item.club.abbreviation : "FED"}
                </span>
                <span className="max-w-40 truncate font-sans text-[11px] font-medium">
                  {item.federationName}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 lg:justify-end">
          {memberships.length > 1 && (
            <span className="hidden rounded-sm border border-border/70 bg-background/60 px-2 py-0.5 font-mono text-[10px] text-muted-foreground xl:inline-block">
              Alt+1–9
            </span>
          )}

          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-card/80 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-primary"
          >
            <Link href="/app/my-federations">
              <LayoutGrid className="size-3.5 text-primary" aria-hidden="true" />
              <span>Ver Todas ({memberships.length})</span>
              <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Hero Imersivo Full-Width da Federação Ativa */}
      <FederationHeroBanner
        membership={activeMembership}
        club={activeClub}
        scenario={scenario}
        metadata={metadata}
        occupancy={occupancy}
        finance={finance}
        winRate={winRate}
        seasonStatus={seasonStatus}
        adminPendingActionsCount={adminPendingActionsCount}
      />

      {/* Grade Bento Principal (2 colunas assimétricas responsivas à Sidebar) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.95fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.95fr)]">
        {/* Coluna Principal */}
        <div className="flex min-w-0 flex-col gap-5">
          <FederationMatchdayCard
            federationId={scenario.federationId}
            membership={activeMembership}
            club={activeClub}
            isLiveDraftPending={scenario.isLiveDraftPending}
          />

          <FederationStandingsCard
            federationId={scenario.federationId}
            seasonLabel={scenario.seasonLabel}
            divisions={divisions}
            selectedDivisionId={selectedDivisionId}
            onSelectDivision={setSelectedDivisionId}
            standings={divisionStandings}
            userClubId={activeClub?.id ?? null}
            isLiveDraftPending={scenario.isLiveDraftPending}
          />

          {activeClub && (
            <FederationSquadCard
              federationId={scenario.federationId}
              club={activeClub}
              patchLabel={scenario.patchLabel}
              isLiveDraftPending={scenario.isLiveDraftPending}
            />
          )}
        </div>

        {/* Coluna Lateral */}
        <FederationSidebarPanels
          membership={activeMembership}
          club={activeClub}
          scenario={scenario}
          divisions={divisions}
          cups={cups}
          liveClubs={liveClubs}
          auditLog={auditLog}
          metadata={metadata}
          finance={finance}
          federationTimezone={federationTimezone}
        />
      </div>
    </div>
  );
}
