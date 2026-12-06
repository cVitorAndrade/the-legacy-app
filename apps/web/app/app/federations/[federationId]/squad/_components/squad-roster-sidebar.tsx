"use client";

import { useState, type DragEvent } from "react";
import {
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Dumbbell,
  Eye,
  GripVertical,
  Search,
  Sparkles,
  Tag,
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
  type PlayerFormArrow,
  type SquadGamePlan,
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

function SidebarFormIcon({ form }: { form: PlayerFormArrow }) {
  switch (form) {
    case "up":
      return (
        <ArrowUp
          className="size-3 shrink-0 stroke-[2.75] text-primary"
          aria-label="Forma excelente"
        />
      );
    case "slight_up":
      return (
        <ArrowUpRight
          className="size-3 shrink-0 stroke-[2.5] text-secondary"
          aria-label="Forma boa"
        />
      );
    case "flat":
      return (
        <ArrowRight
          className="size-3 shrink-0 text-muted-foreground"
          aria-label="Forma estável"
        />
      );
    case "slight_down":
      return (
        <ArrowDownRight
          className="size-3 shrink-0 stroke-[2.5] text-quaternary"
          aria-label="Forma abaixo"
        />
      );
    case "down":
      return (
        <ArrowDown
          className="size-3 shrink-0 stroke-[2.75] text-tertiary"
          aria-label="Forma baixa"
        />
      );
  }
}

interface SquadRosterSidebarProps {
  activePlan: SquadGamePlan;
  filteredPlayers: SquadPlayer[];
  starterSlotByPlayerId: Map<string, PitchSlotAssignment>;
  kpiSummary: SquadKpiSummary;
  canManage: boolean;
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
  const canDragToPitch = canManage && pitchMode === "swap";
  const armedIsStarter = Boolean(
    armedPlayerId && starterSlotByPlayerId.has(armedPlayerId),
  );
  const draggingIsStarter = Boolean(
    draggingPlayerId && starterSlotByPlayerId.has(draggingPlayerId),
  );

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
    if (!canDragToPitch || !draggingPlayerId || draggingPlayerId === targetPlayerId) {
      return false;
    }
    const isLegacyDrag =
      Boolean(draggingPlayerId) ||
      event.dataTransfer.types.includes(LEGACY_PLAYER_DND_MIME);
    if (!isLegacyDrag) return false;
    // Ao menos um dos dois deve estar no gramado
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
            {kpiSummary.filledStartersCount} tit. • {kpiSummary.benchCount}{" "}
            banco
          </span>
        </div>

        {/* Busca + Filtros + Ordenação */}
        <div className="mt-3 space-y-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Buscar atleta, posição ou nº..."
              aria-label="Buscar jogador no elenco"
              className="h-8 border-border/80 bg-background/85 pl-8 pr-7 font-sans text-xs text-foreground placeholder:text-muted-foreground/70"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Limpar busca de atleta"
                onClick={() => onSearchChange("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              role="group"
              aria-label="Filtrar por setor"
              className="flex flex-wrap items-center gap-1"
            >
              {POSITION_FILTER_OPTIONS.map((option) => {
                const isSelected = positionFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onPositionFilterChange(option.value)}
                    className={cn(
                      "cursor-pointer rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary/60 bg-primary/15 text-primary"
                        : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Filtrar por titularidade"
              className="flex items-center gap-1"
            >
              {LINEUP_FILTER_OPTIONS.map((option) => {
                const isSelected = lineupFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onLineupFilterChange(option.value)}
                    className={cn(
                      "cursor-pointer rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-secondary/60 bg-secondary/15 text-secondary"
                        : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ordenação rápida */}
          <div className="flex items-center justify-between gap-2 border-t border-border/55 pt-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Ordenar:
            </span>
            <div
              role="group"
              aria-label="Ordenar elenco"
              className="flex items-center gap-1"
            >
              {SORT_OPTIONS.map((opt) => {
                const isActive = sortKey === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSortChange(opt.value)}
                    className={cn(
                      "cursor-pointer rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Lista com scroll independente */}
      <div className="scrollbar-thin min-h-0 max-h-[540px] flex-1 overflow-y-auto p-3 lg:max-h-none lg:group-data-[state=expanded]/sidebar-wrapper:max-h-[540px] xl:group-data-[state=expanded]/sidebar-wrapper:max-h-none">
        {filteredPlayers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/75 bg-background/50 px-4 py-10 text-center">
            <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
              Nenhum Atleta Encontrado
            </p>
            <p className="mt-1 font-sans text-[11px] text-muted-foreground">
              Ajuste os filtros de busca, setor ou banco/titulares.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1">
            {filteredPlayers.map((player) => {
              const starterSlot = starterSlotByPlayerId.get(player.id) ?? null;
              const isStarter = Boolean(starterSlot);
              const isArmed = armedPlayerId === player.id;
              const isDragging = draggingPlayerId === player.id;
              const isDragTarget = dragOverPlayerId === player.id;
              const posStyle = getPlayerPositionStyle(player.position);
              const starterEval = starterSlot
                ? evaluatePlayerAtRole(player, starterSlot.role)
                : null;
              const isCaptain = activePlan.setPieces.captain === player.id;
              const canSwapWithArmed = Boolean(
                canDragToPitch &&
                  armedPlayerId &&
                  armedPlayerId !== player.id &&
                  (armedIsStarter || isStarter),
              );

              return (
                <div
                  key={player.id}
                  draggable={canDragToPitch}
                  onDragStart={(event) =>
                    canDragToPitch && handleDragStart(event, player.id)
                  }
                  onDragEnd={() => {
                    setDragOverPlayerId(null);
                    onDragEndPlayer();
                  }}
                  onDragOver={(e) => handleCardDragOver(e, player.id)}
                  onDragEnter={(e) => handleCardDragOver(e, player.id)}
                  onDragLeave={(e) => handleCardDragLeave(e, player.id)}
                  onDrop={(e) => handleCardDrop(e, player.id)}
                  className={cn(
                    "group flex flex-col gap-2 rounded-xl border p-2.5 transition-all",
                    isDragging
                      ? "border-primary/70 bg-primary/10 opacity-45"
                      : isDragTarget
                        ? "border-primary bg-primary/18 shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_26%,transparent)]"
                        : isArmed
                          ? "border-primary bg-primary/14 shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_20%,transparent)]"
                          : canSwapWithArmed
                            ? "border-secondary/55 bg-secondary/8 hover:border-primary"
                            : isStarter
                              ? "border-border/75 bg-card/75 hover:border-primary/45"
                              : "border-border/75 bg-background/75 hover:border-primary/45 hover:bg-card/85",
                  )}
                >
                  {/* Linha 1: Alça visual + Camisa + Nome + Posição + OVR */}
                  <div className="flex items-center gap-1.5">
                    {canDragToPitch && (
                      <span
                        title={`Arrastar ${player.name} para o gramado`}
                        aria-hidden="true"
                        className="flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground/65 transition-colors hover:bg-card hover:text-primary active:cursor-grabbing"
                      >
                        <GripVertical className="size-3.5" />
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCardPrimaryClick(player)}
                      aria-pressed={isArmed}
                      aria-label={
                        isArmed
                          ? `Cancelar seleção de ${player.name}`
                          : canSwapWithArmed
                            ? `Trocar com ${player.name} (${player.position}, OVR ${player.overall})`
                            : `Selecionar ${player.name} (${player.position}, OVR ${player.overall})`
                      }
                      className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border/80 bg-card font-heading text-xs font-black tabular-nums text-foreground">
                          {player.shirtNumber}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className="truncate font-heading text-xs font-black uppercase tracking-tight text-foreground sm:text-sm">
                              {player.name}
                            </span>
                            {isArmed && (
                              <Sparkles
                                className="size-3 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          {player.secondaryPositions.length > 0 && (
                            <p className="truncate font-mono text-[9px] uppercase text-muted-foreground">
                              Alt:{" "}
                              {player.secondaryPositions.slice(0, 3).join(" / ")}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <SidebarFormIcon form={player.formArrow} />
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase leading-none",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        <span
                          className={cn(
                            "font-heading text-lg font-black leading-none tabular-nums",
                            getRatingTextColor(player.overall),
                          )}
                        >
                          {player.overall}
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Linha 2: Status (Titular/Banco) + Badges + Ação Raio-X */}
                  <div className="flex items-center justify-between gap-2 border-t border-border/55 pt-1.5">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      {isStarter && starterSlot ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase",
                            starterEval?.fit === "out_of_position"
                              ? "border-tertiary/45 bg-tertiary/12 text-tertiary"
                              : "border-primary/40 bg-primary/12 text-primary",
                          )}
                        >
                          <span>Titular • {starterSlot.role}</span>
                          {isCaptain && <span>• C</span>}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-sm border border-border/75 bg-card px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-muted-foreground">
                          Banco
                        </span>
                      )}

                      {player.isTrainingActive && (
                        <span
                          title={`Em treino no CT: ${player.trainingDrillLabel ?? "Sessão ativa"}`}
                          className="inline-flex items-center gap-0.5 rounded-sm border border-secondary/40 bg-secondary/10 px-1 py-0.5 font-mono text-[9px] font-bold text-secondary"
                        >
                          <Dumbbell className="size-2.5" aria-hidden="true" />
                          <span>CT</span>
                        </span>
                      )}

                      {player.transferListing !== "none" && (
                        <span className="inline-flex items-center gap-0.5 rounded-sm border border-quaternary/45 bg-quaternary/12 px-1 py-0.5 font-mono text-[9px] font-bold text-quaternary">
                          <Tag className="size-2.5" aria-hidden="true" />
                          <span>
                            {player.transferListing === "for_sale"
                              ? "Venda"
                              : "Empr."}
                          </span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectPlayer(player.id)}
                      aria-label={`Abrir Raio-X PES 6 de ${player.name}`}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/80 bg-card/85 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:border-primary/55 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Eye className="size-3" aria-hidden="true" />
                      <span>Ficha</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Rodapé com Dica Interativa */}
      <div className="shrink-0 border-t border-border/75 bg-card/65 px-4 py-2.5">
        <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
          {pitchMode === "position"
            ? "Modo Posição Livre ativo — volte para Trocar para arrastar atletas entre banco e campo."
            : "Arraste entre banco e gramado ou clique em dois atletas para trocar instantaneamente."}
        </p>
      </div>
    </aside>
  );
}
