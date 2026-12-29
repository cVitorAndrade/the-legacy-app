"use client";

import { useRef, useState } from "react";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { getRating } from "../../../../../../lib/utils";
import type { PlayerRating } from "../../../../../../types/players";
import { MAX_PES_OVERALL, MIN_PES_OVERALL } from "./finances-types";

export interface OvrTierBadgeStyle {
  label: string;
  dot: string;
  text: string;
}

const RATING_BADGE_STYLES: Record<PlayerRating, OvrTierBadgeStyle> = {
  elite: {
    label: "Elite",
    dot: "bg-rating-elite",
    text: "text-rating-elite",
  },
  great: {
    label: "Destaque",
    dot: "bg-rating-great",
    text: "text-rating-great",
  },
  good: {
    label: "Titular",
    dot: "bg-rating-good",
    text: "text-rating-good",
  },
  common: {
    label: "Base",
    dot: "bg-rating-common",
    text: "text-rating-common",
  },
};

/**
 * Regra: A08-16 — Resolve o selo de nível de uma faixa de OVR evitando rotular
 * faixas amplas (ex.: 1–99 ou 60–99) como "Base" apenas pelo limite inferior.
 */
export function resolveOvrTierBadge(
  minOverall: number,
  maxOverall: number,
): OvrTierBadgeStyle {
  if (minOverall <= MIN_PES_OVERALL && maxOverall >= MAX_PES_OVERALL) {
    return {
      label: "Completa",
      dot: "bg-primary",
      text: "text-primary",
    };
  }

  const minRating = getRating(minOverall);
  const maxRating = getRating(maxOverall);

  if (minRating === maxRating) {
    return RATING_BADGE_STYLES[minRating];
  }

  return {
    label: "Mista",
    dot: "bg-secondary",
    text: "text-secondary",
  };
}

export interface OvrBoundInputProps {
  id: string;
  ariaLabel: string;
  value: number;
  invalid: boolean;
  describedBy?: string;
  onChange: (value: number) => void;
}

/**
 * Input numérico de limite de OVR na escala completa `1..99` (`SQD-OVR-01`, `A08-02`).
 * Aceita 1 ou 2 dígitos (incluindo `1..9` sem exigir 2 dígitos nem clamar em 60),
 * com cancelamento real em `Escape` e commit único em `Enter`/`blur`.
 */
export function OvrBoundInput({
  id,
  ariaLabel,
  value,
  invalid,
  describedBy,
  onChange,
}: OvrBoundInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(() => String(value));
  const skipNextBlurRef = useRef(false);
  const initialValueOnFocusRef = useRef(value);
  const lastEmittedValueRef = useRef(value);

  const emitChange = (next: number) => {
    if (next !== lastEmittedValueRef.current) {
      lastEmittedValueRef.current = next;
      onChange(next);
    }
  };

  const commit = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(lastEmittedValueRef.current));
      return;
    }
    const clamped = Math.min(
      MAX_PES_OVERALL,
      Math.max(MIN_PES_OVERALL, parsed),
    );
    emitChange(clamped);
    setDraft(String(clamped));
  };

  return (
    <Input
      id={id}
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      value={isEditing ? draft : String(value)}
      onFocus={() => {
        initialValueOnFocusRef.current = value;
        lastEmittedValueRef.current = value;
        skipNextBlurRef.current = false;
        setDraft(String(value));
        setIsEditing(true);
      }}
      onBlur={() => {
        setIsEditing(false);
        if (skipNextBlurRef.current) {
          skipNextBlurRef.current = false;
          return;
        }
        commit(draft);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        if (!/^\d{0,2}$/.test(raw)) return;
        setDraft(raw);
        if (raw.length >= 1) {
          const parsed = Number.parseInt(raw, 10);
          if (parsed >= MIN_PES_OVERALL && parsed <= MAX_PES_OVERALL) {
            emitChange(parsed);
          }
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          skipNextBlurRef.current = true;
          commit(draft);
          setIsEditing(false);
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          e.preventDefault();
          skipNextBlurRef.current = true;
          const previous = initialValueOnFocusRef.current;
          setDraft(String(previous));
          setIsEditing(false);
          emitChange(previous);
          e.currentTarget.blur();
        }
      }}
      className={cn(
        "h-9 w-16 bg-card text-center font-heading font-bold text-xs tabular-nums px-2",
        invalid && "border-destructive focus-visible:ring-destructive",
      )}
    />
  );
}
