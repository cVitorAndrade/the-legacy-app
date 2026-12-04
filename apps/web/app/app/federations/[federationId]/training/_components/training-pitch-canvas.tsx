"use client";

import { useEffect, useState, type DragEvent } from "react";
import {
  CheckCircle2,
  Compass,
  Crosshair,
  Flame,
  Footprints,
  Hand,
  Plus,
  Shield,
  Sparkles,
  Star,
  Wand2,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  getCycleUnitLabel,
  getSessionAtStation,
  isIdealStationForPlayer,
  TRAINING_STATION_MAP,
  type ClubTrainingState,
  type FederationTrainingPolicy,
  type TrainingKpiSummary,
  type TrainingRosterPlayer,
  type TrainingSession,
  type TrainingStationDefinition,
  type TrainingStationId,
} from "./training-engine";
import { TrainingPitchSvg } from "./training-pitch-svg";

const STATION_ICONS: Record<TrainingStationId, LucideIcon> = {
  finishing: Crosshair,
  speed_stamina: Flame,
  passing_playmaking: Compass,
  dribbling_wing: Footprints,
  defensive_block: Shield,
  goalkeeping: Hand,
};

const STATION_ACCENT_STYLES: Record<
  TrainingStationDefinition["accent"],
  {
    activeBorder: string;
    activeGlow: string;
    tagBg: string;
    barFill: string;
  }
> = {
  primary: {
    activeBorder: "border-primary/60 hover:border-primary",
    activeGlow:
      "shadow-[0_0_28px_color-mix(in_srgb,var(--primary)_20%,transparent)]",
    tagBg: "border-primary/35 bg-primary/14 text-primary",
    barFill: "bg-primary",
  },
  secondary: {
    activeBorder: "border-secondary/60 hover:border-secondary",
    activeGlow:
      "shadow-[0_0_28px_color-mix(in_srgb,var(--secondary)_20%,transparent)]",
    tagBg: "border-secondary/35 bg-secondary/14 text-secondary",
    barFill: "bg-secondary",
  },
  quaternary: {
    activeBorder: "border-quaternary/60 hover:border-quaternary",
    activeGlow:
      "shadow-[0_0_28px_color-mix(in_srgb,var(--quaternary)_20%,transparent)]",
    tagBg: "border-quaternary/35 bg-quaternary/14 text-quaternary",
    barFill: "bg-quaternary",
  },
  tertiary: {
    activeBorder: "border-tertiary/60 hover:border-tertiary",
    activeGlow:
      "shadow-[0_0_28px_color-mix(in_srgb,var(--tertiary)_20%,transparent)]",
    tagBg: "border-tertiary/35 bg-tertiary/14 text-tertiary",
    barFill: "bg-tertiary",
  },
};

interface OccupiedStationCardProps {
  station: TrainingStationDefinition;
  session: TrainingSession;
  player: TrainingRosterPlayer;
  policy: FederationTrainingPolicy;
  canManage: boolean;
  onHoverEnter: () => void;
  onHoverLeave: () => void;
  onInspectClick: () => void;
  onClaimClick: () => void;
}

function OccupiedStationCard({
  station,
  session,
  player,
  policy,
  canManage,
  onHoverEnter,
  onHoverLeave,
  onInspectClick,
  onClaimClick,
}: OccupiedStationCardProps) {
  const Icon = STATION_ICONS[station.id];
  const accent = STATION_ACCENT_STYLES[station.accent];
  const posStyle = getPlayerPositionStyle(player.position);
  const isReady = session.status === "ready_to_claim";
  const isStarDrill = session.category === "special_skill";
  const progressPct = Math.min(
    100,
    Math.round((session.cyclesCompleted / session.cyclesRequired) * 100),
  );
  const unit = getCycleUnitLabel(policy.progressBy, session.cyclesRequired);
  const remaining = Math.max(
    0,
    session.cyclesRequired - session.cyclesCompleted,
  );
  const statusSummary = isReady
    ? "pronto para aplicar evolução (100%)"
    : `${session.cyclesCompleted} de ${session.cyclesRequired} ${unit} (${progressPct}%)${session.accelerated ? ", regime intensivo" : ""}`;

  return (
    <div
      className="group relative w-full"
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
    >
      {/* Sombra luminosa projetada sobre o gramado */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -bottom-2.5 left-1/2 h-5 w-4/5 -translate-x-1/2 rounded-full blur-md transition-opacity duration-300",
          isReady
            ? "bg-primary/40 opacity-95"
            : station.accent === "secondary"
              ? "bg-secondary/28 opacity-75 group-hover:opacity-100"
              : station.accent === "quaternary"
                ? "bg-quaternary/28 opacity-75 group-hover:opacity-100"
                : "bg-primary/28 opacity-75 group-hover:opacity-100",
        )}
      />

      <div
        className={cn(
          "relative overflow-hidden rounded-xl border bg-card/90 backdrop-blur-xl transition-all duration-200",
          isReady
            ? "border-primary/85 shadow-[0_0_32px_color-mix(in_srgb,var(--primary)_28%,transparent)]"
            : cn(accent.activeBorder, accent.activeGlow),
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "h-0.5 w-full",
            isReady
              ? "bg-linear-to-r from-primary via-quaternary to-primary"
              : isStarDrill
                ? "bg-linear-to-r from-quaternary to-transparent"
                : cn("opacity-85", accent.barFill),
          )}
        />

        <button
          type="button"
          onClick={onInspectClick}
          aria-label={`Inspecionar ${player.name} (${player.position}, OVR ${player.overall}) em ${station.name}: ${session.drillName}, ${statusSummary}`}
          className="flex w-full cursor-pointer flex-col gap-2.5 p-3 text-left transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {/* Cabeçalho da Estação */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "inline-flex min-w-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                isReady
                  ? "border-primary/50 bg-primary/18 text-primary"
                  : accent.tagBg,
              )}
            >
              <Icon className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{station.shortName}</span>
            </span>

            <div className="flex shrink-0 items-center gap-1">
              {session.accelerated && (
                <span
                  title="Sessão em regime intensivo"
                  className="inline-flex items-center rounded-sm border border-quaternary/45 bg-quaternary/15 px-1 py-0.5 font-mono text-[10px] font-bold text-quaternary"
                >
                  <Zap className="size-2.5" aria-hidden="true" />
                </span>
              )}
              <span
                className={cn(
                  "font-mono text-[10px] font-bold tabular-nums",
                  isReady ? "text-primary" : "text-muted-foreground",
                )}
              >
                {isReady
                  ? "100%"
                  : `${session.cyclesCompleted}/${session.cyclesRequired}`}
              </span>
            </div>
          </div>

          {/* Identidade do Atleta em Campo */}
          <div className="flex items-center gap-2.5">
            <div className="relative flex size-10 shrink-0 flex-col items-center justify-center rounded-lg border border-border/80 bg-background/85 shadow-inner">
              <span className="font-heading text-sm font-black leading-none tabular-nums text-foreground">
                {player.shirtNumber}
              </span>
              <span
                className={cn(
                  "mt-0.5 font-heading text-[10px] font-bold uppercase leading-none",
                  posStyle.text,
                )}
              >
                {player.position}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-1.5">
                <p className="truncate font-heading text-sm font-black uppercase tracking-tight text-foreground">
                  {player.name}
                </p>
                <span
                  className={cn(
                    "shrink-0 font-heading text-base font-black leading-none tabular-nums",
                    getRatingTextColor(player.overall),
                  )}
                >
                  {player.overall}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-1">
                {isStarDrill ? (
                  <span className="inline-flex max-w-full items-center gap-1 truncate rounded-sm border border-quaternary/45 bg-quaternary/14 px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary">
                    <Star
                      className="size-2.5 shrink-0 fill-current"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {session.drillShortLabel.replace(/^★\s*/, "")}
                    </span>
                  </span>
                ) : (
                  <span className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-secondary">
                    {session.drillShortLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Progresso Segmentado por Rodada/Semana */}
          <div className="space-y-1">
            <div aria-hidden="true" className="flex gap-1">
              {Array.from({ length: session.cyclesRequired }).map((_, idx) => {
                const filled = idx < session.cyclesCompleted;
                return (
                  <span
                    key={`${session.id}-seg-${idx}`}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors",
                      filled
                        ? isReady
                          ? "bg-primary shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_70%,transparent)]"
                          : isStarDrill
                            ? "bg-quaternary"
                            : accent.barFill
                        : "bg-background/85",
                    )}
                  />
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-muted-foreground tabular-nums">
              <span className="truncate">
                {isReady
                  ? "Ciclo concluído"
                  : `Falta ${remaining} ${getCycleUnitLabel(policy.progressBy, remaining)}`}
              </span>
              <span className="shrink-0">{progressPct}%</span>
            </div>
          </div>
        </button>

        {/* CTA Direto de Homologação quando 100% pronto */}
        {isReady && canManage && (
          <div className="border-t border-primary/30 bg-primary/12 px-2.5 py-2">
            <button
              type="button"
              onClick={onClaimClick}
              aria-label={`Aplicar evolução de ${player.name} (${session.drillName})`}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_35%,transparent)] transition-all hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span>Aplicar Evolução</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface EmptyStationCardProps {
  station: TrainingStationDefinition;
  maxSlots: number;
  canManage: boolean;
  slotsFull: boolean;
  targetPlayer: TrainingRosterPlayer | null;
  isIdealForTarget: boolean;
  isDragOver: boolean;
  onDragEnterStation: () => void;
  onDragLeaveStation: () => void;
  onDropPlayer: (playerId: string | null) => void;
  onHoverEnter: () => void;
  onHoverLeave: () => void;
  onDeployClick: () => void;
}

function EmptyStationCard({
  station,
  maxSlots,
  canManage,
  slotsFull,
  targetPlayer,
  isIdealForTarget,
  isDragOver,
  onDragEnterStation,
  onDragLeaveStation,
  onDropPlayer,
  onHoverEnter,
  onHoverLeave,
  onDeployClick,
}: EmptyStationCardProps) {
  const Icon = STATION_ICONS[station.id];
  const isDisabled = !canManage || slotsFull;
  const highlightTarget = !isDisabled && Boolean(targetPlayer);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (!isDragOver) {
      onDragEnterStation();
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const related = event.relatedTarget as Node | null;
    if (related && event.currentTarget.contains(related)) {
      return;
    }
    onDragLeaveStation();
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    event.preventDefault();
    const droppedPlayerId =
      event.dataTransfer.getData("text/plain") || targetPlayer?.id || null;
    onDropPlayer(droppedPlayerId);
  };

  const slotLimitLabel = `Limite do CT (${maxSlots} ${maxSlots === 1 ? "vaga" : "vagas"})`;

  const buttonAriaLabel = !canManage
    ? `${station.name} em modo somente leitura`
    : slotsFull
      ? `${station.name} indisponível — ${slotLimitLabel}`
      : targetPlayer
        ? `Alocar ${targetPlayer.name} na estação ${station.name}${isIdealForTarget ? " (zona ideal)" : ""}`
        : `Alocar atleta na estação ${station.name}`;

  return (
    <div
      className="relative w-full"
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
      onDragOver={handleDragOver}
      onDragEnter={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <button
        type="button"
        disabled={isDisabled}
        onClick={onDeployClick}
        aria-label={buttonAriaLabel}
        className={cn(
          "group relative flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-3.5 py-4 text-center backdrop-blur-md transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isDisabled
            ? "cursor-not-allowed border-border/55 bg-background/45 opacity-60"
            : isDragOver
              ? "scale-[1.02] cursor-copy border-primary bg-primary/18 shadow-[0_0_32px_color-mix(in_srgb,var(--primary)_32%,transparent)]"
              : highlightTarget && isIdealForTarget
                ? "cursor-pointer border-primary/80 bg-primary/14 shadow-[0_0_24px_color-mix(in_srgb,var(--primary)_22%,transparent)] hover:bg-primary/20"
                : highlightTarget
                  ? "cursor-pointer border-secondary/65 bg-background/72 hover:border-primary/70 hover:bg-card/85"
                  : "cursor-pointer border-border/80 bg-background/60 hover:border-primary/60 hover:bg-card/75",
        )}
      >
        {highlightTarget && isIdealForTarget && targetPlayer && (
          <span className="inline-flex items-center gap-1 rounded-sm border border-primary/50 bg-primary/20 px-1.5 py-0.5 font-heading text-[10px] font-black uppercase tracking-wider text-primary">
            <Sparkles className="size-2.5" aria-hidden="true" />
            <span>Zona Ideal • {targetPlayer.position}</span>
          </span>
        )}

        <div className="flex w-full items-center justify-center gap-2">
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
              isDragOver || (highlightTarget && isIdealForTarget)
                ? "border-primary/60 bg-primary/20 text-primary"
                : "border-border/80 bg-card/80 text-muted-foreground group-hover:border-primary/50 group-hover:text-primary",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>

          <div className="min-w-0 text-left">
            <p className="truncate font-heading text-xs font-black uppercase tracking-wider text-foreground">
              {station.shortName}
            </p>
            <p className="truncate font-sans text-[10px] text-muted-foreground">
              {station.fieldPropLabel}
            </p>
          </div>
        </div>

        <span
          className={cn(
            "mt-1 inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest transition-colors",
            isDisabled
              ? "text-muted-foreground"
              : isDragOver
                ? "text-primary"
                : "text-muted-foreground group-hover:text-primary",
          )}
        >
          {!canManage ? (
            <span>Somente Leitura</span>
          ) : slotsFull ? (
            <span>{slotLimitLabel}</span>
          ) : isDragOver ? (
            <span>Solte para Escalar Aqui</span>
          ) : targetPlayer ? (
            <>
              <Plus className="size-3" aria-hidden="true" />
              <span>Escalar {targetPlayer.name}</span>
            </>
          ) : (
            <>
              <Plus className="size-3" aria-hidden="true" />
              <span>Alocar Estação</span>
            </>
          )}
        </span>
      </button>
    </div>
  );
}

interface TrainingPitchCanvasProps {
  trainingState: ClubTrainingState;
  policy: FederationTrainingPolicy;
  kpiSummary: TrainingKpiSummary;
  canManage: boolean;
  armedPlayer: TrainingRosterPlayer | null;
  draggingPlayerId: string | null;
  onClearArmedPlayer: () => void;
  onOpenDeployModal: (
    stationId: TrainingStationId,
    playerId?: string | null,
  ) => void;
  onInspectSession: (sessionId: string) => void;
  onCompleteSession: (sessionId: string) => void;
  onAutoAssign: () => void;
  onEndDrag: () => void;
}

export function TrainingPitchCanvas({
  trainingState,
  policy,
  kpiSummary,
  canManage,
  armedPlayer,
  draggingPlayerId,
  onClearArmedPlayer,
  onOpenDeployModal,
  onInspectSession,
  onCompleteSession,
  onAutoAssign,
  onEndDrag,
}: TrainingPitchCanvasProps) {
  const [hoveredStationId, setHoveredStationId] =
    useState<TrainingStationId | null>(null);
  const [dragOverState, setDragOverState] = useState<{
    playerId: string;
    stationId: TrainingStationId;
  } | null>(null);

  // Limpa estado residual ao finalizar ou cancelar arrasto com Escape (inclusive re-arrastando o mesmo jogador)
  useEffect(() => {
    if (!draggingPlayerId) {
      setDragOverState(null);
    }
  }, [draggingPlayerId]);

  const effectiveDragOverStationId =
    draggingPlayerId && dragOverState?.playerId === draggingPlayerId
      ? dragOverState.stationId
      : null;

  const draggingPlayer = draggingPlayerId
    ? (trainingState.players.find((p) => p.id === draggingPlayerId) ?? null)
    : null;
  const targetPlayer = draggingPlayer ?? armedPlayer;

  const activeStationIds = new Set<TrainingStationId>();
  const readyStationIds = new Set<TrainingStationId>();
  const recommendedStationIds = new Set<TrainingStationId>();

  const sessionByStation = new Map<TrainingStationId, TrainingSession>();
  const playerById = new Map<string, TrainingRosterPlayer>(
    trainingState.players.map((p) => [p.id, p]),
  );

  for (const stationId of Object.keys(
    TRAINING_STATION_MAP,
  ) as TrainingStationId[]) {
    const sess = getSessionAtStation(trainingState, stationId);
    if (sess) {
      sessionByStation.set(stationId, sess);
      activeStationIds.add(stationId);
      if (sess.status === "ready_to_claim") {
        readyStationIds.add(stationId);
      }
    } else if (
      targetPlayer &&
      isIdealStationForPlayer(stationId, targetPlayer)
    ) {
      recommendedStationIds.add(stationId);
    }
  }

  const slotsFull = kpiSummary.activeSessionsCount >= kpiSummary.maxSlots;
  const cyclePrefix =
    policy.progressBy === "calendar_week" ? "Semana" : "Rodada";

  const renderStation = (stationId: TrainingStationId) => {
    const station = TRAINING_STATION_MAP[stationId];
    const session = sessionByStation.get(stationId) ?? null;
    const player = session ? (playerById.get(session.playerId) ?? null) : null;

    if (session && player) {
      return (
        <OccupiedStationCard
          key={stationId}
          station={station}
          session={session}
          player={player}
          policy={policy}
          canManage={canManage}
          onHoverEnter={() => setHoveredStationId(stationId)}
          onHoverLeave={() =>
            setHoveredStationId((prev) => (prev === stationId ? null : prev))
          }
          onInspectClick={() => onInspectSession(session.id)}
          onClaimClick={() => onCompleteSession(session.id)}
        />
      );
    }

    return (
      <EmptyStationCard
        key={stationId}
        station={station}
        maxSlots={kpiSummary.maxSlots}
        canManage={canManage}
        slotsFull={slotsFull}
        targetPlayer={targetPlayer}
        isIdealForTarget={Boolean(
          targetPlayer && isIdealStationForPlayer(stationId, targetPlayer),
        )}
        isDragOver={effectiveDragOverStationId === stationId}
        onDragEnterStation={() => {
          if (draggingPlayerId) {
            setDragOverState({ playerId: draggingPlayerId, stationId });
          }
          setHoveredStationId(stationId);
        }}
        onDragLeaveStation={() => {
          setDragOverState((prev) =>
            prev?.stationId === stationId ? null : prev,
          );
          setHoveredStationId((prev) => (prev === stationId ? null : prev));
        }}
        onDropPlayer={(droppedId) => {
          setDragOverState(null);
          setHoveredStationId(null);
          onEndDrag();
          onOpenDeployModal(stationId, droppedId);
        }}
        onHoverEnter={() => setHoveredStationId(stationId)}
        onHoverLeave={() =>
          setHoveredStationId((prev) => (prev === stationId ? null : prev))
        }
        onDeployClick={() =>
          onOpenDeployModal(stationId, armedPlayer?.id ?? null)
        }
      />
    );
  };

  return (
    <section
      aria-label="Campo Tático do Centro de Treinamento"
      className="relative flex flex-col overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl"
    >
      {/* Barra Superior do Gramado */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-background/85 px-4 py-3 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/14 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)] motion-safe:animate-pulse"
            />
            <span>Sessão em Campo</span>
          </span>
          <h2 className="font-heading text-xs font-black uppercase tracking-wider text-foreground sm:text-sm">
            {trainingState.trainingGroundName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-sm border border-border/80 bg-card/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-muted-foreground tabular-nums">
            {cyclePrefix} {trainingState.currentCycleNumber}
          </span>
          <span className="hidden rounded-sm border border-border/80 bg-card/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-secondary tabular-nums sm:inline-flex">
            6 Estações Táticas
          </span>
        </div>
      </div>

      {/* Faixa Interativa quando há um jogador armado para alocação */}
      <div role="status" aria-live="polite" aria-atomic="true">
        {armedPlayer && (
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-primary/40 bg-primary/15 px-4 py-2 text-xs">
            <div className="flex items-center gap-2">
              <Sparkles
                className="size-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="font-sans text-foreground">
                Alocando{" "}
                <strong className="font-heading uppercase text-primary">
                  {armedPlayer.name} ({armedPlayer.position})
                </strong>{" "}
                — escolha uma estação livre no gramado (zonas ideais
                destacadas).
              </p>
            </div>
            <button
              type="button"
              onClick={onClearArmedPlayer}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-primary/40 bg-background/70 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3" aria-hidden="true" />
              <span>Cancelar</span>
            </button>
          </div>
        )}
      </div>

      {/* ===== O GRAMADO DO CT (SVG PITCH + 6 ESTAÇÕES EM 5 SETORES REAIS) ===== */}
      <div className="relative flex min-h-[900px] flex-1 flex-col overflow-hidden bg-background sm:min-h-[980px] lg:min-h-[1060px]">
        <TrainingPitchSvg
          activeStations={activeStationIds}
          readyStations={readyStationIds}
          recommendedStations={recommendedStationIds}
          hoveredStationId={effectiveDragOverStationId ?? hoveredStationId}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-3 z-10 flex justify-between font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60"
        >
          <span>Setor Ofensivo • Ataque</span>
          <span className="hidden sm:inline">Iluminação Noturna • CT</span>
        </div>

        {/* Formação Espacial Real de Estádio (Máx. 2 colunas por faixa — zero esmagamento) */}
        <div className="relative z-10 flex flex-1 flex-col justify-between gap-7 px-4 pb-10 pt-11 sm:gap-9 sm:px-7 md:px-10 lg:group-data-[state=expanded]/sidebar-wrapper:px-4 xl:group-data-[state=expanded]/sidebar-wrapper:px-8">
          {/* ZONA 1: Grande Área Ofensiva — Finalização & Bola Parada */}
          <div className="mx-auto w-full max-w-[300px]">
            {renderStation("finishing")}
          </div>

          {/* ZONA 2: Corredores Laterais — Velocidade (Esq.) e Drible 1×1 (Dir.) */}
          <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-2 sm:gap-6 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
            <div className="mx-auto w-full max-w-[300px] sm:mx-0 sm:mr-auto md:group-data-[state=expanded]/sidebar-wrapper:mx-auto xl:group-data-[state=expanded]/sidebar-wrapper:mx-0 xl:group-data-[state=expanded]/sidebar-wrapper:mr-auto">
              {renderStation("speed_stamina")}
            </div>
            <div className="mx-auto w-full max-w-[300px] sm:mx-0 sm:ml-auto md:group-data-[state=expanded]/sidebar-wrapper:mx-auto xl:group-data-[state=expanded]/sidebar-wrapper:mx-0 xl:group-data-[state=expanded]/sidebar-wrapper:ml-auto">
              {renderStation("dribbling_wing")}
            </div>
          </div>

          {/* ZONA 3: Círculo Central — Rondo & Armação Tática */}
          <div className="mx-auto w-full max-w-[300px]">
            {renderStation("passing_playmaking")}
          </div>

          {/* ZONA 4: Entrada da Área Defensiva — Bloco Defensivo & Cobertura */}
          <div className="mx-auto w-full max-w-[300px]">
            {renderStation("defensive_block")}
          </div>

          {/* ZONA 5: Pequena Área — Estação de Goleiros */}
          <div className="mx-auto w-full max-w-[300px]">
            {renderStation("goalkeeping")}
          </div>
        </div>
      </div>

      {/* ===== TELEMETRIA INFERIOR DO GRAMADO ===== */}
      <div className="relative z-20 flex flex-col gap-3 border-t border-border/80 bg-card/85 px-4 py-3.5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between lg:group-data-[state=expanded]/sidebar-wrapper:flex-col lg:group-data-[state=expanded]/sidebar-wrapper:items-stretch xl:group-data-[state=expanded]/sidebar-wrapper:flex-row xl:group-data-[state=expanded]/sidebar-wrapper:items-center">
        <div className="grid flex-1 grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-5">
          {/* Vagas Ativas */}
          <div className="min-w-0 space-y-1">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Vagas no Campo
            </p>
            <div className="flex items-center gap-2">
              <span className="font-heading text-lg font-black leading-none tabular-nums text-primary">
                {String(kpiSummary.activeSessionsCount).padStart(2, "0")}
                <span className="text-xs font-bold text-muted-foreground">
                  /{String(kpiSummary.maxSlots).padStart(2, "0")}
                </span>
              </span>
              <div aria-hidden="true" className="flex gap-1">
                {Array.from({ length: kpiSummary.maxSlots }).map((_, idx) => (
                  <span
                    key={`slot-pip-${idx}`}
                    className={cn(
                      "h-2 w-2.5 rounded-[2px]",
                      idx < kpiSummary.activeSessionsCount
                        ? "bg-primary shadow-[0_0_6px_color-mix(in_srgb,var(--primary)_60%,transparent)]"
                        : "border border-border/80 bg-background",
                    )}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Carga / Intensidade do CT */}
          <div className="min-w-0 space-y-1">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Carga do CT
            </p>
            <div className="flex items-center gap-2">
              <span className="font-heading text-sm font-black leading-none tabular-nums text-foreground">
                {kpiSummary.squadIntensityPercent}%
              </span>
              <span
                className={cn(
                  "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                  kpiSummary.intensityLabel === "Intenso"
                    ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                    : kpiSummary.intensityLabel === "Ideal"
                      ? "border-primary/40 bg-primary/12 text-primary"
                      : "border-secondary/40 bg-secondary/12 text-secondary",
                )}
              >
                {kpiSummary.intensityLabel}
              </span>
            </div>
          </div>

          {/* Prontos p/ Homologar */}
          {kpiSummary.readyToClaimCount > 0 && (
            <div className="col-span-2 flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/12 px-2.5 py-1.5 sm:col-span-1">
              <CheckCircle2
                className="size-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span className="font-heading text-[10px] font-black uppercase tracking-wider text-primary tabular-nums">
                {kpiSummary.readyToClaimCount}{" "}
                {kpiSummary.readyToClaimCount === 1
                  ? "Evolução Pronta"
                  : "Evoluções Prontas"}
              </span>
            </div>
          )}
        </div>

        {/* Botão Auxiliar Técnico (Auto-Alocar) */}
        {canManage && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={slotsFull || kpiSummary.availablePlayersCount === 0}
            onClick={onAutoAssign}
            className="h-9 shrink-0 cursor-pointer gap-1.5 border-primary/45 bg-primary/10 px-3.5 font-heading text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/20 hover:text-primary disabled:opacity-45"
          >
            <Wand2 className="size-3.5" aria-hidden="true" />
            <span>Auto-Alocar Auxiliar</span>
          </Button>
        )}
      </div>
    </section>
  );
}
