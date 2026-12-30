"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";

interface FederationSquadErrorProps {
  reset: () => void;
}

export default function FederationSquadError({
  reset,
}: FederationSquadErrorProps) {
  return (
    <div
      role="alert"
      className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-tertiary/55 bg-bento-card px-6 py-14 text-center"
    >
      <AlertTriangle
        className="mb-3 size-10 text-tertiary"
        aria-hidden="true"
      />
      <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
        Erro Inesperado no Elenco
      </h1>
      <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
        Não foi possível carregar a Central de Elenco e Táticas neste momento.
        Tente novamente ou volte para suas federações.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button
          type="button"
          onClick={reset}
          className="h-10 cursor-pointer gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          <span>Tentar Novamente</span>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-10 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
        >
          <Link href="/app/my-federations">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Voltar para Minhas Federações</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}
