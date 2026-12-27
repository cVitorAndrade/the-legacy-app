import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { Globe, Store, Users } from "lucide-react";
import { Skeleton } from "@repo/ui/components/ui/skeleton";
import { CreateUserForm } from "./_components/create-user-form";

export const metadata: Metadata = {
  title: "Criar conta",
  description:
    "Crie sua conta na THE LEGACY para participar de federações, drafts e temporadas de PES 6.",
};

function SignupFormSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mx-auto w-full max-w-md space-y-6"
    >
      <span className="sr-only">Carregando formulário de cadastro...</span>
      <div className="space-y-2">
        <Skeleton className="h-9 w-3/4 max-w-64" />
        <Skeleton className="h-4 w-4/5 max-w-80" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <div className="flex h-full min-h-screen w-full">
      <div className="relative hidden flex-col justify-end overflow-hidden bg-background p-12 lg:flex lg:w-[60%]">
        <div className="pointer-events-none absolute inset-0 z-0">
          <Image
            src="/images/auth-stadium-bg.jpg"
            alt="Estádio iluminado à noite representando o início da jornada na THE LEGACY"
            fill
            priority
            sizes="60vw"
            className="object-cover opacity-50 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-linear-to-t from-background via-background/80 to-transparent" />
          <div className="absolute inset-0 bg-linear-to-r from-background/50 via-transparent to-background" />
        </div>

        <div className="relative z-10 max-w-2xl">
          <div className="mb-16">
            <span className="font-heading text-3xl font-black tracking-tighter text-primary uppercase italic underline">
              The Legacy
            </span>
          </div>
          <h2 className="mb-6 inline-block font-heading text-6xl leading-none font-black tracking-tighter text-foreground uppercase">
            Comece o seu
            <br />
            <span className="text-primary">Legado</span>
          </h2>

          <p className="mb-12 max-w-md text-xl font-medium text-muted-foreground">
            Assuma a prancheta. Monte seu elenco, negocie craques e prepare-se
            para levar seu time ao topo da tabela.
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div className="group relative flex flex-col gap-4 overflow-hidden rounded-xl border border-primary/30 bg-card/40 p-6 shadow-lg backdrop-blur-xl">
              <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-primary/10 via-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary">
                <Store
                  className="size-5 text-primary-foreground"
                  aria-hidden="true"
                />
              </div>
              <div>
                <h3 className="font-heading text-lg font-bold tracking-wide text-foreground uppercase">
                  LEILÕES EM TEMPO REAL
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Dê lances precisos, contrate grandes craques e monte a equipe
                  dos seus sonhos.
                </p>
              </div>
            </div>

            <div className="group relative flex flex-col gap-4 overflow-hidden rounded-xl border border-secondary/30 bg-card/40 p-6 shadow-lg backdrop-blur-xl">
              <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-secondary/10 via-secondary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

              <div className="flex size-10 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <Globe className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-heading text-lg font-bold tracking-wide text-foreground uppercase">
                  CORRIDA PELO TÍTULO
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Suba de divisão, lidere as estatísticas e leve seu clube à
                  glória máxima nas federações.
                </p>
              </div>
            </div>

            <div className="group relative col-span-2 flex flex-col gap-4 overflow-hidden rounded-xl border border-quaternary/30 bg-card/40 p-6 shadow-lg backdrop-blur-xl">
              <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-quaternary/10 via-quaternary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              <div className="flex items-center gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-quaternary">
                  <Users
                    className="size-5 text-quaternary-foreground"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h3 className="font-heading text-lg font-bold tracking-wide text-foreground uppercase">
                    VIVA A NOSTALGIA!
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    A essência da Master League voltou! Assuma a prancheta,
                    coloque os jogadores pra aquecerem e mostre que a sua
                    genialidade tática continua intacta.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-20 flex w-full flex-col justify-center overflow-y-auto border-l border-border/50 bg-background px-8 py-12 sm:px-16 lg:w-[40%]">
        <div className="mb-12 flex justify-center lg:hidden">
          <span className="font-heading text-2xl font-black tracking-tighter text-primary uppercase italic underline">
            The Legacy
          </span>
        </div>

        <Suspense fallback={<SignupFormSkeleton />}>
          <CreateUserForm />
        </Suspense>
      </div>
    </div>
  );
}
