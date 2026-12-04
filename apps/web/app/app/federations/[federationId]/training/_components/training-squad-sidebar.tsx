"use client";

import { useMemo, type DragEvent } from "react";
import {
  CheckCircle2,
  GripVertical,
  Plus,
  Search,
  Sparkles,
  Star,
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
  getActiveSessions,
  getPlayerTopAttributes,
  isIdealStationForPlayer,
  TRAINING_STATION_MAP,
  TRAINING_STATIONS,
  type ClubTrainingState,
  type TrainingKpiSummary,
  type TrainingRosterPlayer,
  type TrainingSession,
  type TrainingStationId,
} from "./training-engine";
import type {
  SquadAvailabilityFilter,
  SquadPositionFilter,
} from "./use-federation-training";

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

const AVAILABILITY_OPTIONS: ReadonlyArray<{
  value: SquadAvailabilityFilter;
  label: string;
}> = [
  { value: "all", label: "Elenco" },
  { value: "available", label: "Livres" },
  { value: "training", label: "Em Campo" },
];

interface TrainingSquadSidebarProps {
  trainingState: ClubTrainingState;
  filteredPlayers: TrainingRosterPlayer[];
  kpiSummary: TrainingKpiSummary;
  canManage: boolean;
  armedPlayerId: string | null;
  draggingPlayerId: string | null;
  searchQuery: string;
  positionFilter: SquadPositionFilter;
  availabilityFilter: SquadAvailabilityFilter;
  onSearchChange: (value: string) => void;
  onPositionFilterChange: (value: SquadPositionFilter) => void;
  onAvailabilityFilterChange: (value: SquadAvailabilityFilter) => void;
  onToggleArmPlayer: (playerId: string) => void;
  onDragStartPlayer: (playerId: string) => void;
  onDragEndPlayer: () => void;
  onQuickDeployPlayer: (
    stationId: TrainingStationId,
    playerId: string,
  ) => void;
  onInspectSession: (sessionId: string) => void;
}

export function TrainingSquadSidebar({
  trainingState,
  filteredPlayers,
  kpiSummary,
  canManage,
  armedPlayerId,
  draggingPlayerId,
  searchQuery,
  positionFilter,
  availabilityFilter,
  onSearchChange,
  onPositionFilterChange,
  onAvailabilityFilterChange,
  onToggleArmPlayer,
  onDragStartPlayer,
  onDragEndPlayer,
  onQuickDeployPlayer,
  onInspectSession,
}: TrainingSquadSidebarProps) {
  const slotsFull = kpiSummary.activeSessionsCount >= kpiSummary.maxSlots;

  const { activeSessionByPlayerId, freeStations } = useMemo(() => {
    const active = getActiveSessions(trainingState);
    const byPlayer = new Map<string, TrainingSession>();
    const occupiedStationIds = new Set<TrainingStationId>();

    for (const session of active) {
      byPlayer.set(session.playerId, session);
      occupiedStationIds.add(session.stationId);
    }

    const free = TRAINING_STATIONS.filter(
      (station) => !occupiedStationIds.has(station.id),
    );
    return { activeSessionByPlayerId: byPlayer, freeStations: free };
  }, [trainingState]);

  const topAttributesByPlayerId = useMemo(() => {
    const map = new Map<
      string,
      ReturnType<typeof getPlayerTopAttributes>
    >();
    for (const player of trainingState.players) {
      map.set(player.id, getPlayerTopAttributes(player, 2));
    }
    return map;
  }, [trainingState.players]);

  const findBestFreeStation = (
    player: TrainingRosterPlayer,
  ): TrainingStationId | null => {
    if (freeStations.length === 0) return null;
    const ideal = freeStations.find((station) =>
      isIdealStationForPlayer(station.id, player),
    );
    return (ideal ?? freeStations[0])?.id ?? null;
  };

  const handleDragStart = (
    event: DragEvent<HTMLElement>,
    playerId: string,
  ) => {
    event.dataTransfer.setData("text/plain", playerId);
    event.dataTransfer.effectAllowed = "move";
    onDragStartPlayer(playerId);
  };

  return (
    <aside
      aria-label="Elenco disponível no Centro de Treinamento"
      className="flex flex-col overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl lg:max-h-[calc(100vh-2rem)]"
    >
      {/* Cabeçalho fixo do Banco do CT */}
      <div className="shrink-0 border-b border-border/75 bg-card/70 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Elenco no CT
            </h2>
          </div>
          <span className="rounded-sm border border-border/80 bg-background/80 px-2 py-0.5 font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
            {kpiSummary.availablePlayersCount} livres •{" "}
            {kpiSummary.activeSessionsCount} em campo
          </span>
        </div>

        {/* Busca + Filtros */}
        <div className="mt-3 space-y-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Buscar jogador, posição ou nº..."
              aria-label="Buscar jogador no elenco do CT"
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
              aria-label="Filtrar por setor de posição"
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
              aria-label="Filtrar por disponibilidade"
              className="flex items-center gap-1"
            >
              {AVAILABILITY_OPTIONS.map((option) => {
                const isSelected = availabilityFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onAvailabilityFilterChange(option.value)}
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
        </div>
      </div>

      {/* Lista interna com scroll independente na barra lateral fixa */}
      <div className="scrollbar-thin min-h-0 max-h-[520px] flex-1 overflow-y-auto p-3 lg:max-h-none">
        {filteredPlayers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/75 bg-background/50 px-4 py-10 text-center">
            <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
              Nenhum Atleta Encontrado
            </p>
            <p className="mt-1 font-sans text-[11px] text-muted-foreground">
              Ajuste os filtros de posição ou disponibilidade.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:grid-cols-1">
            {filteredPlayers.map((player) => {
              const activeSession = activeSessionByPlayerId.get(player.id);
              const isArmed = armedPlayerId === player.id;
              const isDragging = draggingPlayerId === player.id;
              const posStyle = getPlayerPositionStyle(player.position);
              const topAttrs = topAttributesByPlayerId.get(player.id) ?? [];
              const bestFreeStation = activeSession
                ? null
                : findBestFreeStation(player);
              const canDeployThis =
                canManage &&
                !activeSession &&
                !slotsFull &&
                Boolean(bestFreeStation);

              /* Card de Atleta Atualmente Em Campo (2 linhas equilibradas) */
              if (activeSession) {
                const station = TRAINING_STATION_MAP[activeSession.stationId];
                const isReady = activeSession.status === "ready_to_claim";

                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => onInspectSession(activeSession.id)}
                    aria-label={`Inspecionar treino de ${player.name} (${player.position}, OVR ${player.overall}) em ${station.shortName} (${activeSession.cyclesCompleted}/${activeSession.cyclesRequired})`}
                    className={cn(
                      "group flex w-full cursor-pointer flex-col gap-2 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isReady
                        ? "border-primary/60 bg-primary/10 hover:bg-primary/15"
                        : "border-secondary/35 bg-card/70 hover:border-secondary/60 hover:bg-card",
                    )}
                  >
                    {/* Linha 1: Camisa + Nome completo + Posição + OVR */}
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border/80 bg-background/90 font-heading text-xs font-black tabular-nums text-foreground">
                          {player.shirtNumber}
                        </span>
                        <p className="truncate font-heading text-sm font-black uppercase tracking-tight text-foreground">
                          {player.name}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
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
                    </div>

                    {/* Linha 2: Status no Campo + Progresso */}
                    <div className="flex w-full items-center justify-between gap-2 border-t border-border/55 pt-2">
                      <span
                        className={cn(
                          "inline-flex min-w-0 items-center gap-1 font-mono text-[10px] font-bold uppercase",
                          isReady ? "text-primary" : "text-secondary",
                        )}
                      >
                        {isReady && (
                          <CheckCircle2
                            className="size-3 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">
                          {isReady
                            ? "Evolução Pronta"
                            : `Em Campo • ${station.shortName}`}
                        </span>
                      </span>

                      <span className="shrink-0 rounded-sm border border-border/75 bg-background/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground tabular-nums">
                        {activeSession.cyclesCompleted}/
                        {activeSession.cyclesRequired}
                      </span>
                    </div>
                  </button>
                );
              }

              /* Card de Atleta Disponível (2 linhas limpas, sem aperto nem quebra) */
              return (
                <div
                  key={player.id}
                  draggable={canDeployThis}
                  onDragStart={(event) =>
                    canDeployThis && handleDragStart(event, player.id)
                  }
                  onDragEnd={onDragEndPlayer}
                  className={cn(
                    "group flex flex-col gap-2 rounded-xl border p-3 transition-all",
                    isDragging
                      ? "border-primary/70 bg-primary/10 opacity-45"
                      : isArmed
                        ? "border-primary bg-primary/14 shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_20%,transparent)]"
                        : "border-border/75 bg-background/75 hover:border-primary/45 hover:bg-card/85",
                  )}
                >
                  {/* Linha 1: Alça de arrasto + Camisa + Nome + Posição + OVR */}
                  <div className="flex items-center gap-1.5">
                    {canDeployThis && (
                      <div
                        draggable
                        onDragStart={(event) => {
                          event.stopPropagation();
                          handleDragStart(event, player.id);
                        }}
                        onDragEnd={onDragEndPlayer}
                        title={`Arrastar ${player.name} para o gramado`}
                        aria-hidden="true"
                        className="flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground/65 transition-colors hover:bg-card hover:text-primary active:cursor-grabbing"
                      >
                        <GripVertical className="size-3.5" />
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!canDeployThis}
                      onClick={() => onToggleArmPlayer(player.id)}
                      aria-pressed={isArmed}
                      aria-label={
                        isArmed
                          ? `Cancelar seleção de ${player.name}`
                          : `Selecionar ${player.name} (${player.position}, OVR ${player.overall}) para destacar estações no gramado`
                      }
                      className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border/80 bg-card font-heading text-xs font-black tabular-nums text-foreground">
                          {player.shirtNumber}
                        </span>
                        <span className="truncate font-heading text-sm font-black uppercase tracking-tight text-foreground">
                          {player.name}
                        </span>
                        {isArmed && (
                          <Sparkles
                            className="size-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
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

                  {/* Linha 2: Top Atributos PES 6 + Estrelas + Ação Escalar */}
                  <div className="flex items-center justify-between gap-2 border-t border-border/55 pt-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] text-muted-foreground tabular-nums">
                      {topAttrs.map((attr) => (
                        <span key={attr.key} className="whitespace-nowrap">
                          {attr.shortLabel}{" "}
                          <strong className="text-foreground">
                            {attr.value}
                          </strong>
                        </span>
                      ))}
                      <span
                        title={`${player.specialSkills.length} estrelas PES 6 desbloqueadas`}
                        className="inline-flex items-center gap-0.5 whitespace-nowrap text-quaternary"
                      >
                        <Star
                          className="size-2.5 fill-current"
                          aria-hidden="true"
                        />
                        <span>{player.specialSkills.length}</span>
                        <span className="sr-only">
                          {" "}
                          {player.specialSkills.length === 1
                            ? "estrela especial"
                            : "estrelas especiais"}
                        </span>
                      </span>
                    </div>

                    {canDeployThis && bestFreeStation && (
                      <button
                        type="button"
                        onClick={() =>
                          onQuickDeployPlayer(bestFreeStation, player.id)
                        }
                        aria-label={`Escalar ${player.name} em treino`}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-primary/45 bg-primary/12 px-2.5 py-1 font-heading text-[10px] font-black uppercase tracking-wider text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Plus className="size-3" aria-hidden="true" />
                        <span>Escalar</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Rodapé fixo com Dica Tática */}
      <div className="shrink-0 border-t border-border/75 bg-card/65 px-4 py-2.5">
        <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
          {slotsFull
            ? "Todas as vagas do CT estão ocupadas. Conclua ou cancele uma sessão no campo para liberar espaço."
            : "Arraste pela alça até uma estação do gramado ou clique no atleta para iluminar a zona ideal."}
        </p>
      </div>
    </aside>
  );
}
