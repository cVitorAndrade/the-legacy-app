"use client";

import {
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Compass,
  Crown,
  Eye,
  Lock,
  Move,
  RotateCcw,
  Sparkles,
  Star,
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
import type {
  Pes6DefenseMentality,
  SquadSetPieces364BApi,
} from "../../../../../../types/squad";
import {
  countSetBits8,
  derivePes6PreviewRole,
  evaluatePlayerAtRole,
  formatOverallDecimal,
  FORMATION_MAP,
  FORMATIONS_CATALOG,
  GAME_PLAN_META,
  getPlayerSetPieceBadges,
  isCbOverlapQuickStrategyActive,
  PES6_ATTACK_ARROW_DIRECTIONS,
  PES6_DEFENSE_MENTALITY_LABELS,
  type GamePlanId,
  type PitchSlotAssignment,
  type SquadGamePlanUi,
  type SquadKpiSummary,
  type SquadPlayer,
  type TacticalRoleCode,
} from "./squad-engine";
import { SquadPitchSvg } from "./squad-pitch-svg";
import { SquadSlotInstructions } from "./squad-slot-instructions";
import type { PitchInteractionMode } from "./use-federation-squad";

export const LEGACY_PLAYER_DND_MIME = "application/x-legacy-player";

const DRAG_ACTIVATION_THRESHOLD_PX = 4;

function toVisualPitchX(logicalX: number): number {
  return 4 + logicalX * 0.92;
}

function fromVisualPitchX(visualPct: number): number {
  return (visualPct - 4) / 0.92;
}

interface LivePositionDrag {
  slotIndex: number;
  x: number;
  y: number;
  role: TacticalRoleCode;
  snappedCenter: boolean;
}

interface PendingPointerDrag {
  slotIndex: number;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  active: boolean;
}

interface SquadPitchCanvasProps {
  activePlan: SquadGamePlanUi;
  setPieces: SquadSetPieces364BApi;
  quickStrategies: [number, number, number, number];
  cbOverlapStarterIndex: number;
  players: SquadPlayer[];
  kpiSummary: SquadKpiSummary;
  canManage: boolean;
  isSaving: boolean;
  pitchMode: PitchInteractionMode;
  onPitchModeChange: (mode: PitchInteractionMode) => void;
  selectedTacticalSlotIndex: number | null;
  onSelectTacticalSlot: (slotIndex: number | null) => void;
  armedPlayer: SquadPlayer | null;
  draggingPlayerId: string | null;
  onClearArmedPlayer: () => void;
  onToggleArmPlayer: (playerId: string) => void;
  onDragStartPlayer: (playerId: string) => void;
  onDragEndPlayer: () => void;
  onSwitchPlan: (planId: GamePlanId) => void;
  onPromotePlanToPrimary: (sourcePlanId: "plan_b" | "plan_c") => void;
  onChangeFormation: (formationId: string) => void;
  onAssignOrSwapToSlot: (playerId: string, targetSlotIndex: number) => void;
  onRepositionSlot: (slotIndex: number, webX: number, webY: number) => void;
  onResetPositions: () => void;
  onApplyBestLineup: () => void;
  onApplyBestFormation: () => void;
  onToggleAttackArrow: (slotIndex: number, bitMask: number) => void;
  onUpdateDefenseMentality: (
    slotIndex: number,
    mentality: Pes6DefenseMentality,
  ) => void;
  onInspectPlayer: (playerId: string) => void;
}

/**
 * Renderizado DENTRO do círculo quadrado do jogador (`size-11 sm:size-12`),
 * garantindo órbita concêntrica simétrica nas 8 direções do PES 6.
 */
function AttackArrowOverlay({ attackArrows }: { attackArrows: number }) {
  if (attackArrows === 0) return null;
  const activeDirs = PES6_ATTACK_ARROW_DIRECTIONS.filter(
    (d) => (attackArrows & d.mask) !== 0,
  );
  if (activeDirs.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-3 flex items-center justify-center"
    >
      {activeDirs.map((dir) => (
        <span
          key={dir.bit}
          className="absolute inset-0 flex items-start justify-center"
          style={{ transform: `rotate(${dir.verticalDeg}deg)` }}
        >
          <span className="mt-0.5 block size-0 border-x-[4px] border-b-[7px] border-x-transparent border-b-primary drop-shadow-[0_0_4px_var(--primary)]" />
        </span>
      ))}
    </div>
  );
}

export function SquadPitchCanvas({
  activePlan,
  setPieces,
  quickStrategies,
  cbOverlapStarterIndex,
  players,
  kpiSummary,
  canManage,
  isSaving,
  pitchMode,
  onPitchModeChange,
  selectedTacticalSlotIndex,
  onSelectTacticalSlot,
  armedPlayer,
  draggingPlayerId,
  onClearArmedPlayer,
  onToggleArmPlayer,
  onDragStartPlayer,
  onDragEndPlayer,
  onSwitchPlan,
  onPromotePlanToPrimary,
  onChangeFormation,
  onAssignOrSwapToSlot,
  onRepositionSlot,
  onResetPositions,
  onApplyBestLineup,
  onApplyBestFormation,
  onToggleAttackArrow,
  onUpdateDefenseMentality,
  onInspectPlayer,
}: SquadPitchCanvasProps) {
  const pitchRef = useRef<HTMLDivElement | null>(null);
  const instructionsPanelRef = useRef<HTMLDivElement | null>(null);
  const pendingPointerRef = useRef<PendingPointerDrag | null>(null);
  const didDragRef = useRef(false);

  const [dragOverSlotIndex, setDragOverSlotIndex] = useState<number | null>(
    null,
  );
  const [liveDrag, setLiveDrag] = useState<LivePositionDrag | null>(null);

  const activeDragOverSlotIndex = draggingPlayerId ? dragOverSlotIndex : null;

  const playerById = useMemo(
    () =>
      new Map<string, SquadPlayer>(players.map((player) => [player.id, player])),
    [players],
  );

  const draggingPlayer = draggingPlayerId
    ? (playerById.get(draggingPlayerId) ?? null)
    : null;
  const targetPlayer = draggingPlayer ?? armedPlayer;
  const currentFormation = FORMATION_MAP[activePlan.formationId] ?? null;
  const isPositionMode = canManage && pitchMode === "position";
  const controlsDisabled = !canManage || isSaving;
  // Regra: D2 (A16-05, A16-11) — badge CB só aparece no Plano A quando código 6 estiver nos botões rápidos
  const isCbOverlapEnabledOnPitch =
    activePlan.id === "plan_a" &&
    isCbOverlapQuickStrategyActive(quickStrategies) &&
    cbOverlapStarterIndex > 0;

  const selectedSlot =
    selectedTacticalSlotIndex !== null
      ? (activePlan.slots.find(
          (s) => s.slotIndex === selectedTacticalSlotIndex,
        ) ?? null)
      : null;
  const selectedSlotPlayer = selectedSlot?.playerId
    ? (playerById.get(selectedSlot.playerId) ?? null)
    : null;

  const computeCoordsFromClientPoint = (
    slotIndex: number,
    clientX: number,
    clientY: number,
  ) => {
    const rect = pitchRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    const visualX = ((clientX - rect.left) / rect.width) * 100;
    const rawX = fromVisualPitchX(visualX);
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const clampedX = Math.max(4, Math.min(96, Math.round(rawX)));
    const snappedCenter = Math.abs(clampedX - 50) <= 2;
    const finalX = snappedCenter ? 50 : clampedX;
    const finalY = Math.max(8, Math.min(86, Math.round(rawY)));
    return {
      x: finalX,
      y: finalY,
      role: derivePes6PreviewRole(activePlan.slots, slotIndex, finalX, finalY),
      snappedCenter,
    };
  };

  const handleTokenPointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
    slot: PitchSlotAssignment,
  ) => {
    if (controlsDisabled || !isPositionMode || slot.slotIndex === 0) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    didDragRef.current = false;
    pendingPointerRef.current = {
      slotIndex: slot.slotIndex,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      active: false,
    };
  };

  const handleTokenPointerMove = (
    event: ReactPointerEvent<HTMLButtonElement>,
    slot: PitchSlotAssignment,
  ) => {
    const pending = pendingPointerRef.current;
    if (
      !pending ||
      pending.slotIndex !== slot.slotIndex ||
      pending.pointerId !== event.pointerId
    ) {
      return;
    }

    const dx = event.clientX - pending.startClientX;
    const dy = event.clientY - pending.startClientY;
    if (
      !pending.active &&
      Math.hypot(dx, dy) < DRAG_ACTIVATION_THRESHOLD_PX
    ) {
      return;
    }

    if (!pending.active) {
      pending.active = true;
      didDragRef.current = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Fallback seguro
      }
    }

    const coords = computeCoordsFromClientPoint(
      slot.slotIndex,
      event.clientX,
      event.clientY,
    );
    if (coords) {
      setLiveDrag({ slotIndex: slot.slotIndex, ...coords });
    }
  };

  const finalizePointerDrag = (
    event: ReactPointerEvent<HTMLButtonElement>,
    slot: PitchSlotAssignment,
    cancelled: boolean,
  ) => {
    const pending = pendingPointerRef.current;
    if (
      !pending ||
      pending.slotIndex !== slot.slotIndex ||
      pending.pointerId !== event.pointerId
    ) {
      return;
    }

    pendingPointerRef.current = null;
    const wasActive = pending.active;
    if (wasActive) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignora se pointer capture já foi liberado
      }
    }

    const lastDrag = liveDrag;
    setLiveDrag(null);

    if (wasActive && !cancelled) {
      const coords =
        computeCoordsFromClientPoint(
          slot.slotIndex,
          event.clientX,
          event.clientY,
        ) ?? (lastDrag ? { x: lastDrag.x, y: lastDrag.y } : null);
      if (coords) {
        onRepositionSlot(slot.slotIndex, coords.x, coords.y);
      }
    }
  };

  const handleSlotDragStart = (
    event: DragEvent<HTMLButtonElement>,
    playerId: string,
  ) => {
    event.dataTransfer.setData(LEGACY_PLAYER_DND_MIME, playerId);
    event.dataTransfer.setData("text/plain", playerId);
    event.dataTransfer.effectAllowed = "move";
    onDragStartPlayer(playerId);
  };

  const handleSlotDragOver = (
    event: DragEvent<HTMLDivElement>,
    slotIndex: number,
  ) => {
    if (controlsDisabled || isPositionMode) return;
    const hasPlayer =
      Boolean(draggingPlayerId) ||
      event.dataTransfer.types.includes(LEGACY_PLAYER_DND_MIME);
    if (!hasPlayer) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverSlotIndex !== slotIndex) {
      setDragOverSlotIndex(slotIndex);
    }
  };

  const handleSlotDrop = (
    event: DragEvent<HTMLDivElement>,
    slotIndex: number,
  ) => {
    if (controlsDisabled || isPositionMode) return;
    event.preventDefault();
    const droppedId =
      event.dataTransfer.getData(LEGACY_PLAYER_DND_MIME) || draggingPlayerId;
    setDragOverSlotIndex(null);
    onDragEndPlayer();
    if (droppedId) {
      onAssignOrSwapToSlot(droppedId, slotIndex);
    }
  };

  const handleSlotClick = (slot: PitchSlotAssignment) => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    if (isPositionMode) {
      const nextSelected =
        selectedTacticalSlotIndex === slot.slotIndex ? null : slot.slotIndex;
      onSelectTacticalSlot(nextSelected);
      // Regra: A16-11 — traz o painel de setas/mentalidade para a área visível respeitando prefers-reduced-motion
      if (nextSelected !== null) {
        const prefersReduced =
          typeof window !== "undefined" &&
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        instructionsPanelRef.current?.scrollIntoView?.({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "nearest",
        });
      }
      return;
    }

    if (!canManage) {
      if (slot.playerId) onInspectPlayer(slot.playerId);
      return;
    }

    if (isSaving) return;

    if (armedPlayer) {
      if (armedPlayer.id === slot.playerId) {
        onClearArmedPlayer();
        return;
      }
      onAssignOrSwapToSlot(armedPlayer.id, slot.slotIndex);
      return;
    }

    if (slot.playerId) {
      onToggleArmPlayer(slot.playerId);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
      {/* Barra superior: Planos A/B/C + Formação + Ações */}
      <div className="flex flex-col gap-3 border-b border-border/75 bg-card/65 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Planos de jogo A/B/C (D1: alternar abas apenas muda o plano aberto para edição) */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Selecionar plano tático PES 6 para edição"
              className="inline-flex items-center rounded-xl border border-border/80 bg-background/80 p-1"
            >
              {GAME_PLAN_META.map((planMeta) => {
                const isSelected = activePlan.id === planMeta.id;
                return (
                  <button
                    key={planMeta.id}
                    type="button"
                    disabled={isSaving}
                    aria-pressed={isSelected}
                    onClick={() => onSwitchPlan(planMeta.id)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                      isSelected
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>{planMeta.shortLabel}</span>
                    {planMeta.id === "plan_a" && (
                      <span
                        className={cn(
                          "rounded-xs px-1 py-0.5 text-[8px] font-black uppercase",
                          isSelected
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-primary/15 text-primary",
                        )}
                      >
                        Principal
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {canManage &&
              (activePlan.id === "plan_b" || activePlan.id === "plan_c") && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSaving}
                  onClick={() =>
                    onPromotePlanToPrimary(
                      activePlan.id as "plan_b" | "plan_c",
                    )
                  }
                  className="h-8 cursor-pointer gap-1.5 border-quaternary/55 bg-quaternary/12 px-2.5 font-heading text-[10px] font-black uppercase tracking-wider text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                >
                  <Star className="size-3" aria-hidden="true" />
                  <span>Tornar Plano Principal (Trocar com A)</span>
                </Button>
              )}
          </div>

          {/* Seletor das 21 formações oficiais do PES 6 */}
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={currentFormation ? activePlan.formationId : "__custom__"}
              disabled={controlsDisabled}
              onValueChange={(val) => {
                if (val !== "__custom__") onChangeFormation(val);
              }}
            >
              <SelectTrigger
                aria-label="Selecionar formação oficial do PES 6"
                className="h-9 min-w-[155px] border-border/85 bg-background/85 font-heading text-xs font-black uppercase tracking-wider"
              >
                <SelectValue placeholder="Formação" />
              </SelectTrigger>
              <SelectContent className="max-h-72 border-border/85 bg-popover text-popover-foreground">
                {!currentFormation && (
                  <SelectItem value="__custom__">
                    Formação Personalizada
                  </SelectItem>
                )}
                {FORMATIONS_CATALOG.map((form) => (
                  <SelectItem key={form.id} value={form.id}>
                    {form.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canManage && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSaving}
                  onClick={onApplyBestLineup}
                  className="h-9 cursor-pointer gap-1.5 border-primary/45 bg-primary/10 px-3 font-heading text-[10px] font-black uppercase tracking-wider text-primary hover:bg-primary/20 hover:text-primary"
                >
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  <span>Melhor XI</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSaving}
                  onClick={onApplyBestFormation}
                  className="h-9 cursor-pointer gap-1.5 border-secondary/45 bg-secondary/10 px-3 font-heading text-[10px] font-black uppercase tracking-wider text-secondary hover:bg-secondary/20 hover:text-secondary"
                >
                  <Wand2 className="size-3.5" aria-hidden="true" />
                  <span>Melhor Formação</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Barra secundária: Modo de Interação + KPIs táticos */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {canManage ? (
              <div
                role="group"
                aria-label="Modo de interação no gramado"
                className="inline-flex items-center rounded-lg border border-border/80 bg-background/80 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={!isPositionMode}
                  onClick={() => {
                    onPitchModeChange("swap");
                    onSelectTacticalSlot(null);
                  }}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    !isPositionMode
                      ? "bg-card text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <ArrowLeftRight className="size-3" aria-hidden="true" />
                  <span>Trocar Atletas</span>
                </button>
                <button
                  type="button"
                  aria-pressed={isPositionMode}
                  onClick={() => {
                    onClearArmedPlayer();
                    onPitchModeChange("position");
                  }}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isPositionMode
                      ? "bg-card text-secondary shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Move className="size-3" aria-hidden="true" />
                  <span>Posição &amp; Setas</span>
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Lock className="size-3" aria-hidden="true" />
                <span>Prancheta em Somente Leitura</span>
              </span>
            )}

            {canManage && kpiSummary.hasCustomPositions && (
              <button
                type="button"
                disabled={isSaving}
                onClick={onResetPositions}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border/75 bg-background/70 px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-secondary/50 hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                <span>Resetar para {activePlan.baseFormationId}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className="rounded-md border border-border/75 bg-background/75 px-2 py-0.5 text-muted-foreground">
              ATA{" "}
              <strong className="text-foreground">
                {kpiSummary.attackRating}
              </strong>
            </span>
            <span className="rounded-md border border-border/75 bg-background/75 px-2 py-0.5 text-muted-foreground">
              MEI{" "}
              <strong className="text-foreground">
                {kpiSummary.midfieldRating}
              </strong>
            </span>
            <span className="rounded-md border border-border/75 bg-background/75 px-2 py-0.5 text-muted-foreground">
              DEF{" "}
              <strong className="text-foreground">
                {kpiSummary.defenseRating}
              </strong>
            </span>
            <span
              title="Média tática adaptada do plano em edição (com penalidades de posicionamento)"
              className="rounded-md border border-border/75 bg-background/75 px-2 py-0.5 text-muted-foreground"
            >
              Tát.{" "}
              <strong className="text-secondary">
                {formatOverallDecimal(kpiSummary.startingEffectiveOverall)}
              </strong>
            </span>
            <span
              className={cn(
                "rounded-md border px-2 py-0.5 font-bold",
                kpiSummary.tacticalFitPercent >= 85
                  ? "border-primary/45 bg-primary/10 text-primary"
                  : "border-quaternary/45 bg-quaternary/10 text-quaternary",
              )}
            >
              Encaixe {kpiSummary.tacticalFitPercent}%
            </span>
          </div>
        </div>

        {armedPlayer && !isPositionMode && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/50 bg-primary/12 px-3 py-2 text-xs">
            <p className="font-sans text-foreground">
              <strong className="font-heading uppercase text-primary">
                #{armedPlayer.shirtNumber} {armedPlayer.name}
              </strong>{" "}
              selecionado — clique em qualquer vaga do gramado para escalar ou
              trocar.
            </p>
            <button
              type="button"
              onClick={onClearArmedPlayer}
              aria-label="Cancelar seleção"
              className="flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {isPositionMode && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-secondary/45 bg-secondary/10 px-3 py-2 text-xs">
            <p className="font-sans text-foreground">
              <strong className="font-heading uppercase text-secondary">
                Modo Posição &amp; Setas PES 6:
              </strong>{" "}
              arraste atletas de linha para ajustar X/Y (inclui zona de Líbero
              SW) ou clique em qualquer titular para editar{" "}
              <strong>setas de ataque (máx. 2)</strong> e{" "}
              <strong>mentalidade defensiva</strong>.
            </p>
          </div>
        )}
      </div>

      {/* Gramado Tático Interativo */}
      <div className="p-3 sm:p-5">
        <div
          ref={pitchRef}
          className="relative mx-auto aspect-[68/95] w-full max-w-[620px] select-none overflow-hidden rounded-2xl border border-primary/30 bg-background/95 shadow-inner"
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

          {activePlan.slots.map((slot) => {
            const player = slot.playerId
              ? (playerById.get(slot.playerId) ?? null)
              : null;
            const isDraggingThis = liveDrag?.slotIndex === slot.slotIndex;
            const displayX = isDraggingThis ? liveDrag.x : slot.x;
            const displayY = isDraggingThis ? liveDrag.y : slot.y;
            const displayRole = isDraggingThis ? liveDrag.role : slot.role;
            const evalFit = player
              ? evaluatePlayerAtRole(player, displayRole)
              : null;
            const posStyle = getPlayerPositionStyle(displayRole);
            const setPieceBadges = player
              ? getPlayerSetPieceBadges(setPieces, player.id)
              : [];
            const isArmed = Boolean(player && armedPlayer?.id === player.id);
            const isDragOver = activeDragOverSlotIndex === slot.slotIndex;
            const isTacticalSelected =
              selectedTacticalSlotIndex === slot.slotIndex;
            const isCbOverlapTarget =
              isCbOverlapEnabledOnPitch &&
              cbOverlapStarterIndex === slot.slotIndex;
            const previewFit =
              targetPlayer && !isPositionMode && targetPlayer.id !== player?.id
                ? evaluatePlayerAtRole(targetPlayer, slot.role)
                : null;

            return (
              <div
                key={slot.slotId}
                onDragOver={(e) => handleSlotDragOver(e, slot.slotIndex)}
                onDragLeave={() =>
                  setDragOverSlotIndex((prev) =>
                    prev === slot.slotIndex ? null : prev,
                  )
                }
                onDrop={(e) => handleSlotDrop(e, slot.slotIndex)}
                style={{
                  left: `${toVisualPitchX(displayX)}%`,
                  top: `${displayY}%`,
                }}
                className={cn(
                  "group absolute -translate-x-1/2 -translate-y-1/2 transition-transform",
                  isDraggingThis ? "z-40 scale-110" : "z-20 hover:z-30",
                )}
              >
                <div className="relative flex flex-col items-center">
                  {/* Botão principal do token (sem botões aninhados; touch-none no modo posição — A16-11) */}
                  <button
                    type="button"
                    draggable={Boolean(
                      !controlsDisabled && !isPositionMode && player,
                    )}
                    onDragStart={(e) => {
                      if (player && !isPositionMode) {
                        handleSlotDragStart(e, player.id);
                      }
                    }}
                    onDragEnd={onDragEndPlayer}
                    onPointerDown={(e) => handleTokenPointerDown(e, slot)}
                    onPointerMove={(e) => handleTokenPointerMove(e, slot)}
                    onPointerUp={(e) => finalizePointerDrag(e, slot, false)}
                    onPointerCancel={(e) => finalizePointerDrag(e, slot, true)}
                    onClick={() => handleSlotClick(slot)}
                    aria-label={
                      player
                        ? `${displayRole}: #${player.shirtNumber} ${player.name}, OVR ${evalFit?.effectiveOverall ?? player.overall}${evalFit?.isInvertedFoot ? ", pé invertido" : ""}`
                        : `Vaga ${displayRole}`
                    }
                    className={cn(
                      "flex flex-col items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                      isPositionMode && slot.slotIndex > 0 && "touch-none",
                      isDraggingThis
                        ? "cursor-grabbing"
                        : isPositionMode && slot.slotIndex > 0
                          ? "cursor-grab"
                          : "cursor-pointer",
                    )}
                  >
                    {/* Círculo quadrado com órbita concêntrica das setas PES 6 */}
                    <div
                      className={cn(
                        "relative flex size-11 flex-col items-center justify-center rounded-full border-2 bg-bento-card/95 shadow-lg transition-all sm:size-12",
                        isArmed || isDragOver || isTacticalSelected
                          ? "border-primary ring-4 ring-primary/30"
                          : slot.defenseMentality === "high"
                            ? "border-secondary/85"
                            : slot.defenseMentality === "low"
                              ? "border-quaternary/85"
                              : "border-border/90 group-hover:border-primary/70",
                      )}
                    >
                      <AttackArrowOverlay attackArrows={slot.attackArrows} />

                      <span
                        className={cn(
                          "font-heading text-sm font-black leading-none tabular-nums sm:text-base",
                          evalFit
                            ? getRatingTextColor(evalFit.effectiveOverall)
                            : "text-muted-foreground",
                        )}
                      >
                        {evalFit?.effectiveOverall ?? "--"}
                      </span>
                      <span className="font-mono text-[9px] font-bold leading-none text-muted-foreground tabular-nums">
                        #{player?.shirtNumber ?? "-"}
                      </span>

                      {setPieceBadges.includes("C") && (
                        <span
                          title="Capitão"
                          className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full border border-quaternary bg-background text-quaternary shadow"
                        >
                          <Crown className="size-2.5" aria-hidden="true" />
                        </span>
                      )}

                      {isCbOverlapTarget && (
                        <span
                          title="Zagueiro Surpresa (CB Overlap)"
                          className="absolute -left-1 -top-1 flex size-4 items-center justify-center rounded-full border border-secondary bg-background text-[8px] font-black text-secondary shadow"
                        >
                          CB
                        </span>
                      )}

                      {evalFit?.fit === "out_of_position" && (
                        <span
                          title="Fora de posição natural"
                          className="absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full border border-tertiary bg-background text-tertiary shadow"
                        >
                          <AlertTriangle
                            className="size-2.5"
                            aria-hidden="true"
                          />
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Placa abaixo com role + nome + botão irmão de inspeção (acessível por teclado) */}
                  <div className="mt-1 flex max-w-[104px] flex-col items-center gap-0.5 rounded-md border border-border/80 bg-background/92 px-1.5 py-0.5 shadow-md backdrop-blur-xs">
                    <div className="flex items-center gap-1">
                      <span
                        className={cn(
                          "rounded-xs px-1 font-heading text-[8px] font-black uppercase",
                          posStyle.bg,
                          posStyle.text,
                        )}
                      >
                        {displayRole}
                      </span>
                      {slot.defenseMentality !== "normal" && (
                        <span
                          title={`Mentalidade defensiva: ${PES6_DEFENSE_MENTALITY_LABELS[slot.defenseMentality].label}`}
                          className={cn(
                            "font-mono text-[8px] font-bold",
                            slot.defenseMentality === "high"
                              ? "text-secondary"
                              : "text-quaternary",
                          )}
                        >
                          {
                            PES6_DEFENSE_MENTALITY_LABELS[slot.defenseMentality]
                              .badge
                          }
                        </span>
                      )}
                      {player && (
                        <button
                          type="button"
                          aria-label={`Inspecionar ficha de ${player.name}`}
                          onClick={() => onInspectPlayer(player.id)}
                          className="flex size-4 cursor-pointer items-center justify-center rounded-xs text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Eye className="size-2.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <span className="max-w-[88px] truncate font-sans text-[10px] font-bold leading-tight text-foreground">
                      {player?.name ?? "Vaga"}
                    </span>
                    {evalFit?.isInvertedFoot && !previewFit && (
                      <span
                        title="Pé invertido: atua no flanco oposto ao preferido (sem penalidade de OVR no PES 6)"
                        className="rounded-xs bg-secondary/15 px-1 font-mono text-[8px] font-bold text-secondary"
                      >
                        Pé invertido
                      </span>
                    )}
                    {previewFit && (
                      <span className="font-mono text-[9px] font-bold text-primary tabular-nums">
                        → {previewFit.effectiveOverall}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Painel Individual de Setas de Ataque & Mentalidade Defensiva (364B PES 6) */}
      <div
        ref={instructionsPanelRef}
        className="border-t border-border/75 bg-card/55 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="size-4 text-secondary" aria-hidden="true" />
            <div>
              <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Instrução Individual PES 6 (Setas &amp; Defesa)
              </h3>
              <p className="font-sans text-[11px] text-muted-foreground">
                Selecione um titular abaixo para ajustar setas de ataque (máx.
                2) e mentalidade defensiva do {activePlan.shortLabel}.
              </p>
            </div>
          </div>
          {selectedSlot && (
            <button
              type="button"
              onClick={() => onSelectTacticalSlot(null)}
              className="cursor-pointer rounded-sm px-1 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Fechar
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {activePlan.slots.map((slot) => {
            const p = slot.playerId ? playerById.get(slot.playerId) : null;
            const isSel = selectedTacticalSlotIndex === slot.slotIndex;
            const arrowsCount = countSetBits8(slot.attackArrows);
            return (
              <button
                key={slot.slotId}
                type="button"
                aria-pressed={isSel}
                onClick={() =>
                  onSelectTacticalSlot(isSel ? null : slot.slotIndex)
                }
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[10px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSel
                    ? "border-secondary/70 bg-secondary/15 text-foreground"
                    : "border-border/75 bg-background/70 text-muted-foreground hover:border-border hover:text-foreground",
                )}
              >
                <span className="font-heading text-primary">{slot.role}</span>
                <span className="max-w-[78px] truncate font-sans">
                  {p?.name ?? `#${slot.slotIndex}`}
                </span>
                {arrowsCount > 0 && (
                  <span className="rounded-xs bg-primary/20 px-1 text-[9px] text-primary">
                    {arrowsCount}↗
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {selectedSlot && selectedSlotPlayer && (
          <div className="mt-4 rounded-xl border border-border/80 bg-background/75 p-4">
            <SquadSlotInstructions
              slot={selectedSlot}
              playerLabel={`#${selectedSlotPlayer.shirtNumber} ${selectedSlotPlayer.name}`}
              canManage={canManage}
              isSaving={isSaving}
              onToggleAttackArrow={onToggleAttackArrow}
              onUpdateDefenseMentality={onUpdateDefenseMentality}
            />
          </div>
        )}
      </div>
    </section>
  );
}
