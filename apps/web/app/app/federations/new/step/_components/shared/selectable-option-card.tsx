"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

type AccentTone = "primary" | "secondary";

interface SelectableOptionGroupProps {
  id: string;
  label: string;
  labelIcon?: ReactNode;
  accent?: AccentTone;
  children: ReactNode;
  gridClassName?: string;
  className?: string;
}

export function SelectableOptionGroup({
  id,
  label,
  labelIcon,
  accent = "primary",
  children,
  gridClassName = "grid-cols-1 md:grid-cols-2 gap-4",
  className,
}: SelectableOptionGroupProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const isNext = e.key === "ArrowRight" || e.key === "ArrowDown";
    const isPrev = e.key === "ArrowLeft" || e.key === "ArrowUp";
    if (!isNext && !isPrev) return;

    const radios = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
    );
    if (radios.length === 0) return;

    const currentIndex = radios.findIndex((el) => el === document.activeElement);
    if (currentIndex === -1) return;

    e.preventDefault();
    const nextIndex = isNext
      ? (currentIndex + 1) % radios.length
      : (currentIndex - 1 + radios.length) % radios.length;

    const target = radios[nextIndex];
    if (!target) return;
    target.focus();
    target.click();
  };

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <span
        id={id}
        className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5"
      >
        {labelIcon && (
          <span
            className={cn(
              "shrink-0",
              accent === "secondary" ? "text-secondary" : "text-primary",
            )}
            aria-hidden="true"
          >
            {labelIcon}
          </span>
        )}
        {label}
      </span>

      <div
        role="radiogroup"
        aria-labelledby={id}
        onKeyDown={handleKeyDown}
        className={cn("grid", gridClassName)}
      >
        {children}
      </div>
    </div>
  );
}

interface SelectableOptionCardProps {
  selected: boolean;
  onSelect: () => void;
  title: string;
  description: string;
  icon?: ReactNode;
  footerLabel?: string;
  footerBadge?: string;
  compact?: boolean;
  accent?: AccentTone;
  className?: string;
}

export function SelectableOptionCard({
  selected,
  onSelect,
  title,
  description,
  icon,
  footerLabel,
  footerBadge,
  compact = false,
  accent = "primary",
  className,
}: SelectableOptionCardProps) {
  const isSecondary = accent === "secondary";

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      className={cn(
        "relative group flex flex-col items-start text-left rounded-lg border transition-all duration-200 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        compact ? "p-3" : "p-4",
        selected
          ? isSecondary
            ? "border-secondary bg-secondary/5 ring-1 ring-secondary/40 shadow"
            : "border-primary bg-primary/5 ring-1 ring-primary/40 shadow"
          : "border-border/50 bg-card/30 hover:bg-muted/20 hover:border-border",
        className,
      )}
    >
      {selected && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in duration-150",
            isSecondary ? "text-secondary" : "text-primary",
            compact ? "top-2.5 right-2.5" : "top-3 right-3",
          )}
        >
          <CheckCircle2 className={compact ? "w-3.5 h-3.5" : "w-5 h-5"} />
        </span>
      )}

      {icon && (
        <span
          aria-hidden="true"
          className="flex items-center justify-center w-10 h-10 rounded-md bg-background border border-border/50 mb-4 group-hover:scale-105 transition-transform shrink-0"
        >
          <span
            className={cn(
              "transition-colors",
              selected
                ? isSecondary
                  ? "text-secondary"
                  : "text-primary"
                : "text-muted-foreground group-hover:text-foreground",
            )}
          >
            {icon}
          </span>
        </span>
      )}

      <span
        className={cn(
          "flex flex-col",
          compact ? "gap-1 pr-5" : "gap-1.5 mb-4",
        )}
      >
        <span
          className={cn(
            "font-heading font-black uppercase tracking-wider transition-colors",
            compact ? "text-[11px]" : "text-sm",
            selected
              ? "text-foreground"
              : "text-foreground/85 group-hover:text-foreground",
          )}
        >
          {title}
        </span>
        <span
          className={cn(
            "font-sans text-muted-foreground leading-relaxed",
            compact ? "text-[11px]" : "text-xs",
          )}
        >
          {description}
        </span>
      </span>

      {footerLabel && footerBadge && (
        <span className="mt-auto pt-3 border-t border-border/40 w-full flex items-center justify-between gap-2">
          <span className="font-sans text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
            {footerLabel}
          </span>
          <span
            className={cn(
              "font-heading text-xs font-bold px-2 py-0.5 rounded-sm border tabular-nums",
              selected
                ? isSecondary
                  ? "bg-background text-secondary border-secondary/30"
                  : "bg-background text-primary border-primary/30"
                : "bg-muted/50 text-muted-foreground border-border/50",
            )}
          >
            {footerBadge}
          </span>
        </span>
      )}
    </button>
  );
}
