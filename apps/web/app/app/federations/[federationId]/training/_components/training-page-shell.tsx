"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Dices,
  Dumbbell,
  Gamepad2,
  Landmark,
  LayoutDashboard,
  Lock,
  Shirt,
  Trophy,
  UserCheck,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  FederationBridgeNoticeCard,
  FederationRouteErrorCard,
} from "../../../../../../components/federation-route-feedback";
import {
  TRAINING_MULTIPLIER_LABELS,
  TRAINING_PROGRESS_LABELS,
  getFederationInitials,
  getSafeImageUrl,
} from "../../../../../../lib/formatters";
import FederationTrainingLoading from "../loading";
import { useFederationTraining } from "./use-federation-training";

interface TrainingPageShellProps {
  federationId: string;
}

export function TrainingPageShell({ federationId }: TrainingPageShellProps) {
  const { selectFederation } = useActiveFederation();
  const {
    isLoading,
    isNotFound,
    loadError,
    retry,
    scenario,
    policy,
    activeClub,
    isMemberOfFederation,
    hasActiveSeason,
    isDraftLocked,
    isSeasonFinished,
  } = useFederationTraining({ federationId });

  if (isLoading) {
    return <FederationTrainingLoading />;
  }

  if (isNotFound) {
    notFound();
  }

  if (loadError || !scenario) {
    return (
      <FederationRouteErrorCard
        title="Não Foi Possível Carregar o Centro de Treinos"
        description={
          loadError?.message ??
          "Não foi possível obter as regras do Centro de Treinos desta federação."
        }
        errorCode={loadError?.code}
        onRetry={retry}
      />
    );
  }

  const safeAvatarUrl = getSafeImageUrl(activeClub?.logoUrl || scenario.logo);
  const avatarFallback = activeClub
    ? activeClub.abbreviation
    : getFederationInitials(scenario.federationName);

  const enabledPillars: string[] = [];
  if (policy.allowStats) enabledPillars.push("Atributos 1–99 & 1–8");
  if (policy.allowSpecialSkills) enabledPillars.push("23 ★ Estrelas");
  if (policy.allowPositions) enabledPillars.push("Posições PES 6");
  const scopeLabel =
    enabledPillars.length > 0 ? enabledPillars.join(" • ") : "Bloqueado";

  const statusBadge = !hasActiveSeason
    ? {
        label: "Entre Temporadas",
        badgeClass: "border-border/80 bg-background/75 text-muted-foreground",
        dotClass: "bg-muted-foreground",
      }
    : isDraftLocked
      ? {
          label: "Pré-Temporada • Aguardando Draft",
          badgeClass: "border-secondary/45 bg-secondary/12 text-secondary",
          dotClass: "bg-secondary motion-safe:animate-pulse",
        }
      : !policy.trainingEnabled
        ? {
            label: "Treinos Desativados",
            badgeClass: "border-tertiary/45 bg-tertiary/12 text-tertiary",
            dotClass: "bg-tertiary",
          }
        : isSeasonFinished
          ? {
              label: "Temporada Encerrada",
              badgeClass:
                "border-border/80 bg-background/75 text-muted-foreground",
              dotClass: "bg-muted-foreground",
            }
          : {
              label: "Pré-Temporada • Fase 6 em Implantação",
              badgeClass: "border-primary/40 bg-primary/12 text-primary",
              dotClass: "bg-primary motion-safe:animate-pulse",
            };

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <nav
        aria-label="Navegação da federação"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link
            href="/app/federations"
            className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Federações</span>
          </Link>
          <span aria-hidden="true">/</span>
          {isMemberOfFederation ? (
            <button
              type="button"
              onClick={() =>
                selectFederation(federationId, { navigateTo: "dashboard" })
              }
              className="cursor-pointer font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {scenario.federationName}
            </button>
          ) : (
            <span className="font-heading font-bold uppercase tracking-wider text-muted-foreground">
              {scenario.federationName}
            </span>
          )}
          <span aria-hidden="true">/</span>
          <span
            aria-current="page"
            className="font-heading font-bold uppercase tracking-wider text-primary"
          >
            Centro de Treinos
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={`/app/federations/${federationId}/squad`}>
              <Shirt className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Elenco</span>
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              selectFederation(federationId, { navigateTo: "dashboard" })
            }
            className="h-8 cursor-pointer gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-primary"
          >
            <LayoutDashboard
              className="size-3.5 text-primary"
              aria-hidden="true"
            />
            <span>Painel</span>
          </Button>
        </div>
      </nav>

      <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-quaternary/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
              <Avatar className="size-14 shrink-0 rounded-xl border border-primary/40 bg-card shadow-lg sm:size-16">
                {safeAvatarUrl && (
                  <AvatarImage
                    src={safeAvatarUrl}
                    alt={
                      activeClub
                        ? `Escudo de ${activeClub.name}`
                        : `Escudo de ${scenario.federationName}`
                    }
                    className={
                      activeClub ? "object-contain p-1.5" : "object-cover"
                    }
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/12 font-heading text-base font-black uppercase text-primary">
                  {avatarFallback}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                      statusBadge.badgeClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("size-1.5 rounded-full", statusBadge.dotClass)}
                    />
                    <span>{statusBadge.label}</span>
                  </span>

                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                    {scenario.seasonLabel}
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Gamepad2
                      className="size-3 text-primary"
                      aria-hidden="true"
                    />
                    <span>{scenario.patchLabel}</span>
                  </span>
                </div>

                <h1 className="font-heading text-2xl font-black uppercase tracking-tighter text-foreground sm:text-3xl">
                  Centro de{" "}
                  <span className="text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]">
                    Treinamento
                  </span>
                </h1>
                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
                  {activeClub
                    ? `Instalações e regras oficiais de evolução de ${activeClub.name} na federação ${scenario.federationName}.`
                    : `Política oficial de evolução de atletas configurada para ${scenario.federationName}.`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {!hasActiveSeason ? (
        <FederationBridgeNoticeCard
          tone="secondary"
          eyebrow="Entre Temporadas"
          title="Nenhuma Temporada Ativa Nesta Federação"
          icon={<Dumbbell className="size-6" aria-hidden="true" />}
          description={
            <>
              A federação{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              está entre temporadas. As instalações e o regulamento de treinos
              serão exibidos quando a próxima temporada for iniciada.
            </>
          }
          actions={
            <Button
              asChild
              className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href="/app">
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                <span>Voltar ao Painel</span>
              </Link>
            </Button>
          }
        />
      ) : isDraftLocked ? (
        <FederationBridgeNoticeCard
          tone="secondary"
          eyebrow="Pré-Temporada • Aguardando Sala de Draft"
          title="Centro de Treinos Liberado Após o Draft"
          icon={<Dices className="size-6" aria-hidden="true" />}
          description={
            <>
              Assim que a distribuição de clubes e atletas de{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              for finalizada na Sala de Draft, o CT respeitará o regulamento
              oficial desta temporada.
            </>
          }
          actions={
            <>
              <Button
                asChild
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href={`/app/federations/${federationId}/draft`}>
                  <Dices className="size-3.5" aria-hidden="true" />
                  <span>Abrir Sala de Draft</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/onboarding`}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Vínculo &amp; Lobby</span>
                </Link>
              </Button>
            </>
          }
        />
      ) : !policy.trainingEnabled ? (
        <FederationBridgeNoticeCard
          tone="tertiary"
          eyebrow="Regulamento Oficial da Federação"
          title="Treinos Desativados Nesta Temporada"
          icon={<Lock className="size-6" aria-hidden="true" />}
          description={
            policy.disabledReason ??
            "A comissão organizadora manteve os atributos originais dos elencos sem evolução por treino nesta temporada."
          }
          actions={
            <>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/matches`}>
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  <span>Central de Jogos</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
              >
                <Link href={`/app/federations/${federationId}/standings`}>
                  <Trophy className="size-3.5" aria-hidden="true" />
                  <span>Classificação</span>
                </Link>
              </Button>
            </>
          }
        />
      ) : !activeClub ? (
        <FederationBridgeNoticeCard
          tone="primary"
          eyebrow="Vínculo Necessário"
          title="Assuma um Clube para Comandar o CT"
          icon={<UserCheck className="size-6" aria-hidden="true" />}
          description={
            <>
              O Centro de Treinos é vinculado ao clube sob seu comando em{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>
              . Conclua seu vínculo no lobby ou acompanhe o regulamento da
              temporada.
            </>
          }
          actions={
            <Button
              asChild
              className="h-10 gap-2 bg-primary px-5 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href={`/app/federations/${federationId}/onboarding`}>
                <UserCheck className="size-4" aria-hidden="true" />
                <span>Ir para Vínculo &amp; Clube</span>
              </Link>
            </Button>
          }
        />
      ) : (
        <FederationBridgeNoticeCard
          tone="primary"
          eyebrow="Centro de Treinamento & Evolução • Fase 6 em Implantação"
          title={`CT de ${activeClub.name} Sincronizado ao Regulamento`}
          icon={<Dumbbell className="size-6" aria-hidden="true" />}
          description={
            <>
              O motor de sessões de treino, histórico append-only de atributos e
              curva etária PES 6 será ativado na Fase 6 acoplado ao fechamento
              real de rodadas. Nenhum atributo ou ciclo simulado é alterado
              localmente antes da integração oficial do servidor.
            </>
          }
          actions={
            <>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
              >
                <Link href={`/app/federations/${federationId}/squad`}>
                  <Shirt className="size-3.5" aria-hidden="true" />
                  <span>Gerir Elenco ({activeClub.squadCount})</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/finances`}>
                  <Landmark className="size-3.5" aria-hidden="true" />
                  <span>Tesouraria</span>
                </Link>
              </Button>
            </>
          }
        >
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Estações Simultâneas
              </dt>
              <dd className="mt-1 font-heading text-base font-black uppercase tabular-nums text-primary">
                Até {policy.clubSlotLimit ?? 6} atletas
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                Limite configurado por clube no CT
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Cadência &amp; Ritmo
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground">
                {TRAINING_PROGRESS_LABELS[policy.progressBy]}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                Multiplicador:{" "}
                {TRAINING_MULTIPLIER_LABELS[policy.durationMultiplier]}
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Teto de Evolução
              </dt>
              <dd className="mt-1 font-heading text-base font-black uppercase tabular-nums text-secondary">
                Cap {policy.maxAttributeCap}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                Sem corte retroativo acima do teto
              </p>
            </div>

            <div className="rounded-xl border border-border/75 bg-background/60 p-4">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Modalidades Liberadas
              </dt>
              <dd className="mt-1 font-heading text-xs font-black uppercase text-foreground">
                {scopeLabel}
              </dd>
              <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                Elegibilidade global GK ↔ Linha
              </p>
            </div>
          </dl>
        </FederationBridgeNoticeCard>
      )}
    </div>
  );
}
