"use client";

import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Info,
} from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

export type ValidationAlertSeverity = "success" | "warning" | "error" | "info";

export type ValidationAlertAction = {
  key: string;
  label: string;
  onClick: () => void;
};

interface ValidationAlertCardProps {
  severity: ValidationAlertSeverity;
  title: string;
  description: ReactNode;
  icon?: ReactNode;
  actions?: ValidationAlertAction[];
}

const SEVERITY_STYLES: Record<
  ValidationAlertSeverity,
  {
    bar: string;
    iconBox: string;
    title: string;
    defaultIcon: ReactNode;
  }
> = {
  success: {
    bar: "bg-primary shadow-[0_0_12px_var(--primary)]",
    iconBox: "bg-primary/10 border-primary/20 text-primary",
    title: "text-primary",
    defaultIcon: <CheckCircle2 className="w-5 h-5" aria-hidden="true" />,
  },
  warning: {
    bar: "bg-quaternary shadow-[0_0_12px_var(--quaternary)]",
    iconBox: "bg-quaternary/10 border-quaternary/20 text-quaternary",
    title: "text-quaternary",
    defaultIcon: <AlertTriangle className="w-5 h-5" aria-hidden="true" />,
  },
  error: {
    bar: "bg-destructive shadow-[0_0_12px_var(--destructive)]",
    iconBox: "bg-destructive/10 border-destructive/20 text-destructive",
    title: "text-destructive",
    defaultIcon: <AlertTriangle className="w-5 h-5" aria-hidden="true" />,
  },
  info: {
    bar: "bg-secondary shadow-[0_0_12px_var(--secondary)]",
    iconBox: "bg-secondary/10 border-secondary/20 text-secondary",
    title: "text-secondary",
    defaultIcon: <Info className="w-5 h-5" aria-hidden="true" />,
  },
};

export function ValidationAlertCard({
  severity,
  title,
  description,
  icon,
  actions,
}: ValidationAlertCardProps) {
  const style = SEVERITY_STYLES[severity];

  return (
    <div className="relative overflow-hidden bg-card/40 border border-border p-3.5 flex gap-3 items-start">
      <div
        aria-hidden="true"
        className={cn("absolute top-0 left-0 w-1 h-full", style.bar)}
      />
      <div className={cn("p-2 rounded-lg border shrink-0", style.iconBox)}>
        {icon ?? style.defaultIcon}
      </div>
      <div className="flex-1 min-w-0">
        <h4
          className={cn(
            "font-heading text-xs font-black uppercase tracking-wide mb-1 leading-tight",
            style.title,
          )}
        >
          {title}
        </h4>
        <p className="text-xs font-medium text-muted-foreground leading-relaxed">
          {description}
        </p>

        {actions && actions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
            {actions.map((action) => (
              <button
                key={action.key}
                type="button"
                onClick={action.onClick}
                className="inline-flex items-center gap-1 text-[10px] font-heading font-bold uppercase tracking-wider px-2 py-1 rounded-sm border border-border/70 bg-background/80 text-foreground hover:border-secondary/60 hover:text-secondary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {action.label}
                <ArrowUpRight
                  className="w-3 h-3 shrink-0"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
