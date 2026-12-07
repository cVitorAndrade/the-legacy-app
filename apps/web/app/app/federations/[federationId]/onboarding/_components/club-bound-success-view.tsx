"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Dices,
  Gavel,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import { formatCompactCurrencyAmount } from "../../../new/finances/_components/finances-types";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import type { BindingOrigin } from "./use-club-onboarding";

interface ClubBoundSuccessViewProps {
  federationId: string;
  federationName: string;
  seasonLabel: string;
  club: OnboardingClub;
  bindingOrigin: BindingOrigin;
  wasBlindPick: boolean;
  isLiveDraftPending: boolean;
  drawSeed: string;
  onReleaseForPreview: () => void;
}

const ORIGIN_LABELS: Record<
  NonNullable<ClubBoundSuccessViewProps["bindingOrigin"]>,
  string
> = {
  self_pick: "Escolha Livre Confirmada",
  admin_assign: "Vinculado pela Comissão",
  club_draw: "Definido no Sorteio Oficial",
  club_invite: "Vinculado por Convite Direto",
};

export function ClubBoundSuccessView({
  federationId,
  federationName,
  seasonLabel,
  club,
  bindingOrigin,
  wasBlindPick,
  isLiveDraftPending,
  drawSeed,
  onReleaseForPreview,
}: ClubBoundSuccessViewProps) {
  return (
    <section
      aria-label="Confirmação de vínculo ao clube"
      className="overflow-hidden rounded-xl border border-primary/40 bg-bento-card shadow-2xl"
    >
      <div
        aria-hidden="true"
        className="h-1 w-full bg-linear-to-r from-primary via-secondary to-primary/40"
      />

      <div className="relative space-y-6 p-6 md:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="size-20 rounded-xl border-2 border-primary/50 bg-card shadow-xl ring-4 ring-primary/10">
              {club.logoUrl && (
                <AvatarImage
                  src={club.logoUrl}
                  alt={`Escudo oficial de ${club.name}`}
                  className="object-contain p-2"
                />
              )}
              <AvatarFallback className="rounded-xl bg-primary/10 font-heading text-lg font-black uppercase text-primary">
                {club.abbreviation}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/15 px-2.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  <span>Vínculo Ativo</span>
                </span>
                {bindingOrigin && (
                  <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                    {ORIGIN_LABELS[bindingOrigin]}
                  </span>
                )}
                {wasBlindPick && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/40 bg-quaternary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                    <Sparkles className="size-3" aria-hidden="true" />
                    <span>Elenco Revelado</span>
                  </span>
                )}
              </div>

              <h2 className="font-heading text-3xl font-black uppercase tracking-tight text-foreground">
                {club.name}
              </h2>
              <p className="font-sans text-xs text-muted-foreground">
                {federationName} • {seasonLabel} • {club.divisionName}
              </p>
            </div>
          </div>

          {bindingOrigin === "club_draw" && (
            <div className="rounded-md border border-secondary/35 bg-card/70 px-3.5 py-2.5 font-mono text-xs">
              <span className="block font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Seed do Sorteio
              </span>
              <span className="mt-0.5 flex items-center gap-1.5 font-bold text-foreground">
                <Dices className="size-3.5 text-primary" aria-hidden="true" />
                {drawSeed}
              </span>
            </div>
          )}
        </div>

        {/* KPIs do clube assumido */}
        <dl className="relative z-10 grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
          <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Trophy className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Divisão</span>
            </dt>
            <dd className="mt-1 font-heading text-sm font-black uppercase text-foreground">
              {club.divisionName}
            </dd>
          </div>

          <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Coins className="size-3.5 text-primary" aria-hidden="true" />
              <span>Orçamento</span>
            </dt>
            <dd className="mt-1 font-heading text-lg font-black text-primary">
              {formatCompactCurrencyAmount(club.budget, club.currencySymbol)}
            </dd>
          </div>

          <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Shield className="size-3.5 text-quaternary" aria-hidden="true" />
              <span>Média OVR</span>
            </dt>
            <dd className="mt-1 font-heading text-lg font-black text-foreground">
              {club.averageOvr !== null ? club.averageOvr.toFixed(1) : "Draft"}
            </dd>
          </div>

          <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Users className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Plantel</span>
            </dt>
            <dd className="mt-1 font-heading text-lg font-black text-foreground">
              {isLiveDraftPending ? "A definir" : `${club.squadCount} atletas`}
            </dd>
          </div>
        </dl>

        {/* Destaques revelados do elenco */}
        {!isLiveDraftPending && club.highlightPlayers.length > 0 && (
          <div className="relative z-10 space-y-2.5 rounded-lg border border-border/60 bg-card/45 p-4">
            <h3 className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-widest text-foreground">
              <Star className="size-3.5 text-quaternary" aria-hidden="true" />
              <span>Principais Destaques do Seu Elenco</span>
            </h3>
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-3 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
              {club.highlightPlayers.map((player) => {
                const posStyle = getPlayerPositionStyle(player.position);
                return (
                  <li
                    key={player.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-background/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-xs font-bold text-foreground">
                        {player.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        {player.isPreAllocated && (
                          <span className="font-heading text-[9px] font-bold uppercase tracking-wider text-quaternary">
                            Pré-alocado
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "font-heading text-lg font-black tabular-nums",
                        getRatingTextColor(player.overall),
                      )}
                    >
                      {player.overall}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {isLiveDraftPending && (
          <div className="relative z-10 flex flex-col gap-3 rounded-md border border-secondary/35 bg-secondary/10 px-3.5 py-3 text-xs text-secondary sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Dices className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p className="font-sans leading-relaxed">
                <strong className="font-heading uppercase">
                  Pronto para a Sala de Draft:
                </strong>{" "}
                seu clube já está vinculado! Assim que o organizador abrir o
                draft de jogadores da temporada, você comandará{" "}
                <strong className="text-foreground">{club.name}</strong> nas
                escolhas.
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="h-8 shrink-0 gap-1.5 bg-primary px-3 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href={`/app/federations/${federationId}/draft`}>
                <Dices className="size-3.5" aria-hidden="true" />
                <span>Abrir Sala de Draft</span>
              </Link>
            </Button>
          </div>
        )}

        <div className="relative z-10 flex flex-col gap-3 border-t border-border/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReleaseForPreview}
            className="h-9 cursor-pointer gap-1.5 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Liberar Clube (Testar Outro Fluxo)</span>
          </Button>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <Button
              asChild
              variant="outline"
              className="h-10 cursor-pointer gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href="/app/my-federations">Minhas Federações</Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="h-10 cursor-pointer gap-2 border-secondary/45 bg-secondary/10 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href={`/app/federations/${federationId}/market`}>
                <Gavel className="size-4" aria-hidden="true" />
                <span>Mercado &amp; Leilões</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="default"
              className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <Link href="/app">
                <Shield className="size-4" aria-hidden="true" />
                <span>Abrir Painel da Federação</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
