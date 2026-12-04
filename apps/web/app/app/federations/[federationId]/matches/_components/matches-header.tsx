"use client";

import { useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Gamepad2,
  LayoutDashboard,
  Layers,
  Scale,
  ShieldCheck,
  Swords,
  Trophy,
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
} from "../../../_components/federation-types";
import { RESULT_DETAIL_LABELS } from "../../../new/market/_components/operations-types";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import type { CompetitionOption } from "../../standings/_components/cup-engine";
import {
  MATCHES_VIEW_DESCRIPTORS,
  type FederationMatchPolicy,
  type MatchesKpiSummary,
  type MatchesViewTab,
} from "./matches-engine";

const VIEW_TAB_ICONS: Record<MatchesViewTab, LucideIcon> = {
  my_agenda: Clock,
  calendar: CalendarDays,
  approvals: CheckCircle2,
  conflicts: Scale,
};

const VIEW_TAB_ACCENT: Record<
  MatchesViewTab,
  { active: string; iconActive: string; iconIdle: string; badge: string }
> = {
  my_agenda: {
    active:
      "border-primary/60 bg-primary/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_20%,transparent)]",
    iconActive: "text-primary",
    iconIdle: "text-primary/80",
    badge: "border-primary/45 bg-primary/20 text-primary",
  },
  calendar: {
    active:
      "border-secondary/60 bg-secondary/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--secondary)_20%,transparent)]",
    iconActive: "text-secondary",
    iconIdle: "text-secondary/80",
    badge: "border-secondary/45 bg-secondary/20 text-secondary",
  },
  approvals: {
    active:
      "border-quaternary/60 bg-quaternary/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--quaternary)_20%,transparent)]",
    iconActive: "text-quaternary",
    iconIdle: "text-quaternary/80",
    badge: "border-quaternary/50 bg-quaternary/20 text-quaternary",
  },
  conflicts: {
    active:
      "border-tertiary/60 bg-tertiary/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--tertiary)_20%,transparent)]",
    iconActive: "text-tertiary",
    iconIdle: "text-tertiary/80",
    badge: "border-tertiary/55 bg-tertiary/20 text-tertiary",
  },
};

interface MatchesHeaderProps {
  scenario: FederationOnboardingScenario;
  competitions: readonly CompetitionOption[];
  selectedCompetitionId: string | "all";
  activeCompetition: CompetitionOption | null;
  onSelectCompetition: (id: string | "all") => void;
  activeTab: MatchesViewTab;
  onSelectTab: (tab: MatchesViewTab) => void;
  policy: FederationMatchPolicy;
  kpiSummary: MatchesKpiSummary;
  isMemberOfFederation: boolean;
  isDraftLocked: boolean;
}

export function MatchesHeader({
  scenario,
  competitions,
  selectedCompetitionId,
  activeCompetition,
  onSelectCompetition,
  activeTab,
  onSelectTab,
  policy,
  kpiSummary,
  isMemberOfFederation,
  isDraftLocked,
}: MatchesHeaderProps) {
  const { selectFederation } = useActiveFederation();
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const safeFedLogo = getSafeImageUrl(scenario.logo);
  const activeDescriptor = MATCHES_VIEW_DESCRIPTORS.find(
    (item) => item.key === activeTab,
  );
  const isCupScope = activeCompetition?.kind === "cup";

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = MATCHES_VIEW_DESCRIPTORS.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % total;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = total - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = MATCHES_VIEW_DESCRIPTORS[nextIndex];
      if (target) {
        onSelectTab(target.key);
        tabButtonRefs.current[nextIndex]?.focus();
      }
    }
  };

  const standingsHref = activeCompetition
    ? `/app/federations/${scenario.federationId}/standings?competition=${encodeURIComponent(activeCompetition.id)}`
    : `/app/federations/${scenario.federationId}/standings`;

  const badgeCounts: Record<MatchesViewTab, number> = {
    my_agenda: kpiSummary.userPendingActionsCount,
    calendar: kpiSummary.totalMatches,
    approvals: kpiSummary.pendingApprovalCount,
    conflicts: kpiSummary.openConflictsCount,
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Breadcrumb + atalhos de navegação */}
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
                selectFederation(scenario.federationId, {
                  navigateTo: "dashboard",
                })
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
            Central de Jogos
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={standingsHref}>
              <Trophy className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Classificação</span>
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

      {/* Cabeçalho Tático */}
      <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className={cn(
            "h-1 w-full bg-linear-to-r",
            isCupScope
              ? "from-secondary via-quaternary to-primary/70"
              : "from-primary via-secondary to-quaternary/70",
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -right-14 -top-14 size-64 rounded-full blur-3xl",
            isCupScope ? "bg-secondary/12" : "bg-primary/10",
          )}
        />

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
              <Avatar className="size-14 shrink-0 rounded-xl border border-primary/40 bg-card shadow-lg sm:size-16">
                {safeFedLogo && (
                  <AvatarImage
                    src={safeFedLogo}
                    alt={`Escudo de ${scenario.federationName}`}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/12 font-heading text-base font-black uppercase text-primary">
                  {getFederationInitials(scenario.federationName)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest tabular-nums",
                      isDraftLocked
                        ? "border-secondary/45 bg-secondary/12 text-secondary"
                        : "border-primary/40 bg-primary/12 text-primary",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full motion-safe:animate-pulse",
                        isDraftLocked ? "bg-secondary" : "bg-primary",
                      )}
                    />
                    <span>
                      {isDraftLocked
                        ? "Pré-Temporada • Draft Pendente"
                        : kpiSummary.currentRoundStatusLabel}
                    </span>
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

                <h1 className="font-heading text-3xl font-black uppercase leading-none tracking-tighter text-foreground sm:text-4xl">
                  Central de{" "}
                  <span className="text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]">
                    Jogos
                  </span>
                </h1>

                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Agende horários com seus adversários, envie súmulas de PES 6
                  (manual, texto rápido ou print), aprove resultados e acompanhe
                  a mediação de conflitos de{" "}
                  <strong className="text-foreground">
                    {scenario.federationName}
                  </strong>
                  .
                </p>
              </div>
            </div>

            {/* Resumo das regras oficiais de partida da federação */}
            <div className="flex shrink-0 flex-wrap gap-1.5 lg:max-w-xs lg:justify-end">
              <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-foreground">
                <ShieldCheck
                  className="size-3 text-primary"
                  aria-hidden="true"
                />
                <span>{RESULT_DETAIL_LABELS[policy.resultDetailLevel]}</span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                <Clock className="size-3 text-secondary" aria-hidden="true" />
                <span>Auto-aprova {policy.autoApprovalHours}h</span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                <AlertTriangle
                  className="size-3 text-quaternary"
                  aria-hidden="true"
                />
                <span>W.O. {policy.woDefaultWinnerGoals}×0</span>
              </span>

              {policy.requireScoreScreenshot && (
                <span className="inline-flex items-center gap-1 rounded-md border border-secondary/40 bg-secondary/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-secondary">
                  <Camera className="size-3" aria-hidden="true" />
                  <span>Print Obrigatório</span>
                </span>
              )}
            </div>
          </div>

          {/* Filtro Rápido por Competição (Todas + Divisões + Copas) */}
          {!isDraftLocked && competitions.length > 0 && (
            <div
              role="group"
              aria-label="Filtrar jogos por competição da federação"
              className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3.5"
            >
              <span className="mr-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Competição:
              </span>

              <button
                type="button"
                aria-pressed={selectedCompetitionId === "all"}
                onClick={() => onSelectCompetition("all")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectedCompetitionId === "all"
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                )}
              >
                <Layers className="size-3 shrink-0" aria-hidden="true" />
                <span>Todas ({competitions.length})</span>
              </button>

              {competitions.map((comp) => {
                const isSelected = selectedCompetitionId === comp.id;
                const compIsCup = comp.kind === "cup";
                return (
                  <button
                    key={comp.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectCompetition(comp.id)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? compIsCup
                          ? "border-secondary/60 bg-secondary/15 text-secondary"
                          : "border-primary/60 bg-primary/15 text-primary"
                        : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    {compIsCup ? (
                      <Swords className="size-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <Trophy className="size-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{comp.name}</span>
                    {comp.hasUserClub && (
                      <>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "size-1.5 rounded-full",
                            compIsCup ? "bg-secondary" : "bg-primary",
                          )}
                          title="Seu clube participa desta competição"
                        />
                        <span className="sr-only">
                          {" "}
                          (seu clube participa)
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Barra Tática de Visões da Central de Jogos */}
          {!isDraftLocked && (
            <div className="border-t border-border/70 pt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Operação de Partidas —{" "}
                  {activeCompetition
                    ? activeCompetition.name
                    : "Todas as Competições"}
                </span>
                <span className="hidden font-sans text-[11px] text-muted-foreground sm:inline">
                  {activeDescriptor?.description}
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Seções da Central de Jogos"
                className="grid grid-cols-2 gap-2 xl:grid-cols-4 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-4"
              >
                {MATCHES_VIEW_DESCRIPTORS.map((item, idx) => {
                  const Icon = VIEW_TAB_ICONS[item.key];
                  const isActive = activeTab === item.key;
                  const styles = VIEW_TAB_ACCENT[item.key];
                  const count = badgeCounts[item.key];
                  const showCounter = count > 0;

                  return (
                    <button
                      key={item.key}
                      ref={(el) => {
                        tabButtonRefs.current[idx] = el;
                      }}
                      id={`matches-tab-${item.key}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`matches-tabpanel-${item.key}`}
                      tabIndex={isActive ? 0 : -1}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      onClick={() => onSelectTab(item.key)}
                      className={cn(
                        "group flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? styles.active
                          : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-card/80 transition-colors",
                            isActive ? styles.iconActive : styles.iconIdle,
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={cn(
                              "truncate font-heading text-[11px] font-black uppercase tracking-wider",
                              isActive
                                ? "text-foreground"
                                : "text-foreground/90",
                            )}
                          >
                            {item.shortLabel}
                          </p>
                          <p className="truncate font-sans text-[10px] text-muted-foreground">
                            {item.key === "my_agenda"
                              ? "Seu clube"
                              : item.key === "calendar"
                                ? "Rodadas & fases"
                                : item.key === "approvals"
                                  ? "Aprovar / W.O."
                                  : "Mediação"}
                          </p>
                        </div>
                      </div>

                      {showCounter && (
                        <span
                          className={cn(
                            "shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                            isActive ||
                              item.key === "conflicts" ||
                              item.key === "approvals"
                              ? styles.badge
                              : "border-border/80 bg-card text-muted-foreground",
                          )}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
