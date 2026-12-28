"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";

interface NewFederationWizardErrorProps {
  reset: () => void;
}

export default function NewFederationWizardError({
  reset,
}: NewFederationWizardErrorProps) {
  return (
    <div
      role="alert"
      className="mx-auto mt-10 flex max-w-lg flex-col items-center justify-center rounded-2xl border border-destructive/45 bg-bento-card px-6 py-12 text-center shadow-xl"
    >
      <AlertTriangle
        className="mb-3 size-10 text-destructive"
        aria-hidden="true"
      />
      <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
        Falha no Wizard de Criação
      </h1>
      <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
        Ocorreu um erro inesperado ao renderizar o assistente de criação da
        federação. Seu rascunho permanece salvo nesta sessão — tente recarregar
        a etapa ou retorne às suas federações.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <Button
          type="button"
          onClick={reset}
          className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          <span>Tentar Novamente</span>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground"
        >
          <Link href="/app/federations">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Federações</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}
