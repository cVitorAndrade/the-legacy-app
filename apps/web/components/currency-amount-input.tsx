"use client";

import type { ChangeEvent } from "react";
import { MAX_MONETARY_ENTRY_AMOUNT_NUMBER } from "@repo/contracts";
import { X } from "lucide-react";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";

const PT_BR_INTEGER_FORMATTER = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

const DEFAULT_MAX_AMOUNT = MAX_MONETARY_ENTRY_AMOUNT_NUMBER;

export type CurrencyTone = "default" | "primary" | "secondary" | "destructive";

const TONE_BORDER: Record<CurrencyTone, string> = {
  default: "border-border/70 focus-within:border-primary/60",
  primary: "border-primary/40 focus-within:border-primary",
  secondary: "border-secondary/40 focus-within:border-secondary",
  destructive: "border-destructive/50 focus-within:border-destructive",
};

const TONE_PREFIX: Record<CurrencyTone, string> = {
  default: "text-muted-foreground",
  primary: "text-primary",
  secondary: "text-secondary",
  destructive: "text-destructive",
};

interface CurrencyAmountInputBaseProps {
  id?: string;
  currencySymbol: string;
  prefixSign?: "+" | "-";
  suffix?: string;
  placeholder?: string;
  max?: number;
  tone?: CurrencyTone;
  compact?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  ariaLabel?: string;
  className?: string;
}

interface CurrencyAmountInputProps extends CurrencyAmountInputBaseProps {
  value: number;
  onChange: (value: number) => void;
}

interface OptionalCurrencyAmountInputProps extends CurrencyAmountInputBaseProps {
  value: number | null;
  onChange: (value: number | null) => void;
  clearLabel?: string;
}

function parseIntegerDigits(raw: string, max: number): number | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 0) return null;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.min(max, parsed);
}

/**
 * Regra: A19-08 / frontend.md — input monetário inteiro promovido para `apps/web/components/`
 * para uso compartilhado entre Wizard e rotas de Mercado/Tesouraria sem imports cruzados.
 */
export function CurrencyAmountInput({
  id,
  value,
  onChange,
  currencySymbol,
  prefixSign,
  suffix,
  placeholder = "0",
  max = DEFAULT_MAX_AMOUNT,
  tone = "default",
  compact = false,
  disabled = false,
  invalid = false,
  describedBy,
  ariaLabel,
  className,
}: CurrencyAmountInputProps) {
  const activeTone: CurrencyTone = invalid ? "destructive" : tone;
  const formattedSymbol = currencySymbol.trim() || "€";
  const displayValue = PT_BR_INTEGER_FORMATTER.format(
    Math.max(0, Math.trunc(value)),
  );

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseIntegerDigits(e.target.value, max);
    onChange(parsed ?? 0);
  };

  return (
    <div
      className={cn(
        "flex items-center rounded-md border bg-card transition-colors focus-within:ring-1 focus-within:ring-ring overflow-hidden",
        compact ? "h-9" : "h-10",
        TONE_BORDER[activeTone],
        disabled && "opacity-55 pointer-events-none bg-muted/30",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex items-center justify-center h-full px-2.5 bg-background/60 border-r border-border/50 font-mono text-xs font-bold shrink-0 select-none",
          TONE_PREFIX[activeTone],
        )}
      >
        {prefixSign && <span className="mr-0.5">{prefixSign}</span>}
        {formattedSymbol}
      </span>

      <Input
        id={id}
        type="text"
        inputMode="numeric"
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-label={ariaLabel}
        className={cn(
          "h-full flex-1 min-w-0 border-none bg-transparent shadow-none focus-visible:ring-0 font-heading font-bold tabular-nums text-foreground",
          compact ? "text-xs px-2.5" : "text-sm px-3",
        )}
      />

      {suffix && (
        <span
          aria-hidden="true"
          className="pr-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground shrink-0 select-none"
        >
          {suffix}
        </span>
      )}
    </div>
  );
}

export function OptionalCurrencyAmountInput({
  id,
  value,
  onChange,
  currencySymbol,
  prefixSign,
  suffix,
  placeholder = "Opcional",
  max = DEFAULT_MAX_AMOUNT,
  tone = "default",
  compact = false,
  disabled = false,
  invalid = false,
  describedBy,
  ariaLabel,
  clearLabel = "Limpar valor",
  className,
}: OptionalCurrencyAmountInputProps) {
  const activeTone: CurrencyTone = invalid ? "destructive" : tone;
  const formattedSymbol = currencySymbol.trim() || "€";
  const displayValue =
    value === null
      ? ""
      : PT_BR_INTEGER_FORMATTER.format(Math.max(0, Math.trunc(value)));

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseIntegerDigits(e.target.value, max);
    onChange(parsed);
  };

  return (
    <div
      className={cn(
        "flex items-center rounded-md border bg-card transition-colors focus-within:ring-1 focus-within:ring-ring overflow-hidden",
        compact ? "h-9" : "h-10",
        TONE_BORDER[activeTone],
        disabled && "opacity-55 pointer-events-none bg-muted/30",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex items-center justify-center h-full px-2.5 bg-background/60 border-r border-border/50 font-mono text-xs font-bold shrink-0 select-none",
          TONE_PREFIX[activeTone],
        )}
      >
        {prefixSign && <span className="mr-0.5">{prefixSign}</span>}
        {formattedSymbol}
      </span>

      <Input
        id={id}
        type="text"
        inputMode="numeric"
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-label={ariaLabel}
        className={cn(
          "h-full flex-1 min-w-0 border-none bg-transparent shadow-none focus-visible:ring-0 font-heading font-bold tabular-nums text-foreground placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/60",
          compact ? "text-xs px-2.5" : "text-sm px-3",
        )}
      />

      {suffix && (
        <span
          aria-hidden="true"
          className="pr-2 font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground shrink-0 select-none"
        >
          {suffix}
        </span>
      )}

      {value !== null && !disabled && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={clearLabel}
          className="flex items-center justify-center h-full px-2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
