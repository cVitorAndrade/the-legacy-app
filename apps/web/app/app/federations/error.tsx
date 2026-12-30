"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";

export default function FederationsCatalogError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-6">
      <section
        role="alert"
        aria-label="Erro inesperado ao carregar catálogo de federações"
        className="relative overflow-hidden rounded-2xl border border-destructive/40 bg-bento-card p-6 shadow-xl md:p-8"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-destructive"
        />
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-destructive/35 bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                Falha ao carregar o catálogo
              </h1>
              <p className="max-w-xl font-sans text-xs leading-relaxed text-muted-foreground">
                Não foi possível exibir as federações públicas neste momento.
                Tente recarregar a página.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={reset}
            className="h-10 cursor-pointer gap-2 border-destructive/40 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>Tentar novamente</span>
          </Button>
        </div>
      </section>
    </div>
  );
}
