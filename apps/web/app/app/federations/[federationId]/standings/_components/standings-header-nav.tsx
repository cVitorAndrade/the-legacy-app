"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Award,
  Flame,
  Gamepad2,
  LayoutDashboard,
  Scale,
  Shield,
  Sparkles,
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
} from "../../../../../../lib/formatters";
import type { CompetitionOption } from "../../../../../../types/competitions";
import type { FederationOnboardingScenario } from "../../../../../../types/federation-dashboard";
import { StandingsCompetitionSwitcher } from "./standings-competition-switcher";
import {
  STANDINGS_NAV_DESCRIPTORS,
  type StandingNavKey,
} from "./standings-engine";

const RANKING_ICONS: Record<StandingNavKey, LucideIcon> = {
  table: Trophy,
  scorers: Flame,
  assists: Sparkles,
  goalkeepers: Shield,
  ratings: Award,
  discipline: Scale,
};

const RANKING_ACCENT_STYLES: Record<
  StandingNavKey,
  { active: string; iconActive: string; iconIdle: string }
> = {
  table: {
    active:
      "border-primary/60 bg-primary/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_20%,transparent)]",
    iconActive: "text-primary",
    iconIdle: "text-primary/80",
  },
  scorers: {
    active:
      "border-quaternary/60 bg-quaternary/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--quaternary)_20%,transparent)]",
    iconActive: "text-quaternary",
    iconIdle: "text-quaternary/80",
  },
  assists: {
    active:
      "border-secondary/60 bg-secondary/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--secondary)_20%,transparent)]",
    iconActive: "text-secondary",
    iconIdle: "text-secondary/80",
  },
  goalkeepers: {
    active:
      "border-pos-goalkeeper/60 bg-pos-goalkeeper/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--pos-goalkeeper)_20%,transparent)]",
    iconActive: "text-pos-goalkeeper",
    iconIdle: "text-pos-goalkeeper/80",
  },
  ratings: {
    active:
      "border-serie-1/60 bg-serie-1/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--serie-1)_20%,transparent)]",
    iconActive: "text-serie-1",
    iconIdle: "text-serie-1/80",
  },
  discipline: {
    active:
      "border-tertiary/60 bg-tertiary/15 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--tertiary)_20%,transparent)]",
    iconActive: "text-tertiary",
    iconIdle: "text-tertiary/80",
  },
};

interface StandingsHeaderNavProps {
  scenario: FederationOnboardingScenario;
  activeSection: StandingNavKey;
  competitions: readonly CompetitionOption[];
  activeCompetition: CompetitionOption;
  onSelectCompetition: (competitionId: string) => void;
  buildRankingHref: (target: StandingNavKey) => string;
  isMemberOfFederation: boolean;
  statusBadgeLabel: string;
  titlePrefix: string;
  titleHighlight: string;
  subtitle: string;
}

export function StandingsHeaderNav({
  scenario,
  activeSection,
  competitions,
  activeCompetition,
  onSelectCompetition,
  buildRankingHref,
  isMemberOfFederation,
  statusBadgeLabel,
  titlePrefix,
  titleHighlight,
  subtitle,
}: StandingsHeaderNavProps) {
  const { selectFederation } = useActiveFederation();
  const safeFedLogo = getSafeImageUrl(scenario.logo);
  const activeDescriptor = STANDINGS_NAV_DESCRIPTORS.find(
    (item) => item.key === activeSection,
  );
  const isCup = activeCompetition.kind === "cup";

  return (
    <div className="flex flex-col gap-4">
      {/* Breadcrumb + atalho rápido para o Painel */}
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
          {activeSection === "table" ? (
            <span
              aria-current="page"
              className="font-heading font-bold uppercase tracking-wider text-primary"
            >
              Classificação
            </span>
          ) : (
            <>
              <Link
                href={buildRankingHref("table")}
                className="font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Classificação
              </Link>
              <span aria-hidden="true">/</span>
              <span
                aria-current="page"
                className="font-heading font-bold uppercase tracking-wider text-primary"
              >
                {activeDescriptor?.label ?? "Ranking"}
              </span>
            </>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            selectFederation(scenario.federationId, {
              navigateTo: "dashboard",
            })
          }
          className="h-8 cursor-pointer gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-primary"
        >
          <LayoutDashboard className="size-3.5 text-primary" aria-hidden="true" />
          <span>Painel da Federação</span>
        </Button>
      </nav>

      {/* Cabeçalho Tático */}
      <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className={cn(
            "h-1 w-full bg-linear-to-r",
            isCup
              ? "from-secondary via-quaternary to-primary/70"
              : "from-primary via-secondary to-quaternary/70",
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -right-14 -top-14 size-64 rounded-full blur-3xl",
            isCup ? "bg-secondary/12" : "bg-primary/10",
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
                      isCup
                        ? "border-secondary/45 bg-secondary/12 text-secondary"
                        : "border-primary/40 bg-primary/12 text-primary",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full motion-safe:animate-pulse",
                        isCup ? "bg-secondary" : "bg-primary",
                      )}
                    />
                    <span>{statusBadgeLabel}</span>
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
                  {titlePrefix}{" "}
                  <span
                    className={cn(
                      isCup
                        ? "text-secondary drop-shadow-[0_0_8px_color-mix(in_srgb,var(--secondary)_50%,transparent)]"
                        : "text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]",
                    )}
                  >
                    {titleHighlight}
                  </span>
                </h1>

                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {subtitle}
                </p>
              </div>
            </div>

            {/* Botão principal de alternância de Competições (Ligas/Divisões e Copas) */}
            <StandingsCompetitionSwitcher
              competitions={competitions}
              activeCompetition={activeCompetition}
              onSelectCompetition={onSelectCompetition}
            />
          </div>

          {/* Atalhos rápidos em 1 clique entre Ligas e Copas da federação */}
          {competitions.length > 1 && (
            <div
              role="group"
              aria-label="Atalhos rápidos de competições da federação"
              className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3.5"
            >
              <span className="mr-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Competições:
              </span>
              {competitions.map((comp) => {
                const isSelected = comp.id === activeCompetition.id;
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

          {/* Barra de Botões de Navegação entre Classificações (Tabela/Chaves, Artilharia, Assistências, Luva de Ouro, MVP, Disciplina) */}
          <nav
            aria-label="Navegação entre classificações da temporada"
            className="border-t border-border/70 pt-4"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Classificações &amp; Estatísticas — {activeCompetition.name}
              </span>
              <span className="hidden font-sans text-[11px] text-muted-foreground sm:inline">
                {activeDescriptor?.description}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-6">
              {STANDINGS_NAV_DESCRIPTORS.map((item) => {
                const Icon =
                  item.key === "table" && isCup ? Swords : RANKING_ICONS[item.key];
                const isActive = activeSection === item.key;
                const styles = RANKING_ACCENT_STYLES[item.key];

                return (
                  <Link
                    key={item.key}
                    href={buildRankingHref(item.key)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? styles.active
                        : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                    )}
                  >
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
                          isActive ? "text-foreground" : "text-foreground/90",
                        )}
                      >
                        {item.key === "table" && isCup
                          ? "Copa & Chaves"
                          : item.shortLabel}
                      </p>
                      <p className="truncate font-sans text-[10px] text-muted-foreground">
                        {item.key === "table"
                          ? isCup
                            ? activeCompetition.cup.cupFormat === "knockout"
                              ? "Chaveamento"
                              : activeCompetition.cup.cupFormat ===
                                  "league_knockout"
                                ? "Liga & Chaves"
                                : "Grupos & Chaves"
                            : "Clubes & Zonas"
                          : item.key === "scorers"
                            ? "Gols"
                            : item.key === "assists"
                              ? "Passes p/ Gol"
                              : item.key === "goalkeepers"
                                ? "Clean Sheets"
                                : item.key === "ratings"
                                  ? "Nota PES 6"
                                  : "Cartões"}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      </header>
    </div>
  );
}
