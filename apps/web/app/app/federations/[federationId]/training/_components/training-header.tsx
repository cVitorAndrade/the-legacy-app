"use client";

import { useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  FastForward,
  Gamepad2,
  Gauge,
  LayoutDashboard,
  MapPin,
  SlidersHorizontal,
  Sparkles,
  Users,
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
import {
  TRAINING_MULTIPLIER_LABELS,
  TRAINING_PROGRESS_LABELS,
} from "../../../new/market/_components/operations-types";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import {
  getEffectiveMaxSlots,
  TRAINING_VIEW_DESCRIPTORS,
  type FederationTrainingPolicy,
  type TrainingKpiSummary,
  type TrainingViewTab,
} from "./training-engine";

const TAB_ICONS: Record<TrainingViewTab, LucideIcon> = {
  pitch: MapPin,
  board: ClipboardList,
};

interface TrainingHeaderProps {
  scenario: FederationOnboardingScenario;
  activeClub: OnboardingClub | null;
  policy: FederationTrainingPolicy;
  kpiSummary: TrainingKpiSummary | null;
  currentCycleNumber: number | null;
  activeTab: TrainingViewTab;
  onSelectTab: (tab: TrainingViewTab) => void;
  isMemberOfFederation: boolean;
  isDraftLocked: boolean;
  canManageTraining: boolean;
  onAdvanceCycle: () => void;
}

export function TrainingHeader({
  scenario,
  activeClub,
  policy,
  kpiSummary,
  currentCycleNumber,
  activeTab,
  onSelectTab,
  isMemberOfFederation,
  isDraftLocked,
  canManageTraining,
  onAdvanceCycle,
}: TrainingHeaderProps) {
  const { selectFederation } = useActiveFederation();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const safeAvatarUrl = getSafeImageUrl(
    activeClub?.logoUrl || scenario.logo,
  );
  const avatarFallback = activeClub
    ? activeClub.abbreviation
    : getFederationInitials(scenario.federationName);

  const cycleNoun =
    policy.progressBy === "calendar_week" ? "Semana" : "Rodada";

  const scopeLabel =
    policy.allowStats && policy.allowSpecialSkills
      ? "Stats + 23 ★ Estrelas"
      : policy.allowStats
        ? "Somente Stats"
        : policy.allowSpecialSkills
          ? "23 ★ Estrelas"
          : "Bloqueado";

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = TRAINING_VIEW_DESCRIPTORS.length;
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
      const target = TRAINING_VIEW_DESCRIPTORS[nextIndex];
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
            Centro de Treinos
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={`/app/federations/${scenario.federationId}/matches`}>
              <CalendarDays
                className="size-3.5 text-secondary"
                aria-hidden="true"
              />
              <span>Jogos</span>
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

      {/* Cabeçalho do Centro de Treinamento */}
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
                        : !policy.trainingEnabled
                          ? "border-tertiary/45 bg-tertiary/12 text-tertiary"
                          : "border-primary/40 bg-primary/12 text-primary",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full motion-safe:animate-pulse",
                        isDraftLocked
                          ? "bg-secondary"
                          : !policy.trainingEnabled
                            ? "bg-tertiary"
                            : "bg-primary",
                      )}
                    />
                    <span>
                      {isDraftLocked
                        ? "Pré-Temporada • Draft Pendente"
                        : !policy.trainingEnabled
                          ? "Treinos Desativados"
                          : currentCycleNumber
                            ? `CT Ativo • ${cycleNoun} ${currentCycleNumber}`
                            : "CT Ativo"}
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
                  Centro de{" "}
                  <span className="text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]">
                    Treinos
                  </span>
                </h1>

                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {activeClub ? (
                    <>
                      Comande as estações de treino em campo do{" "}
                      <strong className="text-foreground">
                        {activeClub.name}
                      </strong>{" "}
                      para evoluir atributos PES 6 e desbloquear estrelas
                      especiais durante a temporada.
                    </>
                  ) : (
                    <>
                      Centro de treinamento oficial de{" "}
                      <strong className="text-foreground">
                        {scenario.federationName}
                      </strong>{" "}
                      para evolução de elenco e estrelas PES 6.
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Pílulas de Regulamento de Treino da Federação */}
            <div className="flex shrink-0 flex-wrap gap-1.5 lg:max-w-sm lg:justify-end">
              <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-foreground">
                <CalendarDays
                  className="size-3 text-primary"
                  aria-hidden="true"
                />
                <span>{TRAINING_PROGRESS_LABELS[policy.progressBy]}</span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                <Gauge className="size-3 text-secondary" aria-hidden="true" />
                <span>
                  Duração {TRAINING_MULTIPLIER_LABELS[policy.durationMultiplier]}
                </span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-muted-foreground">
                <SlidersHorizontal
                  className="size-3 text-quaternary"
                  aria-hidden="true"
                />
                <span>{scopeLabel}</span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                <Users className="size-3 text-primary" aria-hidden="true" />
                <span>
                  {policy.clubSlotLimit === null
                    ? "Até 6 estações"
                    : (() => {
                        const effectiveSlots = getEffectiveMaxSlots(policy);
                        return `${effectiveSlots} ${effectiveSlots === 1 ? "vaga/clube" : "vagas/clube"}`;
                      })()}
                </span>
              </span>
            </div>
          </div>

          {/* Barra de Visões + Simulador de Fechamento de Ciclo */}
          {!isDraftLocked && policy.trainingEnabled && activeClub && (
            <div className="flex flex-col gap-3 border-t border-border/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="tablist"
                aria-label="Visões do Centro de Treinos"
                className="flex flex-wrap items-center gap-2"
              >
                {TRAINING_VIEW_DESCRIPTORS.map((item, idx) => {
                  const Icon = TAB_ICONS[item.key];
                  const isActive = activeTab === item.key;
                  const count =
                    item.key === "pitch"
                      ? (kpiSummary?.activeSessionsCount ?? 0)
                      : (kpiSummary?.completedSeasonCount ?? 0);

                  return (
                    <button
                      key={item.key}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`training-tab-${item.key}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`training-tabpanel-${item.key}`}
                      tabIndex={isActive ? 0 : -1}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      onClick={() => onSelectTab(item.key)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? item.key === "pitch"
                            ? "border-primary/65 bg-primary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                            : "border-secondary/65 bg-secondary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--secondary)_18%,transparent)]"
                          : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4",
                          isActive
                            ? item.key === "pitch"
                              ? "text-primary"
                              : "text-secondary"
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
                            ? item.key === "pitch"
                              ? "border-primary/45 bg-primary/18 text-primary"
                              : "border-secondary/45 bg-secondary/18 text-secondary"
                            : "border-border/80 bg-card text-muted-foreground",
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {canManageTraining && (
                <div className="flex flex-wrap items-center gap-2">
                  {kpiSummary && kpiSummary.totalStatPointsGained > 0 && (
                    <span className="hidden items-center gap-1 rounded-md border border-quaternary/40 bg-quaternary/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-quaternary tabular-nums md:inline-flex">
                      <Sparkles className="size-3" aria-hidden="true" />
                      <span>
                        +{kpiSummary.totalStatPointsGained} pts na temporada
                      </span>
                    </span>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onAdvanceCycle}
                    className="h-9 cursor-pointer gap-1.5 border-secondary/50 bg-secondary/12 px-3.5 font-heading text-[10px] font-black uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
                  >
                    <FastForward className="size-3.5" aria-hidden="true" />
                    <span>Simular +1 {cycleNoun}</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
