"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";

interface FederationSlugErrorProps {
  reset: () => void;
}

export default function FederationSlugError({
  reset,
}: FederationSlugErrorProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <section
        role="alert"
        aria-label="Erro ao abrir atalho da federação"
        className="w-full max-w-md space-y-5 rounded-xl border border-destructive/45 bg-bento-card p-6 text-center shadow-2xl"
      >
        <div className="mx-auto flex size-12 items-center justify-center rounded-lg border border-destructive/40 bg-destructive/10 text-destructive">
          <AlertTriangle className="size-6" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
            Erro ao Abrir Federação
          </h1>
          <p className="font-sans text-xs leading-relaxed text-muted-foreground">
            Ocorreu uma falha inesperada ao processar o endereço da federação.
            Tente novamente ou retorne ao painel principal.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button
            type="button"
            onClick={reset}
            className="h-10 cursor-pointer gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Tentar Novamente
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-10 gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground"
          >
            <Link href="/app">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Ir ao Painel
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
