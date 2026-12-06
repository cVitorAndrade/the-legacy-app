"use client";

import { useState } from "react";
import { ChevronRight, Crown, Swords, Trophy } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  KNOCKOUT_LEGS_LABELS,
  type CupKnockoutRound,
  type CupKnockoutTie,
} from "./cup-engine";
import type { OnboardingClub } from "../../../_shared/club-assignment";

interface CupKnockoutBracketProps {
  cupName: string;
  rounds: readonly CupKnockoutRound[];
  championClub: OnboardingClub | null;
  userClubId: string | null;
  selectedTieId: string | null;
  onSelectTie: (tie: CupKnockoutTie) => void;
}

const TIE_STATUS_META: Record<
  CupKnockoutTie["status"],
  { label: string; badgeClass: string }
> = {
  finished: {
    label: "Encerrado",
    badgeClass: "border-primary/40 bg-primary/12 text-primary",
  },
  in_progress: {
    label: "Em Aberto (Volta)",
    badgeClass: "border-secondary/45 bg-secondary/15 text-secondary",
  },
  scheduled: {
    label: "Agendado",
    badgeClass: "border-quaternary/45 bg-quaternary/12 text-quaternary",
  },
  tbd: {
    label: "A Definir",
    badgeClass: "border-border/80 bg-background/70 text-muted-foreground",
  },
};

function getTeamSideBarClass(params: {
  tie: CupKnockoutTie;
  clubId: string | null;
  isFinal: boolean;
}): string {
  const { tie, clubId, isFinal } = params;
  if (!clubId) return "bg-border/40";
  if (tie.winnerClubId === clubId) {
    return isFinal ? "bg-quaternary" : "bg-primary";
  }
  if (tie.loserClubId === clubId) {
    return "bg-tertiary/75";
  }
  if (tie.status === "in_progress") {
    return "bg-secondary";
  }
  if (tie.status === "scheduled") {
    return "bg-quaternary/75";
  }
  return "bg-border/40";
}

function CupBracketTieCard({
  tie,
  isFinal,
  userClubId,
  isSelected,
  onSelectTie,
}: {
  tie: CupKnockoutTie;
  isFinal: boolean;
  userClubId: string | null;
  isSelected: boolean;
  onSelectTie: (tie: CupKnockoutTie) => void;
}) {
  const statusMeta = TIE_STATUS_META[tie.status];
  const involvesUserClub =
    userClubId !== null &&
    (tie.homeClub?.id === userClubId || tie.awayClub?.id === userClubId);

  const leg1 = tie.legs[0] ?? null;
  const leg2 = tie.legs[1] ?? null;

  const teams: ReadonlyArray<{
    side: "home" | "away";
    club: OnboardingClub | null;
    seedLabel: string;
    aggregate: number | null;
    penalties: number | null;
  }> = [
    {
      side: "home",
      club: tie.homeClub,
      seedLabel: tie.homeSeedLabel,
      aggregate: tie.aggregateHome,
      penalties: tie.penaltiesHome,
    },
    {
      side: "away",
      club: tie.awayClub,
      seedLabel: tie.awaySeedLabel,
      aggregate: tie.aggregateAway,
      penalties: tie.penaltiesAway,
    },
  ];

  const ariaLabel = `${tie.roundName} ${tie.tieCode}: ${tie.homeClub?.name ?? tie.homeSeedLabel} contra ${tie.awayClub?.name ?? tie.awaySeedLabel} — ${statusMeta.label}. Abrir detalhes do confronto.`;

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      aria-expanded={isSelected}
      onClick={() => onSelectTie(tie)}
      className={cn(
        "group/tie relative flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border bg-background/80 text-left transition-all hover:bg-card/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isFinal
          ? "border-quaternary/50 shadow-[0_0_24px_color-mix(in_srgb,var(--quaternary)_14%,transparent)]"
          : involvesUserClub
            ? "border-primary/55 bg-primary/[0.06]"
            : "border-border/80 hover:border-border",
        isSelected && "border-primary bg-primary/12",
      )}
    >
      {/* Topo do card de confronto */}
      <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-card/60 px-3 py-1.5">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {tie.tieCode}
        </span>

        <div className="flex items-center gap-1.5">
          {tie.decidedBy === "penalties" && (
            <span className="rounded-xs border border-quaternary/45 bg-quaternary/12 px-1.5 py-0.25 font-heading text-[8px] font-black uppercase tracking-widest text-quaternary">
              Pênaltis
            </span>
          )}
          {tie.decidedBy === "extra_time" && (
            <span className="rounded-xs border border-secondary/45 bg-secondary/12 px-1.5 py-0.25 font-heading text-[8px] font-black uppercase tracking-widest text-secondary">
              Prorr.
            </span>
          )}
          <span
            className={cn(
              "rounded-xs border px-1.5 py-0.25 font-heading text-[8px] font-black uppercase tracking-widest",
              statusMeta.badgeClass,
            )}
          >
            {statusMeta.label}
          </span>
        </div>
      </div>

      {/* Linhas dos dois clubes com faixas laterais coloridas nas duas bordas */}
      <div className="divide-y divide-border/50 tabular-nums">
        {teams.map((slot) => {
          const club = slot.club;
          const isWinner = club !== null && tie.winnerClubId === club.id;
          const isLoser = club !== null && tie.loserClubId === club.id;
          const isUser = club !== null && userClubId === club.id;
          const safeLogo = club ? getSafeImageUrl(club.logoUrl) : null;
          const barClass = getTeamSideBarClass({
            tie,
            clubId: club?.id ?? null,
            isFinal,
          });

          return (
            <div
              key={`${tie.id}-${slot.side}`}
              className={cn(
                "relative flex items-center justify-between gap-2 px-3.5 py-2.5",
                isWinner && (isFinal ? "bg-quaternary/[0.08]" : "bg-primary/[0.06]"),
              )}
            >
              <span
                aria-hidden="true"
                className={cn("absolute inset-y-0.5 left-0 w-1 rounded-r-xs", barClass)}
              />

              <div className="flex min-w-0 items-center gap-2">
                {club ? (
                  <Avatar className="size-6 shrink-0 rounded-md border border-border/80 bg-card">
                    {safeLogo && (
                      <AvatarImage
                        src={safeLogo}
                        alt={`Escudo de ${club.name}`}
                        className="object-contain p-0.5"
                      />
                    )}
                    <AvatarFallback className="rounded-md bg-card font-heading text-[8px] font-black text-primary">
                      {club.abbreviation}
                    </AvatarFallback>
                  </Avatar>
                ) : (
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-dashed border-border/80 bg-card/50 font-mono text-[9px] text-muted-foreground">
                    ?
                  </span>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span
                      className={cn(
                        "truncate font-heading text-xs font-bold uppercase",
                        !club || isLoser
                          ? "text-muted-foreground"
                          : "text-foreground",
                      )}
                    >
                      {club ? club.name : slot.seedLabel}
                    </span>
                    {isUser && (
                      <span className="shrink-0 rounded-xs border border-primary/45 bg-primary/15 px-1 font-heading text-[8px] font-bold uppercase tracking-widest text-primary">
                        Você
                      </span>
                    )}
                  </div>
                  {club && (
                    <span className="block truncate font-mono text-[9px] uppercase text-muted-foreground">
                      {slot.seedLabel}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {slot.penalties !== null && (
                  <span className="font-mono text-[10px] font-bold text-quaternary">
                    ({slot.penalties})
                  </span>
                )}
                <span
                  className={cn(
                    "inline-flex min-w-6 items-center justify-center rounded-sm px-1.5 py-0.5 font-heading text-sm font-black",
                    isWinner
                      ? isFinal
                        ? "bg-quaternary/20 text-quaternary"
                        : "bg-primary/18 text-primary"
                      : isLoser
                        ? "bg-card text-muted-foreground"
                        : slot.aggregate !== null
                          ? "bg-card text-foreground"
                          : "text-muted-foreground",
                  )}
                >
                  {slot.aggregate !== null ? slot.aggregate : "—"}
                </span>
              </div>

              <span
                aria-hidden="true"
                className={cn("absolute inset-y-0.5 right-0 w-1 rounded-l-xs", barClass)}
              />
            </div>
          );
        })}
      </div>

      {/* Rodapé com parciais de Ida/Volta (com sigla do mandante de cada perna) + indicador de clique */}
      <div className="flex items-center justify-between gap-2 border-t border-border/55 bg-card/35 px-3 py-1.5 text-[10px] text-muted-foreground tabular-nums">
        <span className="truncate font-mono">
          {leg1 && leg2
            ? `Ida ${tie.homeClub?.abbreviation ?? ""} ${leg1.homeScore !== null ? `${leg1.homeScore}–${leg1.awayScore}` : "—"} • Volta ${tie.awayClub?.abbreviation ?? ""} ${leg2.homeScore !== null ? `${leg2.homeScore}–${leg2.awayScore}` : "pendente"}`
            : leg1?.homeScore !== null && leg1
              ? `Jogo único: ${leg1.homeScore}–${leg1.awayScore}`
              : "Aguardando partida"}
        </span>
        <ChevronRight
          className="size-3 shrink-0 text-muted-foreground transition-transform group-hover/tie:translate-x-0.5 group-hover/tie:text-primary motion-reduce:transition-none motion-reduce:group-hover/tie:translate-x-0"
          aria-hidden="true"
        />
      </div>
    </button>
  );
}

export function CupKnockoutBracket({
  cupName,
  rounds,
  championClub,
  userClubId,
  selectedTieId,
  onSelectTie,
}: CupKnockoutBracketProps) {
  const [focusedRoundId, setFocusedRoundId] = useState<string>("all");

  const effectiveFocusedRoundId =
    focusedRoundId === "all" || rounds.some((r) => r.id === focusedRoundId)
      ? focusedRoundId
      : "all";

  const visibleRounds =
    effectiveFocusedRoundId === "all"
      ? rounds
      : rounds.filter((r) => r.id === effectiveFocusedRoundId);

  return (
    <section
      aria-label={`Chaveamento eliminatório de ${cupName}`}
      className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl"
    >
      {/* Cabeçalho do Chaveamento + Filtro por Fase */}
      <div className="flex flex-col gap-3 border-b border-border/75 bg-card/55 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Swords className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Chaveamento — {cupName}
            </h2>
          </div>
          <p className="mt-0.5 font-sans text-xs text-muted-foreground">
            Clique em qualquer confronto para ver placares de ida/volta,
            artilheiros do duelo e caminho até a final
          </p>
        </div>

        <div
          role="group"
          aria-label="Filtrar fase do chaveamento"
          className="inline-flex flex-wrap items-center rounded-lg border border-border/80 bg-background/75 p-0.5"
        >
          <button
            type="button"
            aria-pressed={effectiveFocusedRoundId === "all"}
            onClick={() => setFocusedRoundId("all")}
            className={cn(
              "cursor-pointer rounded-md px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              effectiveFocusedRoundId === "all"
                ? "bg-secondary/20 text-secondary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Chave Completa
          </button>

          {rounds.map((round) => {
            const isSelected = effectiveFocusedRoundId === round.id;
            return (
              <button
                key={round.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setFocusedRoundId(round.id)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "bg-secondary/20 text-secondary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {round.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Área do Bracket Horizontal (ou Grid Focado) */}
      <div
        role="region"
        tabIndex={0}
        aria-label={`Árvore de confrontos de ${cupName}`}
        className="overflow-x-auto p-5 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {effectiveFocusedRoundId === "all" ? (
          <div className="flex min-w-max items-stretch gap-5">
            {visibleRounds.map((round) => {
              const isFinal = round.id === "final";
              return (
                <div
                  key={round.id}
                  className="flex w-72 shrink-0 flex-col gap-3"
                >
                  <div className="flex items-center justify-between rounded-lg border border-border/75 bg-card/60 px-3 py-2">
                    <h3
                      className={cn(
                        "font-heading text-xs font-black uppercase tracking-widest",
                        isFinal ? "text-quaternary" : "text-foreground",
                      )}
                    >
                      {round.name}
                    </h3>
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">
                      {KNOCKOUT_LEGS_LABELS[round.legsFormat]}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-around gap-3.5">
                    {round.ties.map((tie) => (
                      <CupBracketTieCard
                        key={tie.id}
                        tie={tie}
                        isFinal={isFinal}
                        userClubId={userClubId}
                        isSelected={selectedTieId === tie.id}
                        onSelectTie={onSelectTie}
                      />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Card final de Troféu / Campeão */}
            <div className="flex w-56 shrink-0 flex-col gap-3">
              <div className="flex items-center justify-between rounded-lg border border-quaternary/45 bg-quaternary/10 px-3 py-2">
                <h3 className="font-heading text-xs font-black uppercase tracking-widest text-quaternary">
                  Título
                </h3>
                <Crown className="size-3.5 text-quaternary" aria-hidden="true" />
              </div>

              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-quaternary/45 bg-background/65 p-5 text-center">
                <div className="mb-3 flex size-14 items-center justify-center rounded-2xl border border-quaternary/45 bg-quaternary/12 text-quaternary shadow-lg">
                  <Trophy className="size-7" aria-hidden="true" />
                </div>
                {championClub ? (
                  <>
                    <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                      Campeão Oficial
                    </span>
                    <p className="mt-1 font-heading text-lg font-black uppercase text-foreground">
                      {championClub.name}
                    </p>
                  </>
                ) : (
                  <>
                    <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                      Troféu em Disputa
                    </span>
                    <p className="mt-1 font-heading text-sm font-black uppercase text-foreground">
                      {cupName}
                    </p>
                    <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                      Aguardando definição da Grande Final
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleRounds.map((round) => {
              const isFinal = round.id === "final";
              return (
                <div key={round.id} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                      {round.name} • {KNOCKOUT_LEGS_LABELS[round.legsFormat]}
                    </h3>
                    <span className="font-mono text-[10px] uppercase text-muted-foreground tabular-nums">
                      {round.ties.length} confronto
                      {round.ties.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
                    {round.ties.map((tie) => (
                      <CupBracketTieCard
                        key={tie.id}
                        tie={tie}
                        isFinal={isFinal}
                        userClubId={userClubId}
                        isSelected={selectedTieId === tie.id}
                        onSelectTie={onSelectTie}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Legenda compacta das faixas laterais do chaveamento */}
      <div className="flex flex-wrap items-center gap-4 border-t border-border/75 bg-card/40 px-5 py-3 text-[11px] text-muted-foreground">
        <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Cores do Chaveamento:
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-1.5 rounded-xs bg-primary" />
          <span>Classificado</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-1.5 rounded-xs bg-secondary" />
          <span>Em andamento</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-1.5 rounded-xs bg-quaternary" />
          <span>Agendado / Título</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-1.5 rounded-xs bg-tertiary" />
          <span>Eliminado</span>
        </span>
      </div>
    </section>
  );
}
