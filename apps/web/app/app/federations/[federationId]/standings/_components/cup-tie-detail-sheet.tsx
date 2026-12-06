"use client";

import Link from "next/link";
import { ArrowRight, Flame, Shield, Swords, Trophy } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/ui/sheet";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import type { CupKnockoutTie } from "./cup-engine";
import type { StandingNavKey } from "./standings-engine";

interface CupTieDetailSheetProps {
  tie: CupKnockoutTie | null;
  cupName: string;
  onClose: () => void;
  buildRankingHref: (target: StandingNavKey) => string;
}

const DECIDED_BY_LABELS: Record<
  Exclude<CupKnockoutTie["decidedBy"], null>,
  string
> = {
  regular: "Definido no placar agregado",
  extra_time: "Definido na prorrogação",
  penalties: "Definido nos pênaltis",
  away_goals: "Definido pelo critério de gol fora",
};

export function CupTieDetailSheet({
  tie,
  cupName,
  onClose,
  buildRankingHref,
}: CupTieDetailSheetProps) {
  if (!tie) {
    return (
      <Sheet open={false} onOpenChange={(open) => !open && onClose()}>
        <SheetContent side="right" className="w-full sm:max-w-md" />
      </Sheet>
    );
  }

  const homeLogo = tie.homeClub ? getSafeImageUrl(tie.homeClub.logoUrl) : null;
  const awayLogo = tie.awayClub ? getSafeImageUrl(tie.awayClub.logoUrl) : null;
  const winnerClub =
    tie.winnerClubId === tie.homeClub?.id
      ? tie.homeClub
      : tie.winnerClubId === tie.awayClub?.id
        ? tie.awayClub
        : null;

  return (
    <Sheet open={Boolean(tie)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto border-l border-border bg-bento-card p-0 scrollbar-thin sm:max-w-md"
      >
        <div
          aria-hidden="true"
          className="h-1.5 w-full shrink-0 bg-linear-to-r from-secondary via-primary to-quaternary"
        />

        <SheetHeader className="border-b border-border/75 bg-card/60 px-5 py-4 text-left">
          <div className="flex items-center gap-2 pr-6">
            <Swords className="size-4 text-secondary" aria-hidden="true" />
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
              {cupName} • {tie.roundName} ({tie.tieCode})
            </span>
          </div>

          <SheetTitle className="mt-1 font-heading text-lg font-black uppercase tracking-tight text-foreground">
            {tie.homeClub?.name ?? tie.homeSeedLabel} vs{" "}
            {tie.awayClub?.name ?? tie.awaySeedLabel}
          </SheetTitle>

          <SheetDescription className="font-sans text-xs text-muted-foreground">
            {tie.decidedBy
              ? DECIDED_BY_LABELS[tie.decidedBy]
              : tie.status === "in_progress"
                ? "Jogo de ida concluído — decisão em aberto para a volta"
                : tie.status === "scheduled"
                  ? "Confronto definido e aguardando realização das partidas"
                  : "Aguardando definição dos clubes classificados na fase anterior"}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-5 p-5 tabular-nums">
          {/* Placar Agregado */}
          <div className="rounded-xl border border-border/80 bg-background/75 p-4">
            <p className="mb-3 text-center font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {tie.legs.length > 1 ? "Placar Agregado" : "Placar da Partida"}
            </p>

            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
              <div className="flex min-w-0 flex-col items-center text-center">
                <Avatar className="size-12 rounded-xl border border-border/80 bg-card">
                  {homeLogo && (
                    <AvatarImage
                      src={homeLogo}
                      alt={`Escudo de ${tie.homeClub?.name ?? tie.homeSeedLabel}`}
                      className="object-contain p-1"
                    />
                  )}
                  <AvatarFallback className="rounded-xl bg-card font-heading text-xs font-black text-primary">
                    {tie.homeClub?.abbreviation ?? "TBD"}
                  </AvatarFallback>
                </Avatar>
                <p className="mt-2 w-full truncate font-heading text-xs font-black uppercase text-foreground">
                  {tie.homeClub?.name ?? tie.homeSeedLabel}
                </p>
                <span className="w-full truncate font-mono text-[10px] text-muted-foreground">
                  {tie.homeSeedLabel}
                </span>
              </div>

              <div className="flex flex-col items-center">
                <div className="flex items-center gap-2 font-heading text-3xl font-black text-foreground">
                  <span
                    className={cn(
                      tie.winnerClubId && tie.winnerClubId === tie.homeClub?.id
                        ? "text-primary"
                        : "text-foreground",
                    )}
                  >
                    {tie.aggregateHome ?? "—"}
                  </span>
                  <span className="text-lg text-muted-foreground">:</span>
                  <span
                    className={cn(
                      tie.winnerClubId && tie.winnerClubId === tie.awayClub?.id
                        ? "text-primary"
                        : "text-foreground",
                    )}
                  >
                    {tie.aggregateAway ?? "—"}
                  </span>
                </div>
                {tie.penaltiesHome !== null && tie.penaltiesAway !== null && (
                  <span className="mt-1 rounded-sm border border-quaternary/45 bg-quaternary/12 px-2 py-0.5 font-mono text-[10px] font-bold text-quaternary">
                    Pênaltis: {tie.penaltiesHome}–{tie.penaltiesAway}
                  </span>
                )}
              </div>

              <div className="flex min-w-0 flex-col items-center text-center">
                <Avatar className="size-12 rounded-xl border border-border/80 bg-card">
                  {awayLogo && (
                    <AvatarImage
                      src={awayLogo}
                      alt={`Escudo de ${tie.awayClub?.name ?? tie.awaySeedLabel}`}
                      className="object-contain p-1"
                    />
                  )}
                  <AvatarFallback className="rounded-xl bg-card font-heading text-xs font-black text-primary">
                    {tie.awayClub?.abbreviation ?? "TBD"}
                  </AvatarFallback>
                </Avatar>
                <p className="mt-2 w-full truncate font-heading text-xs font-black uppercase text-foreground">
                  {tie.awayClub?.name ?? tie.awaySeedLabel}
                </p>
                <span className="w-full truncate font-mono text-[10px] text-muted-foreground">
                  {tie.awaySeedLabel}
                </span>
              </div>
            </div>

            {winnerClub && (
              <div
                className={cn(
                  "mt-4 flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs",
                  tie.roundId === "final"
                    ? "border-quaternary/50 bg-quaternary/12"
                    : "border-primary/40 bg-primary/12",
                )}
              >
                <Trophy
                  className={cn(
                    "size-3.5",
                    tie.roundId === "final" ? "text-quaternary" : "text-primary",
                  )}
                  aria-hidden="true"
                />
                <span
                  className={cn(
                    "font-heading text-[11px] font-black uppercase tracking-wider",
                    tie.roundId === "final" ? "text-quaternary" : "text-primary",
                  )}
                >
                  {tie.roundId === "final"
                    ? `Campeão: ${winnerClub.name}`
                    : `Classificado: ${winnerClub.name}`}
                </span>
              </div>
            )}
          </div>

          {/* Detalhamento das Pernas (Ida / Volta ou Jogo Único) */}
          <div className="space-y-2.5">
            <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Súmula dos Jogos do Confronto
            </h3>

            {tie.legs.map((leg) => {
              const legHomeClub =
                leg.homeClubId === tie.homeClub?.id
                  ? tie.homeClub
                  : leg.homeClubId === tie.awayClub?.id
                    ? tie.awayClub
                    : null;
              const legAwayClub =
                leg.awayClubId === tie.homeClub?.id
                  ? tie.homeClub
                  : leg.awayClubId === tie.awayClub?.id
                    ? tie.awayClub
                    : null;

              return (
                <div
                  key={`${tie.id}-leg-${leg.legNumber}`}
                  className="rounded-xl border border-border/75 bg-card/55 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border/55 pb-2">
                    <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                      {leg.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">
                      {leg.status === "finished"
                        ? "Encerrado"
                        : leg.status === "scheduled"
                          ? "A disputar"
                          : "A definir"}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate font-heading font-bold uppercase text-foreground">
                      {legHomeClub?.name ?? "Mandante"}
                    </span>
                    <span className="shrink-0 rounded-sm border border-border/80 bg-background px-2.5 py-0.5 font-heading text-sm font-black text-primary">
                      {leg.homeScore !== null && leg.awayScore !== null
                        ? `${leg.homeScore} – ${leg.awayScore}`
                        : "vs"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-right font-heading font-bold uppercase text-foreground">
                      {legAwayClub?.name ?? "Visitante"}
                    </span>
                  </div>

                  {(leg.scorersHome.length > 0 || leg.scorersAway.length > 0) && (
                    <div className="mt-2.5 grid grid-cols-2 gap-3 border-t border-border/45 pt-2 text-[11px] text-muted-foreground">
                      <ul className="space-y-0.5">
                        {leg.scorersHome.map((scorer, idx) => (
                          <li key={`sh-${idx}`} className="truncate font-sans">
                            {scorer}
                          </li>
                        ))}
                      </ul>
                      <ul className="space-y-0.5 text-right">
                        {leg.scorersAway.map((scorer, idx) => (
                          <li key={`sa-${idx}`} className="truncate font-sans">
                            {scorer}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Próximo Passo na Chave */}
          {tie.nextRoundTieLabel && (
            <div className="rounded-xl border border-border/75 bg-background/65 p-3.5 text-xs">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Caminho na Chave
              </p>
              <p className="mt-1 font-sans text-foreground">
                {tie.nextRoundTieLabel}
              </p>
            </div>
          )}

          {/* Atalhos para Rankings da Copa */}
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href={buildRankingHref("scorers")}
              onClick={onClose}
              className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-background/65 px-3 py-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground transition-colors hover:border-quaternary/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="inline-flex items-center gap-1.5">
                <Flame className="size-3.5 text-quaternary" aria-hidden="true" />
                <span>Artilharia</span>
              </span>
              <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
            </Link>

            <Link
              href={buildRankingHref("goalkeepers")}
              onClick={onClose}
              className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-background/65 px-3 py-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground transition-colors hover:border-pos-goalkeeper/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="inline-flex items-center gap-1.5">
                <Shield
                  className="size-3.5 text-pos-goalkeeper"
                  aria-hidden="true"
                />
                <span>Luva de Ouro</span>
              </span>
              <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
