"use client";

import { useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardList,
  Dumbbell,
  FileSpreadsheet,
  Gamepad2,
  Gavel,
  LayoutDashboard,
  Shield,
  SlidersHorizontal,
  Users,
  Wallet,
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
import type { OnboardingClub } from "../../../_shared/club-assignment";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import {
  FORMATION_MAP,
  formatSquadCurrency,
  SQUAD_VIEW_DESCRIPTORS,
  type SquadFederationRules,
  type SquadGamePlan,
  type SquadKpiSummary,
  type SquadViewTab,
} from "./squad-engine";

const TAB_ICONS: Record<SquadViewTab, LucideIcon> = {
  tactics: ClipboardList,
  roster: FileSpreadsheet,
  strategy: SlidersHorizontal,
};

interface SquadHeaderProps {
  scenario: FederationOnboardingScenario;
  activeClub: OnboardingClub | null;
  rules: SquadFederationRules | null;
  activePlan: SquadGamePlan | null;
  kpiSummary: SquadKpiSummary | null;
  activeTab: SquadViewTab;
  onSelectTab: (tab: SquadViewTab) => void;
  isMemberOfFederation: boolean;
  isDraftLocked: boolean;
}

export function SquadHeader({
  scenario,
  activeClub,
  rules,
  activePlan,
  kpiSummary,
  activeTab,
  onSelectTab,
  isMemberOfFederation,
  isDraftLocked,
}: SquadHeaderProps) {
  const { selectFederation } = useActiveFederation();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const safeAvatarUrl = getSafeImageUrl(
    activeClub?.logoUrl || scenario.logo,
  );
  const avatarFallback = activeClub
    ? activeClub.abbreviation
    : getFederationInitials(scenario.federationName);

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = SQUAD_VIEW_DESCRIPTORS.length;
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
      const target = SQUAD_VIEW_DESCRIPTORS[nextIndex];
      if (target) {
        onSelectTab(target.key);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Breadcrumb + atalhos */}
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
            Central de Elenco
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:bg-card hover:text-primary"
          >
            <Link href={`/app/federations/${scenario.federationId}/training`}>
              <Dumbbell className="size-3.5 text-primary" aria-hidden="true" />
              <span>Treinos</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={`/app/federations/${scenario.federationId}/market`}>
              <Gavel className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Mercado</span>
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

      {/* Cabeçalho principal */}
      <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-quaternary/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-4 p-5 sm:p-6">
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
                        : activePlan
                          ? `${activePlan.shortLabel} • ${FORMATION_MAP[activePlan.formationId].shortName}`
                          : "Prancheta Ativa"}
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
                    Elenco
                  </span>
                </h1>

                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {activeClub ? (
                    <>
                      Monte a escalação do{" "}
                      <strong className="text-foreground">
                        {activeClub.name}
                      </strong>{" "}
                      no gramado, alterne planos de jogo, ajuste posições livres
                      PES 6 e gerencie contratos e bolas paradas.
                    </>
                  ) : (
                    <>
                      Central oficial de escalação, táticas e gestão contratual
                      de{" "}
                      <strong className="text-foreground">
                        {scenario.federationName}
                      </strong>
                      .
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Pílulas de Regulamento e Saúde do Elenco */}
            {kpiSummary && rules && (
              <div className="flex shrink-0 flex-wrap gap-1.5 lg:max-w-sm lg:justify-end">
                <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-foreground tabular-nums">
                  <Users className="size-3 text-primary" aria-hidden="true" />
                  <span>
                    {kpiSummary.totalPlayersCount}/{rules.maxSquadSize} atletas
                  </span>
                </span>

                <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                  <Shield className="size-3 text-secondary" aria-hidden="true" />
                  <span>OVR Médio {kpiSummary.averageSquadOverall}</span>
                </span>

                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold tabular-nums",
                    kpiSummary.isOverSalaryCap
                      ? "border-tertiary/55 bg-tertiary/12 text-tertiary"
                      : "border-border/80 bg-background/75 text-muted-foreground",
                  )}
                >
                  <Wallet
                    className={cn(
                      "size-3",
                      kpiSummary.isOverSalaryCap
                        ? "text-tertiary"
                        : "text-quaternary",
                    )}
                    aria-hidden="true"
                  />
                  <span>
                    Folha{" "}
                    {formatSquadCurrency(
                      kpiSummary.totalSalary,
                      rules.currencySymbol,
                    )}{" "}
                    ({kpiSummary.salaryCapUsagePercent}%)
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* Barra de Abas */}
          {!isDraftLocked && activeClub && (
            <div className="flex flex-col gap-3 border-t border-border/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="tablist"
                aria-label="Visões da Central de Elenco"
                className="flex flex-wrap items-center gap-2"
              >
                {SQUAD_VIEW_DESCRIPTORS.map((item, idx) => {
                  const Icon = TAB_ICONS[item.key];
                  const isActive = activeTab === item.key;
                  const badgeValue =
                    item.key === "tactics"
                      ? activePlan
                        ? FORMATION_MAP[activePlan.formationId].shortName
                        : "XI"
                      : item.key === "roster"
                        ? String(kpiSummary?.totalPlayersCount ?? 0)
                        : "3";

                  return (
                    <button
                      key={item.key}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`squad-tab-${item.key}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`squad-tabpanel-${item.key}`}
                      tabIndex={isActive ? 0 : -1}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      onClick={() => onSelectTab(item.key)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? item.key === "tactics"
                            ? "border-primary/65 bg-primary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                            : item.key === "roster"
                              ? "border-secondary/65 bg-secondary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--secondary)_18%,transparent)]"
                              : "border-quaternary/65 bg-quaternary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--quaternary)_18%,transparent)]"
                          : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4",
                          isActive
                            ? item.key === "tactics"
                              ? "text-primary"
                              : item.key === "roster"
                                ? "text-secondary"
                                : "text-quaternary"
                            : "text-muted-foreground",
                        )}
                        aria-hidden="true"
                      />
                      <span className="font-heading text-[11px] font-black uppercase tracking-wider">
                        {item.label}
                      </span>
                      <span
                        className={cn(
                          "rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                          isActive
                            ? item.key === "tactics"
                              ? "border-primary/45 bg-primary/18 text-primary"
                              : item.key === "roster"
                                ? "border-secondary/45 bg-secondary/18 text-secondary"
                                : "border-quaternary/45 bg-quaternary/18 text-quaternary"
                            : "border-border/80 bg-card text-muted-foreground",
                        )}
                      >
                        {badgeValue}
                      </span>
                    </button>
                  );
                })}
              </div>

              {kpiSummary && (
                <div className="hidden items-center gap-2 font-mono text-[10px] font-bold text-muted-foreground md:flex tabular-nums">
                  <span>
                    Idade média{" "}
                    <strong className="text-foreground">
                      {kpiSummary.averageAge} anos
                    </strong>
                  </span>
                  <span aria-hidden="true">•</span>
                  <span>
                    Valor elenco{" "}
                    <strong className="text-primary">
                      {formatSquadCurrency(
                        kpiSummary.totalMarketValue,
                        rules?.currencySymbol ?? "€",
                      )}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
