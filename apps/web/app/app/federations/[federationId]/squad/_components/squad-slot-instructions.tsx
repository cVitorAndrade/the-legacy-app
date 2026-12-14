"use client";

import { Shield } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { Pes6DefenseMentality } from "../../../../../../types/squad";
import {
  countSetBits8,
  PES6_ATTACK_ARROW_DIRECTIONS,
  PES6_ATTACK_ARROW_MAX_BITS,
  PES6_DEFENSE_MENTALITY_LABELS,
  type PitchSlotAssignment,
} from "./squad-engine";

interface SquadSlotInstructionsProps {
  slot: PitchSlotAssignment;
  playerLabel: string;
  canManage: boolean;
  isSaving?: boolean;
  compact?: boolean;
  onToggleAttackArrow: (slotIndex: number, bitMask: number) => void;
  onUpdateDefenseMentality: (
    slotIndex: number,
    mentality: Pes6DefenseMentality,
  ) => void;
}

/**
 * Controle reutilizável de Setas de Ataque (8 direções, máx. 2 bits; GK apenas ↑/↓)
 * e Mentalidade Defensiva Individual (Alta/Normal/Baixa) do bloco 364B do PES 6.
 */
export function SquadSlotInstructions({
  slot,
  playerLabel,
  canManage,
  isSaving = false,
  compact = false,
  onToggleAttackArrow,
  onUpdateDefenseMentality,
}: SquadSlotInstructionsProps) {
  const activeArrowCount = countSetBits8(slot.attackArrows);
  const controlsDisabled = !canManage || isSaving;
  const cellSizeClass = compact ? "size-7 text-xs" : "size-9 text-sm";

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4",
        compact ? "sm:flex sm:items-start" : "sm:grid-cols-2",
      )}
    >
      {/* Rosa dos ventos: 8 direções */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Setas — {playerLabel}
          </span>
          <span className="font-mono text-[10px] font-bold text-primary tabular-nums">
            {activeArrowCount}/{PES6_ATTACK_ARROW_MAX_BITS}
          </span>
        </div>

        <div
          role="group"
          aria-label={`Setas de ataque de ${playerLabel}`}
          className="grid w-fit grid-cols-3 gap-1.5"
        >
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => {
              if (row === 1 && col === 1) {
                return (
                  <div
                    key="center"
                    className={cn(
                      "flex items-center justify-center rounded-lg border border-border/70 bg-card font-heading text-[9px] font-black text-foreground",
                      compact ? "size-7" : "size-9",
                    )}
                  >
                    {slot.role}
                  </div>
                );
              }

              const dir = PES6_ATTACK_ARROW_DIRECTIONS.find(
                (d) => d.gridRow === row && d.gridCol === col,
              );
              if (!dir) return null;

              const isActive = (slot.attackArrows & dir.mask) !== 0;
              const gkBlocked = slot.slotIndex === 0 && !dir.allowedForGk;
              const maxReached =
                !isActive && activeArrowCount >= PES6_ATTACK_ARROW_MAX_BITS;
              const disabled = controlsDisabled || gkBlocked || maxReached;

              return (
                <button
                  key={dir.bit}
                  type="button"
                  disabled={disabled}
                  aria-pressed={isActive}
                  aria-label={dir.label}
                  title={
                    gkBlocked
                      ? "Goleiro no PES 6 aceita apenas avançar (↑) ou recuar (↓)"
                      : dir.label
                  }
                  onClick={() => onToggleAttackArrow(slot.slotIndex, dir.mask)}
                  className={cn(
                    "flex cursor-pointer items-center justify-center rounded-lg border font-mono font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-35",
                    cellSizeClass,
                    isActive
                      ? "border-primary bg-primary/20 text-primary shadow-sm"
                      : "border-border/80 bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                  )}
                >
                  {dir.shortLabel}
                </button>
              );
            }),
          )}
        </div>

        {slot.slotIndex === 0 && (
          <p className="font-sans text-[10px] text-muted-foreground">
            No PES 6, goleiros aceitam apenas setas verticais (↑ sair do gol / ↓
            ficar na linha).
          </p>
        )}
      </div>

      {/* Mentalidade Defensiva Individual */}
      <div className="flex-1 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <Shield className="size-3.5 text-secondary" aria-hidden="true" />
          <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Mentalidade Defensiva
          </span>
        </div>

        <div
          role="group"
          aria-label={`Mentalidade defensiva de ${playerLabel}`}
          className="grid grid-cols-3 gap-1.5"
        >
          {(["high", "normal", "low"] as Pes6DefenseMentality[]).map(
            (mentality) => {
              const isSelected = slot.defenseMentality === mentality;
              return (
                <button
                  key={mentality}
                  type="button"
                  disabled={controlsDisabled}
                  aria-pressed={isSelected}
                  onClick={() =>
                    onUpdateDefenseMentality(slot.slotIndex, mentality)
                  }
                  className={cn(
                    "cursor-pointer rounded-lg border px-2 py-2 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-55",
                    isSelected
                      ? "border-secondary/65 bg-secondary/15 text-secondary"
                      : "border-border/75 bg-card text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  {PES6_DEFENSE_MENTALITY_LABELS[mentality].label}
                </button>
              );
            },
          )}
        </div>

        {!compact && (
          <>
            <p className="font-sans text-[11px] leading-snug text-muted-foreground">
              {PES6_DEFENSE_MENTALITY_LABELS[slot.defenseMentality].description}
            </p>
            <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
              Coordenadas PES 6:{" "}
              {slot.slotIndex === 0
                ? "Fixo (GK)"
                : `X=${slot.pesX} · Y=${slot.pesY} · Role #${slot.roleCode}`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
