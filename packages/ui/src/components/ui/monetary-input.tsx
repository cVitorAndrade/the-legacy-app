"use client";

import * as React from "react";
import { MAX_MONETARY_ENTRY_AMOUNT_NUMBER } from "@repo/contracts";
import { cn } from "@repo/ui/lib/utils";
import { Input } from "./input";

const PT_BR_INTEGER_FORMATTER = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

export type MonetaryInputTone =
  | "default"
  | "primary"
  | "secondary"
  | "destructive";

const TONE_BORDER: Readonly<Record<MonetaryInputTone, string>> = {
  default: "border-border/70 focus-within:border-primary/60",
  primary: "border-primary/40 focus-within:border-primary",
  secondary: "border-secondary/40 focus-within:border-secondary",
  destructive: "border-destructive/50 focus-within:border-destructive",
};

const TONE_PREFIX: Readonly<Record<MonetaryInputTone, string>> = {
  default: "text-muted-foreground",
  primary: "text-primary",
  secondary: "text-secondary",
  destructive: "text-destructive",
};

export interface MonetaryInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "defaultValue" | "onChange" | "max"
  > {
  /** Símbolo da moeda da federação (FIN-MOE-01). Padrão: `"€"`. */
  currencySymbol?: string;
  prefixSign?: "+" | "-";
  suffix?: string;
  tone?: MonetaryInputTone;
  compact?: boolean;
  invalid?: boolean;
  /** Valor monetário estritamente inteiro (FIN-LED-03). */
  value?: number;
  onChange?: (value: number) => void;
  /** Teto inteiro permitido. Padrão: `MAX_MONETARY_ENTRY_AMOUNT_NUMBER` (1T). */
  max?: number;
}

/**
 * Regra: FIN-LED-03 — Converte texto digitado em inteiro não-negativo sem ponto flutuante.
 */
export function parseMonetaryIntegerInput(
  raw: string,
  max: number = MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
): number | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 0) {
    return null;
  }
  const safeMax =
    Number.isSafeInteger(max) && max >= 0
      ? max
      : MAX_MONETARY_ENTRY_AMOUNT_NUMBER;
  try {
    const parsedBig = BigInt(digits);
    const maxBig = BigInt(safeMax);
    return Number(parsedBig > maxBig ? maxBig : parsedBig);
  } catch {
    return null;
  }
}

export const MonetaryInput = React.forwardRef<
  HTMLInputElement,
  MonetaryInputProps
>(
  (
    {
      className,
      currencySymbol = "€",
      prefixSign,
      suffix,
      tone = "default",
      compact = false,
      invalid = false,
      disabled = false,
      placeholder = "0",
      onChange,
      onFocus,
      value,
      max = MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const hasAriaInvalid =
      ariaInvalid !== undefined &&
      ariaInvalid !== false &&
      ariaInvalid !== "false";
    const isInvalid = Boolean(invalid || hasAriaInvalid);
    const activeTone: MonetaryInputTone = isInvalid ? "destructive" : tone;
    const formattedSymbol = currencySymbol.trim() || "€";
    const safeNumericValue =
      typeof value === "number" && Number.isFinite(value)
        ? Math.max(0, Math.trunc(value))
        : undefined;
    const displayValue =
      safeNumericValue !== undefined
        ? PT_BR_INTEGER_FORMATTER.format(safeNumericValue)
        : "";

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      const target = e.currentTarget;
      target.setSelectionRange(target.value.length, target.value.length);
      onFocus?.(e);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const parsed = parseMonetaryIntegerInput(e.target.value, max);
      onChange?.(parsed ?? 0);
    };

    return (
      <div
        className={cn(
          "flex w-full items-center overflow-hidden rounded-md border bg-card transition-colors focus-within:ring-1 focus-within:ring-ring",
          compact ? "h-9" : "h-10",
          TONE_BORDER[activeTone],
          disabled && "pointer-events-none bg-muted/30 opacity-55",
          className,
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "flex h-full shrink-0 select-none items-center justify-center border-r border-border/50 bg-background/60 px-2.5 font-mono text-xs font-bold",
            TONE_PREFIX[activeTone],
          )}
        >
          {prefixSign && <span className="mr-0.5">{prefixSign}</span>}
          {formattedSymbol}
        </span>

        <Input
          {...props}
          type="text"
          inputMode="numeric"
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={invalid ? true : ariaInvalid}
          className={cn(
            "h-full min-w-0 flex-1 border-none bg-transparent font-heading font-bold text-foreground tabular-nums shadow-none focus-visible:ring-0 disabled:opacity-100",
            compact ? "px-2.5 text-xs" : "px-3 text-sm",
          )}
          onFocus={handleFocus}
          onChange={handleChange}
          value={displayValue}
          ref={ref}
        />

        {suffix && (
          <span
            aria-hidden="true"
            className="shrink-0 select-none pr-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
          >
            {suffix}
          </span>
        )}
      </div>
    );
  },
);
MonetaryInput.displayName = "MonetaryInput";
