"use client";

import { useState, type DragEvent } from "react";
import {
  Eye,
  GripVertical,
  Search,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  evaluatePlayerAtRole,
  type PitchSlotAssignment,
  type SquadGamePlanUi,
  type SquadKpiSummary,
  type SquadPlayer,
} from "./squad-engine";
import { LEGACY_PLAYER_DND_MIME } from "./squad-pitch-canvas";
import type {
  PitchInteractionMode,
  SquadLineupFilter,
  SquadPositionFilter,
  SquadSortKey,
} from "./use-federation-squad";

const POSITION_FILTER_OPTIONS: ReadonlyArray<{
  value: SquadPositionFilter;
  label: string;
}> = [
  { value: "ALL", label: "Todos" },
  { value: "GK", label: "GK" },
  { value: "DEF", label: "DEF" },
  { value: "MID", label: "MID" },
  { value: "FWD", label: "FWD" },
];

const LINEUP_FILTER_OPTIONS: ReadonlyArray<{
  value: SquadLineupFilter;
  label: string;
}> = [
  { value: "all", label: "Elenco" },
  { value: "bench", label: "Banco" },
  { value: "starters", label: "Titulares" },
];

const SORT_OPTIONS: ReadonlyArray<{ value: SquadSortKey; label: string }> = [
  { value: "overall", label: "OVR" },
  { value: "position", label: "Setor" },
  { value: "age", label: "Idade" },
  { value: "salary", label: "Salário" },
];

interface SquadRosterSidebarProps {
  activePlan: SquadGamePlanUi;
  filteredPlayers: SquadPlayer[];
  starterSlotByPlayerId: Map<string, PitchSlotAssignment>;
  kpiSummary: SquadKpiSummary;
  canManage: boolean;
  isSaving: boolean;
  pitchMode: PitchInteractionMode;
  armedPlayerId: string | null;
  draggingPlayerId: string | null;
  searchQuery: string;
  positionFilter: SquadPositionFilter;
  lineupFilter: SquadLineupFilter;
  sortKey: SquadSortKey;
  onSearchChange: (value: string) => void;
  onPositionFilterChange: (value: SquadPositionFilter) => void;
  onLineupFilterChange: (value: SquadLineupFilter) => void;
  onSortChange: (value: SquadSortKey) => void;
  onToggleArmPlayer: (playerId: string) => void;
  onSwapPlayers: (playerAId: string, playerBId: string) => void;
  onDragStartPlayer: (playerId: string) => void;
  onDragEndPlayer: () => void;
  onInspectPlayer: (playerId: string) => void;
}

export function SquadRosterSidebar({
  activePlan,
  filteredPlayers,
  starterSlotByPlayerId,
  kpiSummary,
  canManage,
  isSaving,
  pitchMode,
  armedPlayerId,
  draggingPlayerId,
  searchQuery,
  positionFilter,
  lineupFilter,
  sortKey,
  onSearchChange,
  onPositionFilterChange,
  onLineupFilterChange,
  onSortChange,
  onToggleArmPlayer,
  onSwapPlayers,
  onDragStartPlayer,
  onDragEndPlayer,
  onInspectPlayer,
}: SquadRosterSidebarProps) {
  const [dragOverPlayerId, setDragOverPlayerId] = useState<string | null>(null);
  const canDragToPitch = canManage && !isSaving && pitchMode === "swap";
  const armedIsStarter = Boolean(
    armedPlayerId && starterSlotByPlayerId.has(armedPlayerId),
  );
  const draggingIsStarter = Boolean(
    draggingPlayerId && starterSlotByPlayerId.has(draggingPlayerId),
  );
  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    positionFilter !== "ALL" ||
    lineupFilter !== "all";

  const handleDragStart = (
    event: DragEvent<HTMLElement>,
    playerId: string,
  ) => {
    event.dataTransfer.setData(LEGACY_PLAYER_DND_MIME, playerId);
    event.dataTransfer.setData("text/plain", playerId);
    event.dataTransfer.effectAllowed = "move";
    onDragStartPlayer(playerId);
  };

  const canAcceptSwapDrop = (
    event: DragEvent<HTMLElement>,
    targetPlayerId: string,
  ): boolean => {
    if (
      !canDragToPitch ||
      !draggingPlayerId ||
      draggingPlayerId === targetPlayerId
    ) {
      return false;
    }
    const isLegacyDrag =
      Boolean(draggingPlayerId) ||
      event.dataTransfer.types.includes(LEGACY_PLAYER_DND_MIME);
    if (!isLegacyDrag) return false;
    return draggingIsStarter || starterSlotByPlayerId.has(targetPlayerId);
  };

  const handleCardDragOver = (
    event: DragEvent<HTMLDivElement>,
    targetPlayerId: string,
  ) => {
    if (!canAcceptSwapDrop(event, targetPlayerId)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverPlayerId !== targetPlayerId) {
      setDragOverPlayerId(targetPlayerId);
    }
  };

  const handleCardDragLeave = (
    event: DragEvent<HTMLDivElement>,
    targetPlayerId: string,
  ) => {
    const related = event.relatedTarget as Node | null;
    if (related && event.currentTarget.contains(related)) return;
    setDragOverPlayerId((prev) => (prev === targetPlayerId ? null : prev));
  };

  const handleCardDrop = (
    event: DragEvent<HTMLDivElement>,
    targetPlayerId: string,
  ) => {
    if (!canAcceptSwapDrop(event, targetPlayerId)) return;
    event.preventDefault();
    const droppedId =
      event.dataTransfer.getData(LEGACY_PLAYER_DND_MIME) || draggingPlayerId;
    setDragOverPlayerId(null);
    onDragEndPlayer();
    if (droppedId && droppedId !== targetPlayerId) {
      onSwapPlayers(droppedId, targetPlayerId);
    }
  };

  const handleCardPrimaryClick = (player: SquadPlayer) => {
    if (!canDragToPitch) {
      onInspectPlayer(player.id);
      return;
    }

    if (armedPlayerId) {
      if (armedPlayerId === player.id) {
        onToggleArmPlayer(player.id);
        return;
      }
      const clickedIsStarter = starterSlotByPlayerId.has(player.id);
      if (armedIsStarter || clickedIsStarter) {
        onSwapPlayers(armedPlayerId, player.id);
        return;
      }
    }

    onToggleArmPlayer(player.id);
  };

  return (
    <aside
      aria-label="Lista completa de jogadores e banco de reservas"
      className="flex flex-col overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl lg:max-h-[calc(100vh-2rem)] lg:group-data-[state=expanded]/sidebar-wrapper:max-h-none xl:group-data-[state=expanded]/sidebar-wrapper:max-h-[calc(100vh-2rem)]"
    >
      {/* Cabeçalho fixo do Elenco */}
      <div className="shrink-0 border-b border-border/75 bg-card/70 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Elenco &amp; Banco
            </h2>
          </div>
          <span className="rounded-sm border border-border/80 bg-background/80 px-2 py-0.5 font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
            {kpiSummary.filledStartersCount} XI · {kpiSummary.benchCount} Res
          </span>
        </div>

        {/* Busca */}
        <div className="relative mt-3">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar nome, posição ou camisa..."
            aria-label="Buscar jogador no elenco"
            className="h-8 border-border/80 bg-background/80 pl-8 pr-7 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filtros de titularidade + ordenação */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <div className="inline-flex rounded-lg border border-border/75 bg-background/75 p-0.5">
            {LINEUP_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={lineupFilter === opt.value}
                onClick={() => onLineupFilterChange(opt.value)}
                className={cn(
                  "cursor-pointer rounded-md px-2 py-1 font-heading text-[9px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  lineupFilter === opt.value
                    ? "bg-card text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-border/75 bg-background/75 p-0.5">
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={sortKey === opt.value}
                onClick={() => onSortChange(opt.value)}
                className={cn(
                  "cursor-pointer rounded-md px-1.5 py-1 font-mono text-[9px] font-bold uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  sortKey === opt.value
                    ? "bg-card text-secondary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-1">
          {POSITION_FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={positionFilter === opt.value}
              onClick={() => onPositionFilterChange(opt.value)}
              className={cn(
                "cursor-pointer rounded-md border px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                positionFilter === opt.value
                  ? "border-primary/55 bg-primary/15 text-primary"
                  : "border-border/75 bg-background/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista rolável de atletas (botões irmãos acessíveis por teclado) */}
      <div className="flex-1 space-y-1.5 overflow-y-auto p-3 scrollbar-thin">
        {filteredPlayers.length === 0 ? (
          <div className="space-y-2.5 rounded-xl border border-dashed border-border/75 bg-background/50 p-6 text-center">
            <p className="font-sans text-xs text-muted-foreground">
              Nenhum atleta encontrado para os filtros aplicados.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange("");
                  onPositionFilterChange("ALL");
                  onLineupFilterChange("all");
                }}
                className="cursor-pointer rounded-md border border-primary/45 bg-primary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          filteredPlayers.map((player) => {
            const starterSlot = starterSlotByPlayerId.get(player.id) ?? null;
            const isArmed = armedPlayerId === player.id;
            const isDragOver = dragOverPlayerId === player.id;
            const posStyle = getPlayerPositionStyle(player.position);
            const ovrDelta = player.overall - player.baseOverall;
            const evalAtSlot = starterSlot
              ? evaluatePlayerAtRole(player, starterSlot.role)
              : null;

            return (
              <div
                key={player.id}
                draggable={canDragToPitch}
                onDragStart={(e) => {
                  if (canDragToPitch) handleDragStart(e, player.id);
                }}
                onDragEnd={onDragEndPlayer}
                onDragOver={(e) => handleCardDragOver(e, player.id)}
                onDragLeave={(e) => handleCardDragLeave(e, player.id)}
                onDrop={(e) => handleCardDrop(e, player.id)}
                className={cn(
                  "group flex items-center justify-between gap-2 rounded-xl border px-2 py-1.5 transition-all",
                  isArmed || isDragOver
                    ? "border-primary bg-primary/14 ring-2 ring-primary/25"
                    : starterSlot
                      ? "border-primary/30 bg-primary/5 hover:border-primary/55"
                      : "border-border/75 bg-background/60 hover:border-border hover:bg-card/80",
                )}
              >
                <button
                  type="button"
                  aria-pressed={canDragToPitch ? isArmed : undefined}
                  onClick={() => handleCardPrimaryClick(player)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-lg px-0.5 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {canDragToPitch && (
                      <GripVertical
                        className="size-3.5 shrink-0 text-muted-foreground/60 group-hover:text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <span className="w-6 shrink-0 text-center font-mono text-[11px] font-black text-muted-foreground tabular-nums">
                      #{player.shirtNumber}
                    </span>
                    <span
                      className={cn(
                        "w-9 shrink-0 rounded-sm border py-0.5 text-center font-heading text-[9px] font-black uppercase",
                        posStyle.bg,
                        posStyle.border,
                        posStyle.text,
                      )}
                    >
                      {player.position}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <p className="truncate font-sans text-xs font-bold text-foreground">
                          {player.name}
                        </p>
                        {player.transferListing !== "none" && (
                          <Tag
                            className="size-3 shrink-0 text-quaternary"
                            aria-label="Na vitrine de mercado"
                          />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                        <span>{player.age}a</span>
                        {starterSlot ? (
                          <span className="inline-flex items-center gap-0.5 font-heading text-[9px] font-bold uppercase text-primary">
                            <Sparkles className="size-2.5" aria-hidden="true" />
                            <span>
                              {starterSlot.role}
                              {evalAtSlot && evalAtSlot.delta !== 0
                                ? ` (${evalAtSlot.effectiveOverall})`
                                : ""}
                            </span>
                          </span>
                        ) : (
                          <span>Banco</span>
                        )}
                        {player.isRetired ? (
                          <span className="rounded-sm border border-tertiary/45 bg-tertiary/12 px-1 py-0 font-heading text-[8px] font-bold uppercase text-tertiary">
                            Aposentado
                          </span>
                        ) : player.retiringAtSeasonEnd ? (
                          <span
                            title="Aposenta ao fim da temporada"
                            className="rounded-sm border border-quaternary/45 bg-quaternary/12 px-1 py-0 font-heading text-[8px] font-bold uppercase text-quaternary"
                          >
                            Aposenta
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end tabular-nums">
                    <span
                      className={cn(
                        "font-heading text-sm font-black leading-none",
                        getRatingTextColor(player.overall),
                      )}
                    >
                      {player.overall}
                    </span>
                    {ovrDelta > 0 && (
                      <span className="inline-flex items-center gap-0.5 font-mono text-[9px] font-bold text-primary">
                        <TrendingUp className="size-2.5" aria-hidden="true" />+
                        {ovrDelta}
                      </span>
                    )}
                    {ovrDelta < 0 && (
                      <span className="inline-flex items-center gap-0.5 font-mono text-[9px] font-bold text-tertiary">
                        <TrendingDown
                          className="size-2.5"
                          aria-hidden="true"
                        />
                        {ovrDelta}
                      </span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  aria-label={`Ver raio-X de ${player.name}`}
                  onClick={() => onInspectPlayer(player.id)}
                  className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/75 bg-card text-muted-foreground hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="shrink-0 border-t border-border/70 bg-card/60 px-4 py-2 text-[10px] text-muted-foreground">
        {canManage
          ? pitchMode === "swap"
            ? `Arraste ou selecione atletas para trocar no ${activePlan.shortLabel}.`
            : "Alterne para 'Trocar Atletas' para substituir titulares."
          : "Selecione qualquer atleta para abrir o Raio-X PES 6."}
      </div>
    </aside>
  );
}
