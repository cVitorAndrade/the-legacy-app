"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Crosshair,
  Filter,
  Hand,
  Loader2,
  Lock,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Swords,
  Users,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@repo/ui/components/ui/card";
import { Button } from "@repo/ui/components/ui/button";
import { Skeleton } from "@repo/ui/components/ui/skeleton";
import { cn } from "@repo/ui/lib/utils";
import {
  ValidationAlertCard,
  type ValidationAlertAction,
} from "../../../../../../components/validation-alert-card";
import { getRating } from "../../../../../../lib/utils";
import type { PlayerRating, PositionCategory } from "../../../../../../types/players";
import {
  type DraftSectionId,
  type DraftSetupValidationSummary,
  type PositionValidationRow,
} from "./draft-setup-validation";
import { scrollToDraftSection } from "./use-draft-setup-wizard";
import {
  MIN_CLUBS_REQUIRED,
  type PositionFilterCategory,
} from "./draft-setup-types";

interface RealTimeValidationProps {
  validation: DraftSetupValidationSummary;
  isLoadingSnapshot?: boolean;
  snapshotLoadError?: string | null;
  activePositionFilter: PositionFilterCategory;
  activeOverallRangeFilter: [number | undefined, number | undefined] | null;
  onFilterByPosition: (category: PositionFilterCategory) => void;
  onFilterByOverallRange: (range: [number, number]) => void;
  onFilterByCombined?: (
    category?: PositionFilterCategory,
    range?: [number, number] | null,
  ) => void;
  onContinue: () => void;
}

const POSITION_THEME: Record<
  PositionCategory,
  {
    icon: typeof Hand;
    accentBar: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    progressBar: string;
    hoverBorder: string;
  }
> = {
  GK: {
    icon: Hand,
    accentBar: "bg-pos-goalkeeper",
    badgeBg: "bg-pos-goalkeeper/15",
    badgeText: "text-pos-goalkeeper",
    badgeBorder: "border-pos-goalkeeper/40",
    progressBar: "bg-pos-goalkeeper",
    hoverBorder: "hover:border-pos-goalkeeper/50",
  },
  DEF: {
    icon: Shield,
    accentBar: "bg-pos-defender",
    badgeBg: "bg-pos-defender/15",
    badgeText: "text-pos-defender",
    badgeBorder: "border-pos-defender/40",
    progressBar: "bg-pos-defender",
    hoverBorder: "hover:border-pos-defender/50",
  },
  MID: {
    icon: Crosshair,
    accentBar: "bg-pos-midfielder",
    badgeBg: "bg-pos-midfielder/15",
    badgeText: "text-pos-midfielder",
    badgeBorder: "border-pos-midfielder/40",
    progressBar: "bg-pos-midfielder",
    hoverBorder: "hover:border-pos-midfielder/50",
  },
  FWD: {
    icon: Swords,
    accentBar: "bg-pos-forward",
    badgeBg: "bg-pos-forward/15",
    badgeText: "text-pos-forward",
    badgeBorder: "border-pos-forward/40",
    progressBar: "bg-pos-forward",
    hoverBorder: "hover:border-pos-forward/50",
  },
};

const OVERALL_TIER_BAR: Record<
  PlayerRating,
  { text: string; bar: string; border: string }
> = {
  elite: {
    text: "text-rating-elite",
    bar: "bg-rating-elite",
    border: "border-l-rating-elite",
  },
  great: {
    text: "text-rating-great",
    bar: "bg-rating-great",
    border: "border-l-rating-great",
  },
  good: {
    text: "text-rating-good",
    bar: "bg-rating-good",
    border: "border-l-rating-good",
  },
  common: {
    text: "text-rating-common",
    bar: "bg-rating-common",
    border: "border-l-rating-common",
  },
};

interface PositionRuleCardProps {
  row: PositionValidationRow;
  clubsCount: number;
  isFiltered: boolean;
  onClick: () => void;
}

function PositionRuleCard({
  row,
  clubsCount,
  isFiltered,
  onClick,
}: PositionRuleCardProps) {
  const theme = POSITION_THEME[row.category];
  const Icon = theme.icon;
  const isAwaiting = row.status === "awaiting_clubs";
  const isShortage = row.status === "shortage";
  const isExact = row.status === "exact";

  const statusLabel = isAwaiting
    ? "Aguardando clubes"
    : isShortage
      ? `Faltam ${row.missing}`
      : isExact
        ? "No limite"
        : `+${row.surplus} sobra`;

  return (
    <button
      type="button"
      aria-pressed={isFiltered}
      onClick={onClick}
      aria-label={
        isAwaiting
          ? `${row.label}: ${row.available} disponíveis na base (selecione ao menos 2 clubes para calcular a cota). Clique para filtrar ${row.shortLabel}.`
          : `${row.label}: ${row.available} de ${row.required} necessários (${statusLabel}). Clique para filtrar ${row.shortLabel} na base de jogadores.`
      }
      className={cn(
        "w-full text-left relative overflow-hidden rounded-lg border p-3 transition-colors motion-reduce:transition-none cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isShortage
          ? "bg-destructive/5 border-destructive/45 hover:bg-destructive/10"
          : isFiltered
            ? "bg-card border-primary/50"
            : cn("bg-card/50 border-border/70 hover:bg-card", theme.hoverBorder),
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0 top-0 bottom-0 w-1",
          isShortage
            ? "bg-destructive"
            : isAwaiting
              ? "bg-muted-foreground/50"
              : theme.accentBar,
        )}
      />

      <span className="flex items-start justify-between gap-2 pl-2">
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className={cn(
              "size-8 rounded-md border flex items-center justify-center shrink-0",
              isShortage
                ? "bg-destructive/15 border-destructive/40 text-destructive"
                : cn(theme.badgeBg, theme.badgeBorder, theme.badgeText),
            )}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
          </span>

          <span className="flex flex-col min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="font-heading font-bold text-xs uppercase tracking-wider text-foreground truncate">
                {row.label}
              </span>
              <span
                className={cn(
                  "font-mono text-[9px] font-bold px-1 py-0.5 rounded-sm border leading-none",
                  isShortage
                    ? "bg-destructive/10 border-destructive/30 text-destructive"
                    : cn(theme.badgeBg, theme.badgeBorder, theme.badgeText),
                )}
              >
                {row.shortLabel}
              </span>
            </span>

            <span className="font-mono text-[10px] text-muted-foreground tabular-nums mt-0.5">
              {isAwaiting
                ? `${row.perClub}/clube • aguarda clubes`
                : `${row.perClub}/clube × ${clubsCount}`}
            </span>
          </span>
        </span>

        <span className="flex flex-col items-end shrink-0 tabular-nums">
          <span className="font-heading font-black text-base leading-none text-foreground">
            <span className={isShortage ? "text-destructive" : "text-foreground"}>
              {row.available}
            </span>
            <span className="text-xs font-bold text-muted-foreground">
              {isAwaiting ? " disp." : ` / ${row.required}`}
            </span>
          </span>

          <span
            className={cn(
              "mt-1 inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider",
              isAwaiting
                ? "bg-muted text-muted-foreground"
                : isShortage
                  ? "bg-destructive/15 text-destructive"
                  : isExact
                    ? "bg-quaternary/15 text-quaternary"
                    : "bg-primary/10 text-primary",
            )}
          >
            {isAwaiting ? (
              <Clock className="w-2.5 h-2.5" aria-hidden="true" />
            ) : isShortage ? (
              <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
            )}
            {statusLabel}
          </span>
        </span>
      </span>

      <span className="mt-2.5 pl-2 flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-1.5 flex-1 rounded-full bg-muted/60 overflow-hidden"
        >
          <span
            className={cn(
              "block h-full rounded-full transition-all motion-reduce:transition-none duration-300",
              isAwaiting
                ? "bg-muted-foreground/40"
                : isShortage
                  ? "bg-destructive"
                  : theme.progressBar,
            )}
            style={{ width: `${row.coveragePct}%` }}
          />
        </span>

        <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums w-8 text-right">
          {isAwaiting ? "—" : `${row.coveragePct}%`}
        </span>

        <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-muted-foreground group-hover:text-primary transition-colors">
          <Filter className="w-2.5 h-2.5" aria-hidden="true" />
          <span className="sr-only">Filtrar</span>
        </span>
      </span>
    </button>
  );
}

export function RealTimeValidation({
  validation,
  isLoadingSnapshot = false,
  snapshotLoadError = null,
  activePositionFilter,
  activeOverallRangeFilter,
  onFilterByPosition,
  onFilterByOverallRange,
  onFilterByCombined,
  onContinue,
}: RealTimeValidationProps) {
  const {
    clubsCount,
    totalPlayersPerClub,
    requiredTotalForDraft,
    totalSelectedPlayers,
    positionRows,
    overallRows,
    totalOverallSlotsPerClub,
    freeOverallSlotsPerClub,
    overallSlotsOverflow,
    blockingErrorsCount,
    isValid,
    checklist,
  } = validation;

  const hasMinClubs = clubsCount >= MIN_CLUBS_REQUIRED;
  const isPoolCapacityReady =
    hasMinClubs && totalSelectedPlayers >= requiredTotalForDraft;
  const satisfiedPositionsCount = positionRows.filter(
    (row) => row.status === "healthy" || row.status === "exact",
  ).length;
  const canContinue = isValid && !isLoadingSnapshot && !snapshotLoadError;

  // Regra: A04-12 — repassa filtros de posição e OVR tanto em ações primárias quanto secundárias
  const handleSectionJump = (
    sectionId: DraftSectionId,
    posFilter?: PositionCategory,
    ovrRange?: [number, number],
  ) => {
    if (sectionId === "step1-player-selector") {
      if (posFilter && ovrRange && onFilterByCombined) {
        onFilterByCombined(posFilter, ovrRange);
        return;
      }
      if (posFilter) {
        onFilterByPosition(posFilter);
        return;
      }
      if (ovrRange) {
        onFilterByOverallRange(ovrRange);
        return;
      }
    }
    scrollToDraftSection(sectionId);
  };

  return (
    // Regra: A04-15 — desconta altura do AppHeaderHud no sticky desktop
    <aside
      aria-label="Validação em tempo real do plantel e regras"
      className="w-full xl:h-[calc(100dvh-5rem)] flex flex-col shrink-0 xl:sticky xl:top-16"
    >
      <Card className="w-full h-full flex flex-col shrink-0 overflow-hidden bg-bento-card border border-border shadow-2xl rounded-xl">
        <CardHeader className="border-b border-border/50 bg-card/30 p-4 flex flex-col gap-5 shrink-0">
          <div className="flex justify-between items-center gap-2">
            <div>
              <h2 className="font-heading font-black text-xl tracking-tight uppercase text-foreground leading-none">
                Validação do Plantel
              </h2>
              <p
                aria-live="polite"
                className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground tabular-nums"
              >
                {totalPlayersPerClub} atletas/clube •{" "}
                {isLoadingSnapshot
                  ? "Carregando Option File..."
                  : canContinue
                    ? "Base apta ao draft"
                    : `${blockingErrorsCount} ${blockingErrorsCount === 1 ? "pendência" : "pendências"}`}
              </p>
            </div>
            {isLoadingSnapshot ? (
              <Loader2
                aria-hidden="true"
                className="w-6 h-6 text-primary motion-safe:animate-spin shrink-0"
              />
            ) : (
              <ShieldCheck
                aria-hidden="true"
                className={cn(
                  "w-6 h-6 transition-colors shrink-0",
                  canContinue ? "text-primary" : "text-destructive",
                )}
              />
            )}
          </div>

          <div className="grid grid-cols-3 bg-card border border-border rounded-md overflow-hidden text-center divide-x divide-border shadow-sm tabular-nums">
            <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
              <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1 mb-0.5">
                <Shield className="w-3 h-3" aria-hidden="true" />
                Clubes
              </div>
              <div
                className={cn(
                  "text-lg font-heading font-bold",
                  isLoadingSnapshot
                    ? "text-muted-foreground"
                    : hasMinClubs
                      ? "text-foreground"
                      : "text-destructive",
                )}
              >
                {isLoadingSnapshot ? "—" : clubsCount}
              </div>
            </div>

            <div className="px-2 py-2 bg-background/50 flex flex-col items-center justify-center">
              <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
                Mínimo Draft
              </div>
              <div className="text-lg font-heading font-bold text-foreground">
                {isLoadingSnapshot || !hasMinClubs
                  ? "—"
                  : requiredTotalForDraft}
              </div>
            </div>

            <div
              className={cn(
                "px-2 py-2 flex flex-col items-center justify-center border-b-2 transition-colors",
                isLoadingSnapshot || !hasMinClubs
                  ? "border-border bg-background/50"
                  : isPoolCapacityReady
                    ? "border-primary bg-primary/5"
                    : "border-destructive bg-destructive/5",
              )}
            >
              <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
                Na Pool
              </div>
              <div
                className={cn(
                  "text-lg font-heading font-bold transition-colors",
                  isLoadingSnapshot
                    ? "text-muted-foreground"
                    : !hasMinClubs
                      ? "text-foreground"
                      : isPoolCapacityReady
                        ? "text-primary"
                        : "text-destructive",
                )}
              >
                {isLoadingSnapshot ? "—" : totalSelectedPlayers}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 overflow-y-auto p-4 space-y-7 scrollbar-thin">
          {isLoadingSnapshot ? (
            <div
              role="status"
              aria-live="polite"
              aria-busy="true"
              className="space-y-6"
            >
              <span className="sr-only">
                Carregando validações do Option File...
              </span>
              <div className="space-y-2.5">
                <Skeleton className="h-4 w-36 bg-muted/60" />
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton
                    key={`pos-skel-${index}`}
                    className="h-16 w-full rounded-lg bg-muted/45"
                  />
                ))}
              </div>
              <div className="space-y-2.5">
                <Skeleton className="h-4 w-32 bg-muted/60" />
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton
                    key={`ovr-skel-${index}`}
                    className="h-12 w-full rounded-md bg-muted/45"
                  />
                ))}
              </div>
              <div className="space-y-2.5">
                <Skeleton className="h-4 w-40 bg-muted/60" />
                <Skeleton className="h-20 w-full rounded-lg bg-muted/45" />
              </div>
            </div>
          ) : (
            <>
              {/* Regras de Posição */}
          <section className="space-y-3" aria-labelledby="sidebar-pos-heading">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="sidebar-pos-heading"
                className="font-heading font-semibold text-sm uppercase tracking-widest flex items-center gap-2 text-muted-foreground"
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shadow-sm bg-quaternary"
                />
                Regras de Posição
              </h3>
              <span
                className={cn(
                  "font-mono text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm tabular-nums",
                  !hasMinClubs
                    ? "bg-muted text-muted-foreground"
                    : satisfiedPositionsCount === positionRows.length
                      ? "bg-primary/10 text-primary"
                      : "bg-destructive/15 text-destructive",
                )}
              >
                {!hasMinClubs
                  ? "Aguardando"
                  : `${satisfiedPositionsCount}/${positionRows.length} OK`}
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground leading-snug">
              {hasMinClubs
                ? "Clique em uma linha para filtrar a base de jogadores por setor."
                : "Selecione ao menos 2 clubes para calcular as cotas por setor."}
            </p>

            <div className="space-y-2">
              {positionRows.map((row) => (
                <PositionRuleCard
                  key={row.category}
                  row={row}
                  clubsCount={clubsCount}
                  isFiltered={activePositionFilter === row.category}
                  onClick={() => onFilterByPosition(row.category)}
                />
              ))}
            </div>
          </section>

          {/* Cobertura por Overall */}
          <section className="space-y-3" aria-labelledby="sidebar-ovr-heading">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="sidebar-ovr-heading"
                className="font-heading font-semibold text-sm uppercase tracking-widest flex items-center gap-2 text-muted-foreground"
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shadow-sm bg-rating-elite"
                />
                Faixas de Overall
              </h3>
              <span
                className={cn(
                  "font-mono text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm tabular-nums",
                  overallSlotsOverflow > 0
                    ? "bg-destructive/15 text-destructive"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {totalOverallSlotsPerClub}/{totalPlayersPerClub} cotas
                {freeOverallSlotsPerClub > 0 &&
                  ` • ${freeOverallSlotsPerClub} livres`}
              </span>
            </div>

            {overallRows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border/70 bg-card/30 p-3 text-xs text-muted-foreground flex items-center justify-between gap-2">
                <span>Sem restrições de Overall definidas (sorteio livre).</span>
                <button
                  type="button"
                  onClick={() => scrollToDraftSection("step1-overall-rules")}
                  className="font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:underline shrink-0 cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Configurar
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {overallRows.map((row) => {
                  const tier = getRating(row.rule.range.min);
                  const tierStyle = OVERALL_TIER_BAR[tier];
                  const isRangeFiltered =
                    activeOverallRangeFilter?.[0] === row.rule.range.min &&
                    activeOverallRangeFilter?.[1] === row.rule.range.max;
                  const hasStructuralError =
                    row.hasOverlap || row.isInvalidRange || row.hasDuplicateId;
                  const showError =
                    hasStructuralError || (!row.isAwaitingClubs && !row.isValid);

                  return (
                    <button
                      key={row.rule.id}
                      type="button"
                      aria-pressed={isRangeFiltered}
                      onClick={() =>
                        onFilterByOverallRange([
                          row.rule.range.min,
                          row.rule.range.max,
                        ])
                      }
                      aria-label={
                        row.isAwaitingClubs
                          ? `Faixa OVR ${row.rule.range.min} a ${row.rule.range.max}: ${row.available} disponíveis (aguardando clubes). Filtrar base por essa faixa.`
                          : `Faixa OVR ${row.rule.range.min} a ${row.rule.range.max}: ${row.available} de ${row.required} disponíveis. Filtrar base por essa faixa.`
                      }
                      className={cn(
                        "w-full text-left rounded-md border border-l-2 p-2.5 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        showError
                          ? "bg-destructive/5 border-destructive/40 border-l-destructive hover:bg-destructive/10"
                          : isRangeFiltered
                            ? cn("bg-card border-primary/50", tierStyle.border)
                            : cn(
                                "bg-card/45 border-border/60 hover:bg-card",
                                tierStyle.border,
                              ),
                      )}
                    >
                      <span className="flex items-center justify-between gap-2 tabular-nums">
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              "font-heading font-black text-xs uppercase tracking-wider",
                              showError ? "text-destructive" : tierStyle.text,
                            )}
                          >
                            OVR {row.rule.range.min}–{row.rule.range.max}
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            mín. {row.rule.quantity}/clube
                          </span>
                          {row.hasOverlap && (
                            <span className="font-mono text-[9px] font-bold uppercase px-1 py-0.5 rounded-sm bg-destructive/15 text-destructive">
                              Sobrepõe
                            </span>
                          )}
                        </span>

                        <span className="font-mono text-xs font-bold shrink-0">
                          <span
                            className={
                              showError ? "text-destructive" : "text-foreground"
                            }
                          >
                            {row.available}
                          </span>
                          <span className="text-muted-foreground">
                            {row.isAwaitingClubs ? " disp." : `/${row.required}`}
                          </span>
                        </span>
                      </span>

                      <span className="mt-1.5 flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-1 flex-1 rounded-full bg-muted/60 overflow-hidden"
                        >
                          <span
                            className={cn(
                              "block h-full rounded-full transition-all motion-reduce:transition-none duration-300",
                              row.isAwaitingClubs
                                ? "bg-muted-foreground/40"
                                : showError
                                  ? "bg-destructive"
                                  : tierStyle.bar,
                            )}
                            style={{ width: `${row.coveragePct}%` }}
                          />
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[9px] font-bold uppercase tracking-wider shrink-0",
                            hasStructuralError
                              ? "text-destructive"
                              : row.isAwaitingClubs
                                ? "text-muted-foreground"
                                : row.isValid
                                  ? "text-primary"
                                  : "text-destructive",
                          )}
                        >
                          {hasStructuralError
                            ? row.isInvalidRange
                              ? "Inválida"
                              : row.hasDuplicateId
                                ? "Duplicada"
                                : "Sobreposta"
                            : row.isAwaitingClubs
                              ? "Aguardando"
                              : row.isValid
                                ? `+${row.surplus}`
                                : `Faltam ${row.missing}`}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Checklist de Regras */}
          <section
            className="space-y-3"
            aria-labelledby="sidebar-checklist-heading"
          >
            <h3
              id="sidebar-checklist-heading"
              className="font-heading font-semibold text-sm uppercase tracking-widest flex items-center gap-2 text-muted-foreground"
            >
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shadow-sm bg-secondary"
              />
              Checklist de Regras
            </h3>

            <div className="space-y-3">
              {checklist.map((item) => {
                const actions: ValidationAlertAction[] = [];

                if (item.targetSection && item.actionLabel) {
                  const targetSection = item.targetSection;
                  actions.push({
                    key: `${item.id}-primary`,
                    label: item.actionLabel,
                    onClick: () =>
                      handleSectionJump(
                        targetSection,
                        item.targetPositionFilter,
                        item.targetOverallRange,
                      ),
                  });
                }

                if (item.secondarySection && item.secondaryActionLabel) {
                  const secondarySection = item.secondarySection;
                  actions.push({
                    key: `${item.id}-secondary`,
                    label: item.secondaryActionLabel,
                    onClick: () =>
                      handleSectionJump(
                        secondarySection,
                        item.targetPositionFilter,
                        item.targetOverallRange,
                      ),
                  });
                }

                let customIcon = undefined;
                if (item.id.startsWith("ovr-")) {
                  customIcon = <Star className="w-5 h-5" aria-hidden="true" />;
                } else if (item.id.startsWith("pos-")) {
                  customIcon = <Users className="w-5 h-5" aria-hidden="true" />;
                } else if (item.id.startsWith("squad-")) {
                  customIcon = (
                    <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
                  );
                }

                return (
                  <ValidationAlertCard
                    key={item.id}
                    severity={item.severity}
                    icon={customIcon}
                    title={item.title}
                    description={item.description}
                    actions={actions.length > 0 ? actions : undefined}
                  />
                );
              })}
            </div>
          </section>
            </>
          )}
        </CardContent>

        <div className="bg-card/50 border-t border-border mt-auto shrink-0">
          <CardFooter className="p-5 flex-col bg-transparent z-10 border-none gap-2.5">
            <Button
              type="button"
              disabled={!canContinue}
              onClick={onContinue}
              className={cn(
                "w-full h-12 font-heading font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all motion-reduce:transition-none duration-300",
                canContinue
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_45%,transparent)] cursor-pointer"
                  : "bg-muted text-muted-foreground opacity-60 cursor-not-allowed",
              )}
            >
              {isLoadingSnapshot ? (
                <>
                  <Loader2
                    className="w-4 h-4 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  Carregando Option File...
                </>
              ) : canContinue ? (
                <>
                  Avançar para Competições
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              ) : snapshotLoadError && blockingErrorsCount === 0 ? (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Option File Indisponível
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Corrija {blockingErrorsCount}{" "}
                  {blockingErrorsCount === 1 ? "Pendência" : "Pendências"}
                </>
              )}
            </Button>

            <p className="text-center font-sans font-bold text-[10px] uppercase tracking-widest text-muted-foreground">
              {isLoadingSnapshot
                ? "Aguarde a restauração do catálogo do Option File"
                : snapshotLoadError && blockingErrorsCount === 0
                  ? "Recarregue o Option File acima para liberar o Passo 02"
                  : canContinue
                    ? "Passo 01 validado • Próximo: Competições & Formatos"
                    : "Resolva os itens vermelhos para liberar o Passo 02"}
            </p>
          </CardFooter>
        </div>
      </Card>
    </aside>
  );
}
