"use client";

import { AlertTriangle, Info, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";

export interface WizardOptCatalogBannerProps {
  isLoading: boolean;
  error: string | null;
  fallbackNotice?: string | null;
  onRetry?: () => void;
}

/**
 * Banner compacto compartilhado pelos passos do Wizard para expor estado de carregamento,
 * aviso de fallback ou erro do catálogo OPT com ação direta de retentativa (`estados-de-interface`).
 */
export function WizardOptCatalogBanner({
  isLoading,
  error,
  fallbackNotice = null,
  onRetry,
}: WizardOptCatalogBannerProps) {
  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-lg border border-border bg-card/60 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-muted-foreground"
      >
        <Loader2
          className="w-4 h-4 text-primary motion-safe:animate-spin shrink-0"
          aria-hidden="true"
        />
        <span>Carregando catálogo do Option File PES 6...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle
            className="w-4 h-4 text-destructive shrink-0"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-destructive">{error}</p>
        </div>
        {onRetry && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRetry}
            className="border-destructive/40 text-destructive hover:bg-destructive/15 font-heading text-[11px] font-bold uppercase tracking-wider shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            Tentar Novamente
          </Button>
        )}
      </div>
    );
  }

  if (fallbackNotice) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-lg border border-quaternary/40 bg-quaternary/10 px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-quaternary"
      >
        <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{fallbackNotice}</span>
      </div>
    );
  }

  return null;
}
