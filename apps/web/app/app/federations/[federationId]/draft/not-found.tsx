import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";

export default function FederationDraftNotFound() {
  return (
    <div className="mx-auto mt-10 flex max-w-lg flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-bento-card px-6 py-14 text-center">
      <Shield
        className="mb-3 size-10 text-muted-foreground/70"
        aria-hidden="true"
      />
      <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
        Sala de Draft Não Encontrada
      </h1>
      <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
        Esta federação não existe ou você não possui vínculo ativo para acessar
        sua Sala de Draft.
      </p>
      <Button
        asChild
        className="mt-5 h-10 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
      >
        <Link href="/app/federations">
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Voltar para Federações</span>
        </Link>
      </Button>
    </div>
  );
}
