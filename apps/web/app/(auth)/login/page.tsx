import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { Gavel, Shield, Trophy } from "lucide-react";
import { Skeleton } from "@repo/ui/components/ui/skeleton";
import { LoginForm } from "./_components/login-form";

export const metadata: Metadata = {
  title: "Entrar",
  description:
    "Acesse sua conta na THE LEGACY para gerenciar sua federação, elenco e temporada de PES 6.",
};

function LoginFormSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mx-auto w-full max-w-md space-y-6"
    >
      <span className="sr-only">Carregando formulário de login...</span>
      <div className="space-y-2">
        <Skeleton className="h-9 w-3/4 max-w-64" />
        <Skeleton className="h-4 w-4/5 max-w-80" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen w-full overflow-hidden bg-background text-foreground">
      <div className="relative hidden w-[60%] flex-col overflow-hidden border-r border-border/50 bg-background lg:flex">
        <div className="pointer-events-none absolute inset-0 z-0">
          <Image
            src="/images/auth-stadium-bg.jpg"
            alt="Estádio escuro com iluminação verde focada no gramado e arquibancadas"
            fill
            priority
            sizes="60vw"
            className="object-cover opacity-50 mix-blend-luminosity"
          />
          <div className="absolute inset-0 z-10 bg-linear-to-br from-primary/10 via-background/85 to-background" />
        </div>

        <div className="relative z-20 flex h-full flex-col justify-between p-8 xl:p-12">
          <div className="flex items-center space-x-3">
            <span className="font-heading text-2xl font-bold tracking-tighter text-primary italic underline xl:text-3xl">
              THE LEGACY
            </span>
          </div>

          <div className="my-auto max-w-2xl">
            <h2 className="mb-4 font-heading text-5xl leading-none font-black tracking-tighter text-foreground uppercase xl:mb-6 xl:text-7xl">
              O TOPO
              <br />
              TE AGUARDA
            </h2>
            <p className="max-w-md border-l-4 border-primary pl-4 font-sans text-base leading-relaxed font-medium text-muted-foreground xl:text-xl">
              A temporada não para. Faça login para gerenciar sua federação,
              acompanhar o draft, os leilões e manter seu clube no topo.
            </p>

            <div className="mt-10 grid w-full max-w-xl grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="relative overflow-hidden rounded-xl border border-primary/25 bg-card/40 p-5 backdrop-blur-md">
                <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Trophy className="size-4" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-base font-bold tracking-wide text-foreground uppercase">
                  Federações &amp; Temporadas
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Divisões, copas, regras configuráveis e histórico preservado a
                  cada temporada.
                </p>
              </div>

              <div className="relative overflow-hidden rounded-xl border border-secondary/25 bg-card/40 p-5 backdrop-blur-md">
                <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                  <Gavel className="size-4" aria-hidden="true" />
                </div>
                <h3 className="font-heading text-base font-bold tracking-wide text-foreground uppercase">
                  Draft &amp; Leilões
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Dispute craques em tempo real com regras financeiras claras e
                  servidor autoritativo.
                </p>
              </div>

              <div className="relative overflow-hidden rounded-xl border border-border/60 bg-card/40 p-5 backdrop-blur-md sm:col-span-2">
                <div className="flex items-start gap-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-quaternary/15 text-quaternary">
                    <Shield className="size-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-heading text-base font-bold tracking-wide text-foreground uppercase">
                      Elenco, Finanças &amp; Option File PES 6
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Controle táticas de 364 bytes, folha salarial em ledger
                      auditável e sincronização fiel com o arquivo .opt da sua
                      federação.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs font-medium tracking-wide text-muted-foreground/85">
            Gestão competitiva de federações de PES 6.
          </p>
        </div>
      </div>

      <div className="relative z-20 flex w-full flex-col justify-center overflow-y-auto border-l border-border/50 bg-background px-8 py-12 sm:px-16 lg:w-[40%]">
        <div className="mb-12 flex justify-center lg:hidden">
          <span className="font-heading text-2xl font-black tracking-tighter text-primary uppercase italic underline">
            The Legacy
          </span>
        </div>

        <Suspense fallback={<LoginFormSkeleton />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
