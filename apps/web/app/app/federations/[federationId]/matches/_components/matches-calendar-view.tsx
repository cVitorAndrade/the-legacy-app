"use client";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { MatchFixtureCard } from "./match-fixture-card";
import type {
  MatchActionActor,
  MatchFixture,
  MatchRoundGroup,
  MatchStatusFilter,
} from "./matches-engine";

const STATUS_FILTER_PILLS: ReadonlyArray<{
  value: MatchStatusFilter;
  label: string;
}> = [
  { value: "all", label: "Todos" },
  { value: "scheduled", label: "Agendados" },
  { value: "pending_approval", label: "Aprovação" },
  { value: "confirmed", label: "Confirmados" },
  { value: "conflict", label: "Conflitos" },
];

interface MatchesCalendarViewProps {
  availableRounds: readonly MatchRoundGroup[];
  selectedRoundId: string | "all";
  onSelectRound: (roundId: string | "all") => void;
  statusFilter: MatchStatusFilter;
  onChangeStatusFilter: (filter: MatchStatusFilter) => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  onlyMyClub: boolean;
  onToggleOnlyMyClub: (value: boolean) => void;
  matches: readonly MatchFixture[];
  userClubId: string | null;
  actor: MatchActionActor;
  canResolveConflicts: boolean;
  onInspect: (matchId: string) => void;
  onOpenReport: (matchId: string, mode?: "report" | "contest") => void;
  onConfirmPending: (matchId: string) => void;
  onOpenSchedule: (matchId: string) => void;
  onOpenWalkover: (matchId: string) => void;
  onJumpToConflicts: () => void;
}

export function MatchesCalendarView({
  availableRounds,
  selectedRoundId,
  onSelectRound,
  statusFilter,
  onChangeStatusFilter,
  searchQuery,
  onChangeSearchQuery,
  onlyMyClub,
  onToggleOnlyMyClub,
  matches,
  userClubId,
  actor,
  canResolveConflicts,
  onInspect,
  onOpenReport,
  onConfirmPending,
  onOpenSchedule,
  onOpenWalkover,
  onJumpToConflicts,
}: MatchesCalendarViewProps) {
  const currentRoundIndex = availableRounds.findIndex(
    (round) => round.roundId === selectedRoundId,
  );
  const activeRoundGroup =
    currentRoundIndex >= 0 ? availableRounds[currentRoundIndex] : null;
  const currentSeasonRound = availableRounds.find((r) => r.isCurrent) ?? null;

  const canStepPrev = currentRoundIndex > 0;
  const canStepNext =
    currentRoundIndex >= 0 && currentRoundIndex < availableRounds.length - 1;

  const hasActiveFilters =
    statusFilter !== "all" || searchQuery.trim().length > 0 || onlyMyClub;

  return (
    <div className="flex flex-col gap-4">
      {/* Navegador de Rodadas / Fases */}
      {availableRounds.length > 0 && (
        <section
          aria-label="Navegação por rodadas e fases"
          className="rounded-2xl border border-border/80 bg-bento-card p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canStepPrev}
                aria-label="Rodada anterior"
                onClick={() => {
                  if (canStepPrev) {
                    onSelectRound(availableRounds[currentRoundIndex - 1]!.roundId);
                  }
                }}
                className="size-8 cursor-pointer border-border/80 bg-background p-0 text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>

              <div className="min-w-0">
                <p className="font-heading text-xs font-black uppercase tracking-wider text-foreground sm:text-sm">
                  {activeRoundGroup
                    ? activeRoundGroup.label
                    : "Todas as Rodadas & Fases"}
                </p>
                <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  {activeRoundGroup
                    ? `${activeRoundGroup.confirmedCount}/${activeRoundGroup.totalCount} confirmados • ${activeRoundGroup.deadlineLabel}`
                    : `${matches.length} confronto(s) listado(s)`}
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canStepNext}
                aria-label="Próxima rodada"
                onClick={() => {
                  if (canStepNext) {
                    onSelectRound(availableRounds[currentRoundIndex + 1]!.roundId);
                  }
                }}
                className="size-8 cursor-pointer border-border/80 bg-background p-0 text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {currentSeasonRound &&
                selectedRoundId !== currentSeasonRound.roundId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onSelectRound(currentSeasonRound.roundId)}
                    className="h-7 cursor-pointer gap-1 border-primary/45 bg-primary/12 px-2.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/20 hover:text-primary"
                  >
                    <Sparkles className="size-3" aria-hidden="true" />
                    <span>Ir p/ Rodada Atual</span>
                  </Button>
                )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  onSelectRound(
                    selectedRoundId === "all"
                      ? (currentSeasonRound?.roundId ??
                          availableRounds[0]!.roundId)
                      : "all",
                  )
                }
                className={cn(
                  "h-7 cursor-pointer px-2.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                  selectedRoundId === "all"
                    ? "border-secondary/60 bg-secondary/15 text-secondary hover:bg-secondary/25 hover:text-secondary"
                    : "border-border/80 bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {selectedRoundId === "all" ? "Exibindo Todas" : "Ver Todas"}
              </Button>
            </div>
          </div>

          {/* Faixa de pílulas das rodadas */}
          <div
            role="group"
            aria-label="Selecionar rodada ou fase"
            className="mt-3 flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin"
          >
            {availableRounds.map((round) => {
              const isSelected = selectedRoundId === round.roundId;
              const isComplete =
                round.totalCount > 0 &&
                round.confirmedCount === round.totalCount;

              return (
                <button
                  key={`${round.competitionId}-${round.roundId}`}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectRound(round.roundId)}
                  className={cn(
                    "flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : round.isCurrent
                        ? "border-secondary/45 bg-secondary/10 text-secondary hover:bg-secondary/15"
                        : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  <span>{round.shortLabel}</span>
                  <span
                    className={cn(
                      "rounded-xs px-1 py-0.25 text-[9px]",
                      isComplete
                        ? "bg-primary/20 text-primary"
                        : "bg-card text-muted-foreground",
                    )}
                  >
                    {round.confirmedCount}/{round.totalCount}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Barra de Filtros */}
      <div className="flex flex-col gap-3 rounded-xl border border-border/75 bg-bento-card/90 p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filtrar jogos por status"
          className="flex flex-wrap items-center gap-1.5"
        >
          <Filter
            className="mr-0.5 size-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          {STATUS_FILTER_PILLS.map((pill) => {
            const isSelected = statusFilter === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onChangeStatusFilter(pill.value)}
                className={cn(
                  "cursor-pointer rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                )}
              >
                {pill.label}
              </button>
            );
          })}

          {userClubId && (
            <button
              type="button"
              aria-pressed={onlyMyClub}
              onClick={() => onToggleOnlyMyClub(!onlyMyClub)}
              className={cn(
                "cursor-pointer rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                onlyMyClub
                  ? "border-secondary/60 bg-secondary/15 text-secondary"
                  : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
              )}
            >
              Só meu clube
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-64">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Buscar clube ou técnico..."
              aria-label="Buscar clube ou técnico no calendário"
              className="h-8 border-border/80 bg-background pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground/70"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => onChangeSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onChangeStatusFilter("all");
                onChangeSearchQuery("");
                onToggleOnlyMyClub(false);
              }}
              className="h-8 cursor-pointer border-border/80 bg-card px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
            >
              Limpar
            </Button>
          )}
        </div>
      </div>

      {/* Grade de Jogos */}
      {matches.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
          {matches.map((match) => (
            <MatchFixtureCard
              key={match.id}
              match={match}
              userClubId={userClubId}
              actor={actor}
              canResolveConflicts={canResolveConflicts}
              onInspect={onInspect}
              onOpenReport={onOpenReport}
              onConfirmPending={onConfirmPending}
              onOpenSchedule={onOpenSchedule}
              onOpenWalkover={onOpenWalkover}
              onJumpToConflicts={onJumpToConflicts}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-bento-card px-6 py-12 text-center">
          <CalendarDays
            className="mx-auto mb-2.5 size-8 text-muted-foreground/60"
            aria-hidden="true"
          />
          <h3 className="font-heading text-base font-black uppercase text-foreground">
            Nenhum Jogo Encontrado
          </h3>
          <p className="mt-1 font-sans text-xs text-muted-foreground">
            Ajuste o filtro de status, a busca ou selecione outra rodada acima.
          </p>
        </div>
      )}
    </div>
  );
}
