import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";

export default function FederationSquadNotFound() {
  return (
    <div className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-14 text-center">
      <ShieldAlert
        className="mb-3 size-10 text-muted-foreground/80"
        aria-hidden="true"
      />
      <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
        Elenco Não Encontrado
      </h1>
      <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
        Esta federação, temporada ou clube não foi encontrado ou você não possui
        permissão para acessá-lo.
      </p>
      <Button
        asChild
        className="mt-5 h-10 gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
      >
        <Link href="/app/my-federations">
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Voltar para Minhas Federações</span>
        </Link>
      </Button>
    </div>
  );
}
