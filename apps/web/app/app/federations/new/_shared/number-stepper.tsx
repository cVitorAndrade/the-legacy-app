"use client";

import { useRef, useState } from "react";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { Minus, Plus } from "lucide-react";

type StepperTone =
  | "primary"
  | "secondary"
  | "tertiary"
  | "quaternary"
  | "neutral";

const TONE_STYLES: Record<
  StepperTone,
  {
    wrapper: string;
    button: string;
  }
> = {
  primary: {
    wrapper:
      "border-primary/40 text-primary focus-within:ring-primary/40 shadow-primary/5",
    button: "hover:bg-primary/10 text-primary",
  },
  secondary: {
    wrapper:
      "border-secondary/40 text-secondary focus-within:ring-secondary/40 shadow-secondary/5",
    button: "hover:bg-secondary/15 text-secondary",
  },
  tertiary: {
    wrapper:
      "border-tertiary/40 text-tertiary focus-within:ring-tertiary/40 shadow-tertiary/5",
    button: "hover:bg-tertiary/10 text-tertiary",
  },
  quaternary: {
    wrapper:
      "border-quaternary/50 text-quaternary focus-within:ring-quaternary/40 shadow-quaternary/5",
    button: "hover:bg-quaternary/10 text-quaternary",
  },
  neutral: {
    wrapper: "border-border/60 text-foreground focus-within:ring-ring/40",
    button: "hover:bg-muted/40 text-muted-foreground hover:text-foreground",
  },
};

interface NumberStepperProps {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  tone?: StepperTone;
  disabled?: boolean;
  invalid?: boolean;
  label?: string;
  describedBy?: string;
  className?: string;
}

export function NumberStepper({
  id,
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  suffix,
  tone = "primary",
  disabled = false,
  invalid = false,
  label = "Valor",
  describedBy,
  className,
}: NumberStepperProps) {
  const styles = TONE_STYLES[tone];
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(() => String(value));
  const skipNextBlurRef = useRef(false);

  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  const commitDraft = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = clamp(parsed);
    if (clamped !== value) {
      onChange(clamped);
    }
    setDraft(String(clamped));
  };

  const handleDecrement = () => {
    if (disabled) return;
    const next = clamp(value - step);
    onChange(next);
    setDraft(String(next));
  };

  const handleIncrement = () => {
    if (disabled) return;
    const next = clamp(value + step);
    onChange(next);
    setDraft(String(next));
  };

  const handleFocus = () => {
    setDraft(String(value));
    setIsEditing(true);
  };

  const handleBlur = () => {
    setIsEditing(false);
    if (skipNextBlurRef.current) {
      skipNextBlurRef.current = false;
      return;
    }
    commitDraft(draft);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!/^\d*$/.test(raw)) return;
    setDraft(raw);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      skipNextBlurRef.current = true;
      commitDraft(draft);
      setIsEditing(false);
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      skipNextBlurRef.current = true;
      setDraft(String(value));
      setIsEditing(false);
      e.currentTarget.blur();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      handleIncrement();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      handleDecrement();
    }
  };

  return (
    <div
      className={cn(
        "flex items-center h-10 rounded-md border bg-background shadow-sm ring-offset-background focus-within:ring-1 focus-within:ring-offset-1 transition-all overflow-hidden",
        styles.wrapper,
        invalid && "border-destructive/75 focus-within:ring-destructive/40",
        disabled && "opacity-50 pointer-events-none",
        className,
      )}
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={disabled || value <= min}
        aria-label={`Diminuir ${label}`}
        className={cn(
          "flex items-center justify-center h-full px-3 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          styles.button,
        )}
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="flex items-center justify-center flex-1 min-w-0">
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          role="spinbutton"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={suffix ? `${value} ${suffix}` : String(value)}
          aria-label={id ? undefined : label}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          value={isEditing ? draft : String(value)}
          disabled={disabled}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          className="w-full h-full border-none bg-transparent text-center font-heading font-bold text-sm tabular-nums shadow-none focus-visible:ring-0 px-1"
        />
        {suffix && (
          <span
            aria-hidden="true"
            className="text-xs font-mono font-bold text-muted-foreground pr-2 shrink-0"
          >
            {suffix}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={handleIncrement}
        disabled={disabled || value >= max}
        aria-label={`Aumentar ${label}`}
        className={cn(
          "flex items-center justify-center h-full px-3 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          styles.button,
        )}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
