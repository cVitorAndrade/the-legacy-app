"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Dumbbell,
  Gavel,
  Landmark,
  LayoutDashboard,
  Shirt,
  Trophy,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { useActiveFederation } from "../../../../../components/active-federation-provider";
import type { FederationOnboardingScenario } from "../onboarding/_components/onboarding-mock-data";

export type FederationPlaceholderSectionKey =
  | "squad"
  | "training"
  | "finances";

interface FederationSectionPlaceholderProps {
  federationId: string;
  section: FederationPlaceholderSectionKey;
  initialScenario: FederationOnboardingScenario | null;
}

const SECTION_META: Record<
  FederationPlaceholderSectionKey,
  {
    title: string;
    highlight: string;
    description: string;
    plannedItems: readonly string[];
    icon: typeof Shirt;
  }
> = {
  squad: {
    title: "Meu",
    highlight: "Elenco",
    description:
      "Página própria em construção para gestão completa do elenco PES 6, formação tática, contratos, salários e sincronização de Option File.",
    plannedItems: [
      "Prancheta tática titular e reservas com posições e estrelas de habilidade PES 6",
      "Gestão de contratos, empréstimos, salários e multas rescisórias",
      "Sincronização de atributos via Option File (.opt) oficial da temporada",
    ],
    icon: Shirt,
  },
  training: {
    title: "Centro de",
    highlight: "Treinos",
    description:
      "Página própria em construção para evolução de atributos numéricos e desbloqueio de habilidades especiais (estrelas) do PES 6 durante a temporada.",
    plannedItems: [
      "Fila de treinos simultâneos por clube respeitando o limite configurado pela federação",
      "Evolução de atributos PES 6 e desbloqueio de estrelas especiais (Artilheiro, Driblador, Armador)",
      "Acompanhamento de progresso por rodada fechada ou semana de calendário com histórico auditável",
    ],
    icon: Dumbbell,
  },
  finances: {
    title: "Gestão",
    highlight: "Financeira",
    description:
      "Página própria em construção para o ledger imutável do clube, folha salarial, bônus por partida, premiações e projeção de caixa.",
    plannedItems: [
      "Extrato auditável (append-only) de compras, vendas, salários, prêmios e multas",
      "Simulador de teto salarial e margem livre para leilões ao vivo",
      "Previsão de fechamento financeiro da temporada por divisão",
    ],
    icon: Landmark,
  },
};

export function FederationSectionPlaceholder({
  federationId,
  section,
  initialScenario,
}: FederationSectionPlaceholderProps) {
  const { activeMembership } = useActiveFederation();
  const meta = SECTION_META[section];
  const Icon = meta.icon;

  const federationName =
    activeMembership?.federationId === federationId
      ? activeMembership.federationName
      : (initialScenario?.federationName ?? "Federação Ativa");

  const seasonLabel =
    activeMembership?.federationId === federationId
      ? activeMembership.seasonLabel
      : (initialScenario?.seasonLabel ?? "Temporada Atual");

  return (
    <div className="flex flex-col gap-5 pb-10 pt-4">
      <nav
        aria-label="Navegação da federação"
        className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
      >
        <Link
          href="/app"
          className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>{federationName}</span>
        </Link>
        <span aria-hidden="true">/</span>
        <span
          aria-current="page"
          className="font-heading font-bold uppercase tracking-wider text-primary"
        >
          {meta.title} {meta.highlight}
        </span>
      </nav>

      <section className="relative overflow-hidden rounded-2xl border border-border/80 bg-bento-card p-6 shadow-2xl sm:p-10">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-primary via-secondary to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-64 rounded-full bg-secondary/10 blur-3xl"
        />

        <div className="relative z-10 max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-secondary/40 bg-secondary/12 px-2.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-secondary motion-safe:animate-pulse"
              />
              <span>Página Dedicada • Próximo Módulo</span>
            </span>
            <span className="rounded-sm border border-border/80 bg-background/70 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {seasonLabel}
            </span>
          </div>

          <div className="flex items-start gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/12 text-primary">
              <Icon className="size-7" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-heading text-3xl font-black uppercase tracking-tighter text-foreground sm:text-4xl">
                {meta.title}{" "}
                <span className="text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]">
                  {meta.highlight}
                </span>
              </h1>
              <p className="mt-2 font-sans text-sm leading-relaxed text-muted-foreground">
                {meta.description}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border/75 bg-background/60 p-4">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              O que entrará nesta tela
            </p>
            <ul className="mt-2.5 space-y-2">
              {meta.plannedItems.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 font-sans text-xs leading-relaxed text-foreground/90"
                >
                  <span
                    aria-hidden="true"
                    className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button
              asChild
              variant="default"
              className="h-10 gap-2 bg-primary px-4 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href={`/app/federations/${federationId}/standings`}>
                <Trophy className="size-4" aria-hidden="true" />
                <span>Ver Classificação</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="h-10 gap-2 border-border/80 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:text-primary"
            >
              <Link href="/app">
                <LayoutDashboard className="size-4" aria-hidden="true" />
                <span>Painel da Federação</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="h-10 gap-2 border-border/80 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/45 hover:text-secondary"
            >
              <Link href={`/app/federations/${federationId}/matches`}>
                <CalendarDays className="size-4" aria-hidden="true" />
                <span>Central de Jogos</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="h-10 gap-2 border-border/80 bg-card px-4 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/45 hover:text-secondary"
            >
              <Link href={`/app/league/${federationId}/market`}>
                <Gavel className="size-4" aria-hidden="true" />
                <span>Mercado &amp; Leilões</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
