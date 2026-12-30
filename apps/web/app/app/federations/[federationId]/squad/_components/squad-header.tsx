"use client";

import { useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  ClipboardList,
  Dumbbell,
  Eye,
  FileSpreadsheet,
  Gavel,
  LayoutDashboard,
  Loader2,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type { GetClubSquadApiResponse } from "../../../../../../types/squad";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  formatOverallDecimal,
  formatSquadCurrency,
  SQUAD_VIEW_DESCRIPTORS,
  type SquadGamePlanUi,
  type SquadKpiSummary,
  type SquadViewTab,
} from "./squad-engine";

const TAB_ICONS: Record<SquadViewTab, LucideIcon> = {
  tactics: ClipboardList,
  roster: FileSpreadsheet,
  strategy: SlidersHorizontal,
};

interface SquadHeaderProps {
  apiData: GetClubSquadApiResponse;
  activePlan: SquadGamePlanUi | null;
  primaryPlanFormationId: string | null;
  kpiSummary: SquadKpiSummary | null;
  activeTab: SquadViewTab;
  showTabs: boolean;
  onSelectTab: (tab: SquadViewTab) => void;
  onSelectClub: (clubId: string) => void;
  onSelectSeason: (seasonId: string) => void;
  canManageSquad: boolean;
  isSaving: boolean;
  isLoading: boolean;
}

export function SquadHeader({
  apiData,
  activePlan,
  primaryPlanFormationId,
  kpiSummary,
  activeTab,
  showTabs,
  onSelectTab,
  onSelectClub,
  onSelectSeason,
  canManageSquad,
  isSaving,
  isLoading,
}: SquadHeaderProps) {
  const { selectFederation } = useActiveFederation();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { federation, season, seasons, club, clubs } = apiData;
  const safeAvatarUrl = getSafeImageUrl(club.logoUrl ?? undefined);
  const avatarFallback = club.abbreviation.slice(0, 3).toUpperCase();

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = SQUAD_VIEW_DESCRIPTORS.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % total;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + total) % total;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = total - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const target = SQUAD_VIEW_DESCRIPTORS[nextIndex];
      if (target) {
        onSelectTab(target.key);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  const primaryFormationLabel =
    primaryPlanFormationId === "custom"
      ? "Personalizada"
      : primaryPlanFormationId;

  const statusBadgeText = isSaving
    ? "Salvando no PES 6..."
    : isLoading
      ? "Atualizando elenco..."
      : season.isLiveDraftPending
        ? "Pré-Temporada • Draft Pendente"
        : !canManageSquad
          ? season.isReadOnly
            ? "Histórico • Somente Leitura"
            : "Inspeção • Somente Leitura"
          : activePlan
            ? activePlan.id === "plan_a"
              ? `Plano A (Principal) • ${primaryFormationLabel ?? "4-4-2 A"}`
              : `Editando ${activePlan.shortLabel} • Principal: ${primaryFormationLabel ?? "4-4-2 A"}`
            : "Elenco em Preparação";

  return (
    <div className="flex flex-col gap-4">
      {/* Breadcrumb + atalhos */}
      <nav
        aria-label="Navegação da federação"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link
            href="/app/my-federations"
            className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Minhas Federações</span>
          </Link>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() =>
              selectFederation(federation.id, { navigateTo: "dashboard" })
            }
            className="cursor-pointer font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {federation.name}
          </button>
          <span aria-hidden="true">/</span>
          <span
            aria-current="page"
            className="font-heading font-bold uppercase tracking-wider text-primary"
          >
            Central de Elenco
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Regra: A16-13 / A15-15 — propaga ?club= ao navegar para /finances */}
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:bg-card hover:text-primary"
          >
            <Link
              href={`/app/federations/${federation.id}/finances?club=${encodeURIComponent(club.id)}`}
            >
              <Wallet className="size-3.5 text-quaternary" aria-hidden="true" />
              <span>Finanças</span>
            </Link>
          </Button>
          {/* Regra: A16-07 — reflete estado real de trainingEnabled */}
          {season.trainingEnabled ? (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:bg-card hover:text-primary"
            >
              <Link href={`/app/federations/${federation.id}/training`}>
                <Dumbbell className="size-3.5 text-primary" aria-hidden="true" />
                <span>Treinos</span>
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              title="Treinos & Evolução estão desativados nesta federação."
              className="h-8 gap-1.5 border-border/60 bg-bento-card/60 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              <Dumbbell className="size-3.5" aria-hidden="true" />
              <span>Treinos (Off)</span>
            </Button>
          )}
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={`/app/federations/${federation.id}/market`}>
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
              <Avatar
                className="size-14 shrink-0 rounded-xl border bg-card shadow-lg sm:size-16"
                style={{ borderColor: club.primaryColor }}
              >
                {safeAvatarUrl && (
                  <AvatarImage
                    src={safeAvatarUrl}
                    alt={`Escudo de ${club.name}`}
                    className="object-contain p-1.5"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/14 font-heading text-base font-black uppercase text-foreground">
                  {avatarFallback}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest tabular-nums",
                      season.isLiveDraftPending
                        ? "border-secondary/45 bg-secondary/12 text-secondary"
                        : !canManageSquad
                          ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                          : "border-primary/40 bg-primary/12 text-primary",
                    )}
                  >
                    {isSaving || isLoading ? (
                      <Loader2
                        className="size-3 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    ) : !canManageSquad && !season.isLiveDraftPending ? (
                      <Eye className="size-3" aria-hidden="true" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 rounded-full motion-safe:animate-pulse",
                          season.isLiveDraftPending
                            ? "bg-secondary"
                            : "bg-primary",
                        )}
                      />
                    )}
                    <span>{statusBadgeText}</span>
                  </span>

                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                    {club.divisionName}
                  </span>

                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-mono text-[10px] font-bold text-muted-foreground">
                    {club.managerName
                      ? `Téc. ${club.managerName}`
                      : "Clube sem técnico"}
                  </span>
                </div>

                <h1 className="truncate font-heading text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                  {club.name}
                </h1>

                <p className="font-sans text-xs text-muted-foreground">
                  {federation.name} • {season.name} • Layout 364B PES 6 pronto
                  para exportação `.opt`.
                </p>
              </div>
            </div>

            {/* Seletores de Clube e Temporada + KPIs compactos */}
            <div className="flex flex-col items-stretch gap-3 lg:items-end">
              <div className="flex flex-wrap items-center gap-2">
                {clubs.length > 1 && (
                  <Select value={club.id} onValueChange={onSelectClub}>
                    <SelectTrigger
                      aria-label="Selecionar clube para visualizar elenco"
                      className="h-9 min-w-[200px] border-border/85 bg-card text-xs font-semibold"
                    >
                      <Shield
                        className="mr-1.5 size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <SelectValue placeholder="Clube..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-72 border-border/85 bg-popover text-popover-foreground">
                      {clubs.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.isMine ? "★ " : ""}
                          {c.name} ({c.abbreviation}) — {c.divisionName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {seasons.length > 1 && (
                  <Select value={season.id} onValueChange={onSelectSeason}>
                    <SelectTrigger
                      aria-label="Selecionar temporada"
                      className="h-9 min-w-[155px] border-border/85 bg-card text-xs font-semibold"
                    >
                      <Calendar
                        className="mr-1.5 size-3.5 text-secondary"
                        aria-hidden="true"
                      />
                      <SelectValue placeholder="Temporada..." />
                    </SelectTrigger>
                    <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                      {seasons.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          T{s.number} · {s.name}
                          {s.status === "finished" ? " (Encerrada)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {kpiSummary && (
                <div className="grid grid-cols-3 gap-2">
                  {/* Regra: SQD-OVR-01, T01-07, A16-15 — "XI Titular" com 1 casa decimal sobre o OVR natural do Plano A */}
                  <div
                    className="rounded-xl border border-border/80 bg-background/70 px-3 py-2 text-center"
                    title="Média de OVR natural dos 11 titulares reais do Plano A (Normal)"
                  >
                    <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                      XI Titular
                    </span>
                    <span className="font-heading text-lg font-black tabular-nums text-primary">
                      {kpiSummary.filledStartersCount > 0
                        ? formatOverallDecimal(kpiSummary.startingOverall)
                        : "—"}
                    </span>
                  </div>
                  <div className="rounded-xl border border-border/80 bg-background/70 px-3 py-2 text-center">
                    <span className="inline-flex items-center justify-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                      <Users className="size-2.5" aria-hidden="true" />
                      <span>Elenco</span>
                    </span>
                    <span className="block font-heading text-lg font-black tabular-nums text-foreground">
                      {kpiSummary.totalPlayersCount}
                      <span className="text-xs font-semibold text-muted-foreground">
                        /{apiData.summary.maxRosterSize}
                      </span>
                    </span>
                  </div>
                  <div className="rounded-xl border border-border/80 bg-background/70 px-3 py-2 text-center">
                    <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                      Folha/Rod.
                    </span>
                    <span className="font-mono text-xs font-black tabular-nums text-quaternary">
                      {season.salariesEnabled
                        ? formatSquadCurrency(
                            kpiSummary.totalSalary,
                            federation.currencySymbol,
                          )
                        : "Isento"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Abas acessíveis (renderizadas apenas quando há tabpanel ativo) */}
          {showTabs && (
            <div
              role="tablist"
              aria-label="Seções da Central de Elenco"
              className="grid grid-cols-1 gap-2 border-t border-border/75 pt-4 sm:grid-cols-3"
            >
              {SQUAD_VIEW_DESCRIPTORS.map((tab, index) => {
                const Icon = TAB_ICONS[tab.key];
                const isSelected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`squad-tab-${tab.key}`}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    aria-controls={`squad-tabpanel-${tab.key}`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => onSelectTab(tab.key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary/60 bg-primary/12 text-foreground shadow-sm"
                        : "border-border/70 bg-background/55 text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg border",
                        isSelected
                          ? "border-primary/45 bg-primary/15 text-primary"
                          : "border-border/75 bg-card text-muted-foreground",
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-heading text-xs font-black uppercase tracking-wider text-foreground">
                        {tab.label}
                      </p>
                      <p className="truncate font-sans text-[11px] text-muted-foreground">
                        {tab.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
