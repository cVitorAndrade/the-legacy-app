"use client";

import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Crown,
  Dumbbell,
  Eye,
  Lock,
  Move,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  derivePes6RoleFromCoords,
  evaluatePlayerAtRole,
  FORMATION_MAP,
  FORMATIONS_CATALOG,
  GAME_PLAN_META,
  getPlayerSetPieceBadges,
  type FormationId,
  type GamePlanId,
  type PitchSlotAssignment,
  type PlayerFormArrow,
  type SquadGamePlan,
  type SquadKpiSummary,
  type SquadPlayer,
  type TacticalRoleCode,
} from "./squad-engine";
import { SquadPitchSvg } from "./squad-pitch-svg";
import type { PitchInteractionMode } from "./use-federation-squad";

export const LEGACY_PLAYER_DND_MIME = "application/x-legacy-player";

const DRAG_ACTIVATION_THRESHOLD_PX = 4;

function toVisualPitchX(logicalX: number): number {
  return 4 + logicalX * 0.92;
}

function fromVisualPitchX(visualPct: number): number {
  return (visualPct - 4) / 0.92;
}

function FormArrowBadge({ form }: { form: PlayerFormArrow }) {
  switch (form) {
    case "up":
      return (
        <span
          title="Condição física PES 6: Excelente (↑)"
          className="inline-flex size-4 items-center justify-center rounded-sm bg-primary/20 text-primary"
        >
          <ArrowUp className="size-2.5 stroke-[2.75]" aria-hidden="true" />
        </span>
      );
    case "slight_up":
      return (
        <span
          title="Condição física PES 6: Boa (↗)"
          className="inline-flex size-4 items-center justify-center rounded-sm bg-secondary/18 text-secondary"
        >
          <ArrowUpRight className="size-2.5 stroke-[2.75]" aria-hidden="true" />
        </span>
      );
    case "flat":
      return (
        <span
          title="Condição física PES 6: Normal (→)"
          className="inline-flex size-4 items-center justify-center rounded-sm bg-muted/80 text-muted-foreground"
        >
          <ArrowRight className="size-2.5 stroke-[2.5]" aria-hidden="true" />
        </span>
      );
    case "slight_down":
      return (
        <span
          title="Condição física PES 6: Abaixo (↘)"
          className="inline-flex size-4 items-center justify-center rounded-sm bg-quaternary/18 text-quaternary"
        >
          <ArrowDownRight
            className="size-2.5 stroke-[2.75]"
            aria-hidden="true"
          />
        </span>
      );
    case "down":
      return (
        <span
          title="Condição física PES 6: Desgastado (↓)"
          className="inline-flex size-4 items-center justify-center rounded-sm bg-tertiary/20 text-tertiary"
        >
          <ArrowDown className="size-2.5 stroke-[2.75]" aria-hidden="true" />
        </span>
      );
  }
}

interface LivePositionDrag {
  slotId: string;
  x: number;
  y: number;
  role: TacticalRoleCode;
  snappedCenter: boolean;
}

interface PendingPointerDrag {
  slotId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  active: boolean;
}

interface SquadPitchCanvasProps {
  activePlan: SquadGamePlan;
  players: SquadPlayer[];
  kpiSummary: SquadKpiSummary;
  canManage: boolean;
  pitchMode: PitchInteractionMode;
  onPitchModeChange: (mode: PitchInteractionMode) => void;
  armedPlayer: SquadPlayer | null;
  draggingPlayerId: string | null;
  onClearArmedPlayer: () => void;
  onToggleArmPlayer: (playerId: string) => void;
  onDragStartPlayer: (playerId: string) => void;
  onDragEndPlayer: () => void;
  onSwitchPlan: (planId: GamePlanId) => void;
  onChangeFormation: (formationId: FormationId) => void;
  onAssignOrSwapToSlot: (playerId: string, targetSlotId: string) => void;
  onRepositionSlot: (slotId: string, x: number, y: number) => void;
  onResetPositions: () => void;
  onApplyBestLineup: () => void;
  onApplyBestFormation: () => void;
  onInspectPlayer: (playerId: string) => void;
}

export function SquadPitchCanvas({
  activePlan,
  players,
  kpiSummary,
  canManage,
  pitchMode,
  onPitchModeChange,
  armedPlayer,
  draggingPlayerId,
  onClearArmedPlayer,
  onToggleArmPlayer,
  onDragStartPlayer,
  onDragEndPlayer,
  onSwitchPlan,
  onChangeFormation,
  onAssignOrSwapToSlot,
  onRepositionSlot,
  onResetPositions,
  onApplyBestLineup,
  onApplyBestFormation,
  onInspectPlayer,
}: SquadPitchCanvasProps) {
  const pitchRef = useRef<HTMLDivElement | null>(null);
  const pendingPointerRef = useRef<PendingPointerDrag | null>(null);
  const didDragRef = useRef(false);

  const [dragOverSlotId, setDragOverSlotId] = useState<string | null>(null);
  const [liveDrag, setLiveDrag] = useState<LivePositionDrag | null>(null);

  useEffect(() => {
    if (!draggingPlayerId) {
      setDragOverSlotId(null);
    }
  }, [draggingPlayerId]);

  const playerById = new Map<string, SquadPlayer>(
    players.map((player) => [player.id, player]),
  );

  const draggingPlayer = draggingPlayerId
    ? (playerById.get(draggingPlayerId) ?? null)
    : null;
  const targetPlayer = draggingPlayer ?? armedPlayer;
  const currentFormation = FORMATION_MAP[activePlan.formationId];
  const isPositionMode = pitchMode === "position";

  const computeCoordsFromClientPoint = (clientX: number, clientY: number) => {
    const rect = pitchRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    const visualX = ((clientX - rect.left) / rect.width) * 100;
    const rawX = fromVisualPitchX(visualX);
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const clampedX = Math.max(10, Math.min(90, Math.round(rawX)));
    const snappedCenter = Math.abs(clampedX - 50) <= 2;
    const finalX = snappedCenter ? 50 : clampedX;
    const finalY = Math.max(12, Math.min(82, Math.round(rawY)));
    return {
      x: finalX,
      y: finalY,
      role: derivePes6RoleFromCoords(finalX, finalY, false),
      snappedCenter,
    };
  };

  const handleTokenPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
    slot: PitchSlotAssignment,
  ) => {
    if (!canManage || !isPositionMode || slot.defaultRole === "GK") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const targetEl = event.target as HTMLElement | null;
    if (targetEl?.closest("[data-inspect-trigger='true']")) return;

    didDragRef.current = false;
    pendingPointerRef.current = {
      slotId: slot.slotId,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      active: false,
    };
  };

  const handleTokenPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>,
    slot: PitchSlotAssignment,
  ) => {
    const pending = pendingPointerRef.current;
    if (
      !pending ||
      pending.slotId !== slot.slotId ||
      pending.pointerId !== event.pointerId
    ) {
      return;
    }

    if (!pending.active) {
      const dist = Math.hypot(
        event.clientX - pending.startClientX,
        event.clientY - pending.startClientY,
      );
      if (dist < DRAG_ACTIVATION_THRESHOLD_PX) return;
      pending.active = true;
      didDragRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    const coords = computeCoordsFromClientPoint(event.clientX, event.clientY);
    if (!coords) return;
    setLiveDrag({
      slotId: slot.slotId,
      x: coords.x,
      y: coords.y,
      role: coords.role,
      snappedCenter: coords.snappedCenter,
    });
  };

  const handleTokenPointerUp = (
    event: ReactPointerEvent<HTMLDivElement>,
    slot: PitchSlotAssignment,
  ) => {
    const pending = pendingPointerRef.current;
    if (
      !pending ||
      pending.slotId !== slot.slotId ||
      pending.pointerId !== event.pointerId
    ) {
      return;
    }

    const wasDragging = pending.active;
    pendingPointerRef.current = null;

    if (!wasDragging) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const finalCoords =
      computeCoordsFromClientPoint(event.clientX, event.clientY) ??
      (liveDrag?.slotId === slot.slotId ? liveDrag : null);
    setLiveDrag(null);

    if (finalCoords && (finalCoords.x !== slot.x || finalCoords.y !== slot.y)) {
      onRepositionSlot(slot.slotId, finalCoords.x, finalCoords.y);
    }
  };

  const handleTokenPointerCancel = (
    event: ReactPointerEvent<HTMLDivElement>,
    slot: PitchSlotAssignment,
  ) => {
    const pending = pendingPointerRef.current;
    if (pending && pending.slotId === slot.slotId) {
      if (event.currentTarget.hasPointerCapture(pending.pointerId)) {
        event.currentTarget.releasePointerCapture(pending.pointerId);
      }
      pendingPointerRef.current = null;
    }
    setLiveDrag((prev) => (prev?.slotId === slot.slotId ? null : prev));
  };

  const handleTokenKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    slot: PitchSlotAssignment,
  ) => {
    if (!canManage || !isPositionMode || slot.defaultRole === "GK") return;
    const step = event.shiftKey ? 6 : 3;
    let nextX = slot.x;
    let nextY = slot.y;

    if (event.key === "ArrowLeft") nextX -= step;
    else if (event.key === "ArrowRight") nextX += step;
    else if (event.key === "ArrowUp") nextY -= step;
    else if (event.key === "ArrowDown") nextY += step;
    else return;

    event.preventDefault();
    onRepositionSlot(slot.slotId, nextX, nextY);
  };

  const isLegacyPlayerDrag = (event: DragEvent<HTMLDivElement>) =>
    Boolean(draggingPlayerId) ||
    event.dataTransfer.types.includes(LEGACY_PLAYER_DND_MIME);

  const handleSlotDragStart = (
    event: DragEvent<HTMLDivElement>,
    playerId: string,
  ) => {
    if (!canManage || isPositionMode) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData(LEGACY_PLAYER_DND_MIME, playerId);
    event.dataTransfer.setData("text/plain", playerId);
    event.dataTransfer.effectAllowed = "move";
    onDragStartPlayer(playerId);
  };

  const handleSlotDragOver = (
    event: DragEvent<HTMLDivElement>,
    slotId: string,
  ) => {
    if (!canManage || isPositionMode || !isLegacyPlayerDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverSlotId !== slotId) {
      setDragOverSlotId(slotId);
    }
  };

  const handleSlotDragLeave = (
    event: DragEvent<HTMLDivElement>,
    slotId: string,
  ) => {
    const related = event.relatedTarget as Node | null;
    if (related && event.currentTarget.contains(related)) return;
    setDragOverSlotId((prev) => (prev === slotId ? null : prev));
  };

  const handleSlotDrop = (
    event: DragEvent<HTMLDivElement>,
    slotId: string,
  ) => {
    if (!canManage || isPositionMode || !isLegacyPlayerDrag(event)) return;
    event.preventDefault();
    const droppedId =
      event.dataTransfer.getData(LEGACY_PLAYER_DND_MIME) ||
      draggingPlayerId ||
      null;
    setDragOverSlotId(null);
    onDragEndPlayer();
    if (droppedId) {
      onAssignOrSwapToSlot(droppedId, slotId);
    }
  };

  const handleSlotClick = (
    slot: PitchSlotAssignment,
    player: SquadPlayer | null,
  ) => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    if (isPositionMode) {
      if (player) onInspectPlayer(player.id);
      return;
    }

    if (!canManage) {
      if (player) onInspectPlayer(player.id);
      return;
    }

    if (armedPlayer) {
      if (player && armedPlayer.id === player.id) {
        onClearArmedPlayer();
      } else {
        onAssignOrSwapToSlot(armedPlayer.id, slot.slotId);
      }
      return;
    }

    if (player) {
      onToggleArmPlayer(player.id);
    }
  };

  return (
    <section
      aria-label="Prancheta Tática e Gramado da Escalação"
      className="relative flex flex-col overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl"
    >
      {/* ===== BARRA SUPERIOR: PLANOS DE JOGO + FORMAÇÃO + MODO DE INTERAÇÃO ===== */}
      <div className="relative z-20 flex flex-col gap-3 border-b border-border/75 bg-background/85 px-4 py-3 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Seletor de Planos de Jogo (Plano A / B / C) */}
          <div
            role="group"
            aria-label="Alternar Plano de Jogo"
            className="flex flex-wrap items-center gap-1.5"
          >
            {GAME_PLAN_META.map((meta) => {
              const isSelected = activePlan.id === meta.id;
              return (
                <button
                  key={meta.id}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={!canManage}
                  onClick={() => onSwitchPlan(meta.id)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-heading text-[10px] font-black uppercase tracking-wider transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                    isSelected
                      ? meta.id === "plan_a"
                        ? "border-primary/65 bg-primary/15 text-primary shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                        : meta.id === "plan_b"
                          ? "border-quaternary/65 bg-quaternary/15 text-quaternary"
                          : "border-secondary/65 bg-secondary/15 text-secondary"
                      : "border-border/75 bg-card/75 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      isSelected
                        ? meta.id === "plan_a"
                          ? "bg-primary"
                          : meta.id === "plan_b"
                            ? "bg-quaternary"
                            : "bg-secondary"
                        : "bg-muted-foreground/50",
                    )}
                  />
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Seletor de Formação + Toggle Trocar / Posição Livre */}
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={activePlan.formationId}
              disabled={!canManage}
              onValueChange={(val) => onChangeFormation(val as FormationId)}
            >
              <SelectTrigger
                aria-label="Selecionar formação tática"
                className="h-8 w-[196px] border-border/80 bg-card/90 font-heading text-[11px] font-black uppercase tracking-wider text-foreground"
              >
                <SelectValue placeholder="Formação" />
              </SelectTrigger>
              <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                {FORMATIONS_CATALOG.map((formation) => (
                  <SelectItem
                    key={formation.id}
                    value={formation.id}
                    className="font-heading text-xs font-bold uppercase tracking-wider"
                  >
                    {formation.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canManage && (
              <div
                role="group"
                aria-label="Modo de edição no gramado"
                className="inline-flex items-center rounded-lg border border-border/80 bg-card/85 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={!isPositionMode}
                  onClick={() => onPitchModeChange("swap")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    !isPositionMode
                      ? "bg-primary/18 text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <ArrowLeftRight className="size-3" aria-hidden="true" />
                  <span>Trocar</span>
                </button>
                <button
                  type="button"
                  aria-pressed={isPositionMode}
                  onClick={() => onPitchModeChange("position")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isPositionMode
                      ? "bg-secondary/18 text-secondary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Move className="size-3" aria-hidden="true" />
                  <span>Posição Livre</span>
                </button>
              </div>
            )}

            {canManage && kpiSummary.hasCustomPositions && (
              <button
                type="button"
                onClick={onResetPositions}
                title="Restaurar coordenadas padrão da formação"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-card/80 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:border-secondary/60 hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                <span className="hidden sm:inline">Restaurar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ===== FAIXA CONTEXTUAL: MODO POSIÇÃO LIVRE OU JOGADOR ARMADO ===== */}
      <div role="status" aria-live="polite" aria-atomic="true">
        {isPositionMode ? (
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-secondary/40 bg-secondary/12 px-4 py-2 text-xs">
            <div className="flex items-center gap-2">
              <Move
                className="size-3.5 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <p className="font-sans text-foreground">
                <strong className="font-heading uppercase text-secondary">
                  Posição Livre (PES 6)
                </strong>{" "}
                — arraste qualquer atleta de linha no gramado (ou foque e use as
                setas) para recalcular a função. Clique no atleta para abrir a
                ficha.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onPitchModeChange("swap")}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-secondary/45 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary transition-colors hover:bg-secondary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Concluir Ajuste</span>
            </button>
          </div>
        ) : armedPlayer ? (
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-primary/40 bg-primary/14 px-4 py-2 text-xs">
            <div className="flex items-center gap-2">
              <Sparkles
                className="size-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="font-sans text-foreground">
                Selecionado:{" "}
                <strong className="font-heading uppercase text-primary">
                  {armedPlayer.name} ({armedPlayer.position} • OVR{" "}
                  {armedPlayer.overall})
                </strong>{" "}
                — clique em uma vaga no campo ou atleta no banco para trocar.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onInspectPlayer(armedPlayer.id)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-secondary/50 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary transition-colors hover:bg-secondary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Eye className="size-3" aria-hidden="true" />
                <span>Ver Ficha</span>
              </button>
              <button
                type="button"
                onClick={onClearArmedPlayer}
                className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-primary/40 bg-background/70 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3" aria-hidden="true" />
                <span>Cancelar</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* ===== O GRAMADO TÁTICO (@container garante zero sobreposição em qualquer largura) ===== */}
      <div
        ref={pitchRef}
        className={cn(
          "@container relative min-h-[640px] flex-1 select-none overflow-hidden bg-background sm:min-h-[740px] lg:min-h-[800px]",
          isPositionMode && "touch-none",
        )}
      >
        <SquadPitchSvg
          showPositionZones={isPositionMode}
          showCenterSnapLine={Boolean(liveDrag?.snappedCenter)}
          activeSlotCoords={
            liveDrag
              ? { x: toVisualPitchX(liveDrag.x), y: liveDrag.y }
              : null
          }
        />

        {/* Rótulos técnicos discretos no gramado */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-5 top-3 z-10 flex justify-between font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground/65"
        >
          <span>
            {currentFormation.shortName}
            {kpiSummary.hasCustomPositions ? " • Personalizada" : ""}
          </span>
          <span className="hidden sm:inline">
            {isPositionMode ? "Grade de Zonas PES 6" : activePlan.name}
          </span>
        </div>

        {/* 11 Posições Táticas */}
        {activePlan.slots.map((slot) => {
          const isBeingRepositioned = liveDrag?.slotId === slot.slotId;
          const displayX = isBeingRepositioned ? liveDrag.x : slot.x;
          const displayY = isBeingRepositioned ? liveDrag.y : slot.y;
          const displayRole = isBeingRepositioned ? liveDrag.role : slot.role;
          const visualLeftPct = toVisualPitchX(displayX);

          const player = slot.playerId
            ? (playerById.get(slot.playerId) ?? null)
            : null;
          const posStyle = getPlayerPositionStyle(displayRole);
          const evaluation = player
            ? evaluatePlayerAtRole(player, displayRole)
            : null;

          // Preview de afinidade quando há um atleta armado ou sendo arrastado
          const incomingPreview =
            !isPositionMode &&
            targetPlayer &&
            targetPlayer.id !== player?.id
              ? evaluatePlayerAtRole(targetPlayer, displayRole)
              : null;

          const isArmedSelf = Boolean(player && armedPlayer?.id === player.id);
          const isDragOver = !isPositionMode && dragOverSlotId === slot.slotId;
          const isDraggingSelf = Boolean(
            player && draggingPlayerId === player.id,
          );
          const isGkLocked = isPositionMode && slot.defaultRole === "GK";

          const setPieceBadges = player
            ? getPlayerSetPieceBadges(player.id, activePlan.setPieces)
            : [];
          const isCaptain = setPieceBadges.includes("C");

          const fitBarClass =
            evaluation?.fit === "natural"
              ? "bg-primary"
              : evaluation?.fit === "adapted"
                ? "bg-secondary"
                : evaluation?.fit === "improvised"
                  ? "bg-quaternary"
                  : "bg-tertiary";

          const slotAriaLabel = player
            ? isPositionMode
              ? isGkLocked
                ? `${player.name}, goleiro fixo na pequena área`
                : `Reposicionar ${player.name} (${displayRole}, OVR ${evaluation?.effectiveOverall ?? player.overall}) com as setas ou clique para abrir ficha`
              : incomingPreview && armedPlayer
                ? `Trocar ${player.name} em ${displayRole} por ${armedPlayer.name} (OVR projetado ${incomingPreview.effectiveOverall}, ${incomingPreview.fitLabel})`
                : `${player.name}, posição ${displayRole}, OVR efetivo ${evaluation?.effectiveOverall ?? player.overall}${isCaptain ? ", capitão" : ""}`
            : `Vaga vazia de ${displayRole}`;

          return (
            <div
              key={slot.slotId}
              style={{ left: `${visualLeftPct}%`, top: `${displayY}%` }}
              draggable={Boolean(canManage && !isPositionMode && player)}
              onDragStart={(e) =>
                player && handleSlotDragStart(e, player.id)
              }
              onDragEnd={onDragEndPlayer}
              onDragOver={(e) => handleSlotDragOver(e, slot.slotId)}
              onDragEnter={(e) => handleSlotDragOver(e, slot.slotId)}
              onDragLeave={(e) => handleSlotDragLeave(e, slot.slotId)}
              onDrop={(e) => handleSlotDrop(e, slot.slotId)}
              onPointerDown={(e) => handleTokenPointerDown(e, slot)}
              onPointerMove={(e) => handleTokenPointerMove(e, slot)}
              onPointerUp={(e) => handleTokenPointerUp(e, slot)}
              onPointerCancel={(e) => handleTokenPointerCancel(e, slot)}
              onLostPointerCapture={(e) => handleTokenPointerCancel(e, slot)}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 transition-[box-shadow,transform,opacity] duration-150",
                isBeingRepositioned
                  ? "z-40 scale-105 cursor-grabbing"
                  : isArmedSelf || isDragOver
                    ? "z-30 scale-[1.04]"
                    : "z-20 hover:z-30",
                isDraggingSelf && "opacity-45",
                isPositionMode && !isGkLocked && "cursor-grab",
                isGkLocked && "cursor-not-allowed",
              )}
            >
              {/* Pill flutuante ao arrastar em Posição Livre */}
              {isBeingRepositioned && (
                <div className="pointer-events-none absolute -top-7 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-md border border-secondary/70 bg-background/95 px-2 py-0.5 font-mono text-[10px] font-bold text-secondary shadow-lg">
                  <span>{displayRole}</span>
                  {evaluation && (
                    <span
                      className={getRatingTextColor(
                        evaluation.effectiveOverall,
                      )}
                    >
                      • {evaluation.effectiveOverall}
                    </span>
                  )}
                </div>
              )}

              {/* Preview de compatibilidade para atleta armado / arrastado */}
              {incomingPreview &&
                (incomingPreview.fit === "natural" ||
                  incomingPreview.fit === "adapted" ||
                  isDragOver) && (
                  <div
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-black uppercase shadow-md tabular-nums",
                      incomingPreview.fit === "natural"
                        ? "border-primary/70 bg-background/95 text-primary"
                        : incomingPreview.fit === "adapted"
                          ? "border-secondary/70 bg-background/95 text-secondary"
                          : incomingPreview.fit === "improvised"
                            ? "border-quaternary/70 bg-background/95 text-quaternary"
                            : "border-tertiary/70 bg-background/95 text-tertiary",
                    )}
                  >
                    {incomingPreview.effectiveOverall}{" "}
                    {incomingPreview.fit === "natural"
                      ? "Ideal"
                      : incomingPreview.delta < 0
                        ? `(${incomingPreview.delta})`
                        : ""}
                  </div>
                )}

              <div
                className={cn(
                  "group relative w-[62px] overflow-hidden rounded-xl border bg-card/92 backdrop-blur-xl transition-all @[400px]:w-[74px] @[490px]:w-[86px] @[590px]:w-[100px] @[720px]:w-[114px]",
                  isBeingRepositioned
                    ? "border-secondary shadow-[0_0_28px_color-mix(in_srgb,var(--secondary)_35%,transparent)]"
                    : isDragOver
                      ? "border-primary bg-primary/16 shadow-[0_0_28px_color-mix(in_srgb,var(--primary)_36%,transparent)]"
                      : isArmedSelf
                        ? "border-primary shadow-[0_0_24px_color-mix(in_srgb,var(--primary)_30%,transparent)]"
                        : incomingPreview?.fit === "natural"
                          ? "border-primary/75 shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_22%,transparent)]"
                          : isPositionMode && !isGkLocked
                            ? "border-secondary/65 hover:border-secondary"
                            : evaluation?.fit === "out_of_position"
                              ? "border-tertiary/70 hover:border-tertiary"
                              : evaluation?.fit === "improvised"
                                ? "border-quaternary/60 hover:border-quaternary"
                                : "border-border/90 hover:border-primary/65",
                )}
              >
                {/* Barra superior de afinidade posicional */}
                <div
                  aria-hidden="true"
                  className={cn(
                    "h-0.5 w-full",
                    evaluation ? fitBarClass : "bg-muted-foreground/30",
                  )}
                />

                <button
                  type="button"
                  onClick={() => handleSlotClick(slot, player)}
                  onKeyDown={(e) => handleTokenKeyDown(e, slot)}
                  aria-pressed={!isPositionMode ? isArmedSelf : undefined}
                  aria-label={slotAriaLabel}
                  className={cn(
                    "flex w-full flex-col gap-0.5 px-1.5 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring @[590px]:gap-1 @[590px]:px-2",
                    isPositionMode && !isGkLocked
                      ? "cursor-grab active:cursor-grabbing"
                      : isGkLocked
                        ? "cursor-not-allowed"
                        : "cursor-pointer",
                  )}
                >
                  {/* Linha 1: Posição do Slot + Ícones + OVR Efetivo */}
                  <div className="flex w-full items-center justify-between gap-0.5">
                    <span
                      className={cn(
                        "rounded-sm border px-1 py-0.5 font-heading text-[8px] font-black uppercase leading-none @[490px]:text-[9px]",
                        posStyle.bg,
                        posStyle.border,
                        posStyle.text,
                      )}
                    >
                      {displayRole}
                    </span>

                    <div className="flex items-center gap-0.5">
                      {isCaptain && (
                        <span
                          title="Capitão da equipe"
                          className="hidden items-center rounded-sm border border-quaternary/50 bg-quaternary/18 px-0.5 py-0.5 font-heading text-[8px] font-black leading-none text-quaternary @[590px]:inline-flex"
                        >
                          <Crown className="size-2.5" aria-hidden="true" />
                        </span>
                      )}
                      {isGkLocked && (
                        <Lock
                          className="size-2.5 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      {evaluation && (
                        <span
                          className={cn(
                            "font-heading text-xs font-black leading-none tabular-nums @[490px]:text-sm @[720px]:text-base",
                            getRatingTextColor(evaluation.effectiveOverall),
                          )}
                        >
                          {evaluation.effectiveOverall}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Linha 2: Camisa + Nome */}
                  <div className="flex w-full items-center gap-1">
                    {player ? (
                      <>
                        <span className="hidden font-mono text-[10px] font-bold text-muted-foreground tabular-nums @[590px]:inline">
                          {player.shirtNumber}
                        </span>
                        <span className="truncate font-heading text-[10px] font-black uppercase tracking-tight text-foreground @[590px]:text-[11px] @[720px]:text-xs">
                          {player.name}
                        </span>
                      </>
                    ) : (
                      <span className="truncate font-sans text-[10px] text-muted-foreground">
                        Livre
                      </span>
                    )}
                  </div>

                  {/* Linha 3: Condição física + Delta / Status */}
                  {player && evaluation && (
                    <div className="hidden w-full items-center justify-between gap-1 pt-0.5 @[490px]:flex">
                      <div className="flex items-center gap-1">
                        <FormArrowBadge form={player.formArrow} />
                        {player.isTrainingActive && (
                          <span
                            title={`Em treino no CT (${player.trainingDrillLabel ?? "Ativo"})`}
                            className="inline-flex size-4 items-center justify-center rounded-sm bg-primary/15 text-primary"
                          >
                            <Dumbbell className="size-2.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>

                      {evaluation.delta < -2 ? (
                        <span
                          title={`${evaluation.fitLabel} (${evaluation.delta} OVR)`}
                          className={cn(
                            "rounded-sm px-1 font-mono text-[9px] font-bold tabular-nums",
                            evaluation.fit === "out_of_position"
                              ? "bg-tertiary/20 text-tertiary"
                              : "bg-quaternary/18 text-quaternary",
                          )}
                        >
                          {evaluation.delta}
                        </span>
                      ) : slot.isCustomPosition ? (
                        <span className="font-mono text-[8px] font-bold uppercase text-secondary">
                          LIVRE
                        </span>
                      ) : (
                        <span className="font-mono text-[9px] font-semibold uppercase text-muted-foreground/80">
                          {player.position}
                        </span>
                      )}
                    </div>
                  )}
                </button>

                {/* Botão Raio-X (24×24px, na base direita sem cobrir OVR e sem interceptar toques invisível) */}
                {player && (
                  <button
                    type="button"
                    data-inspect-trigger="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectPlayer(player.id);
                    }}
                    title={`Abrir Raio-X de ${player.name}`}
                    aria-label={`Abrir ficha PES 6 de ${player.name}`}
                    className="pointer-events-none absolute bottom-1 right-1 hidden size-6 cursor-pointer items-center justify-center rounded-md border border-border/80 bg-background/95 text-muted-foreground opacity-0 transition-opacity hover:border-primary/60 hover:text-primary focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:pointer-events-auto group-hover:opacity-100 @[590px]:flex"
                  >
                    <Eye className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ===== BARRA DE TELEMETRIA TÁTICA INFERIOR + BOTÕES DE MELHOR ESCALAÇÃO ===== */}
      <div className="relative z-20 flex flex-col gap-3 border-t border-border/80 bg-card/85 px-4 py-3.5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between md:group-data-[state=expanded]/sidebar-wrapper:flex-col md:group-data-[state=expanded]/sidebar-wrapper:items-stretch xl:group-data-[state=expanded]/sidebar-wrapper:flex-row xl:group-data-[state=expanded]/sidebar-wrapper:items-center">
        {/* KPIs de Força dos 11 Titulares (ATA / MEI / DEF / Afinidade) */}
        <div className="flex flex-wrap items-center gap-3.5 sm:gap-5">
          <div className="space-y-0.5">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              OVR Titular
            </p>
            <div className="flex items-baseline gap-1.5">
              <span
                className={cn(
                  "font-heading text-2xl font-black leading-none tabular-nums",
                  getRatingTextColor(kpiSummary.startingOverall),
                )}
              >
                {kpiSummary.startingOverall}
              </span>
              <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                {kpiSummary.filledStartersCount}/11
              </span>
            </div>
          </div>

          <div
            aria-label="Força por setor (Ataque, Meio e Defesa)"
            className="flex items-center gap-2"
          >
            <div className="rounded-lg border border-pos-forward/35 bg-pos-forward/10 px-2.5 py-1 text-center">
              <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-pos-forward">
                ATA
              </p>
              <p className="font-heading text-sm font-black leading-tight tabular-nums text-foreground">
                {kpiSummary.attackRating}
              </p>
            </div>
            <div className="rounded-lg border border-pos-midfielder/35 bg-pos-midfielder/10 px-2.5 py-1 text-center">
              <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-pos-midfielder">
                MEI
              </p>
              <p className="font-heading text-sm font-black leading-tight tabular-nums text-foreground">
                {kpiSummary.midfieldRating}
              </p>
            </div>
            <div className="rounded-lg border border-pos-defender/35 bg-pos-defender/10 px-2.5 py-1 text-center">
              <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-pos-defender">
                DEF
              </p>
              <p className="font-heading text-sm font-black leading-tight tabular-nums text-foreground">
                {kpiSummary.defenseRating}
              </p>
            </div>
          </div>

          <div className="space-y-0.5">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Afinidade
            </p>
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "font-heading text-sm font-black leading-none tabular-nums",
                  kpiSummary.tacticalFitPercent >= 92
                    ? "text-primary"
                    : kpiSummary.tacticalFitPercent >= 80
                      ? "text-secondary"
                      : "text-quaternary",
                )}
              >
                {kpiSummary.tacticalFitPercent}%
              </span>
              {kpiSummary.outOfPositionCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/45 bg-quaternary/14 px-1.5 py-0.5 font-mono text-[9px] font-bold text-quaternary">
                  <AlertTriangle className="size-2.5" aria-hidden="true" />
                  <span>{kpiSummary.outOfPositionCount} improviso</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Botões Inteligentes de Melhor Escalação */}
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onApplyBestFormation}
              className="h-9 cursor-pointer gap-1.5 border-secondary/50 bg-secondary/10 px-3 font-heading text-[10px] font-black uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>Melhor Esquema</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={onApplyBestLineup}
              className="h-9 cursor-pointer gap-1.5 bg-primary px-3.5 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_28%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Wand2 className="size-3.5" aria-hidden="true" />
              <span>Melhor XI</span>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
