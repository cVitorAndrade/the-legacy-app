"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Coins,
  Lock,
  Shield,
  Star,
  Trash2,
  UserCheck,
  Wallet,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  POSITION_CATEGORY_ORDER,
  computeClubProjectedDraftPayroll,
  formatDraftCurrency,
  formatOvrAverage,
  type ClubDraftRoomSummary,
  type DraftRoomState,
} from "@repo/draft-core";
import type { EnrichedPoolPlayer } from "./use-federation-draft-room";

interface DraftMyClubSidebarProps {
  federationId: string;
  roomState: DraftRoomState;
  userClubSummary: ClubDraftRoomSummary | null;
  isOperatingVacantClub?: boolean;
  canManageShortlist?: boolean;
  shortlistPlayers: readonly EnrichedPoolPlayer[];
  onToggleShortlist: (playerId: string) => void;
  onMoveShortlist: (playerId: string, direction: "up" | "down") => void;
}

export function DraftMyClubSidebar({
  federationId,
  roomState,
  userClubSummary,
  isOperatingVacantClub = false,
  canManageShortlist = true,
  shortlistPlayers,
  onToggleShortlist,
  onMoveShortlist,
}: DraftMyClubSidebarProps) {
  if (!userClubSummary) {
    return (
      <aside
        aria-label="Status do seu clube no draft"
        className="flex flex-col gap-4 rounded-2xl border border-secondary/45 bg-bento-card p-5"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl border border-secondary/45 bg-secondary/12 text-secondary">
            <Shield className="size-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
              Modo Espectador / Staff
            </p>
            <p className="font-sans text-[11px] text-muted-foreground">
              Nenhum clube vinculado nesta federação
            </p>
          </div>
        </div>
        <p className="font-sans text-xs leading-relaxed text-muted-foreground">
          Você pode acompanhar todas as escolhas ao vivo e auditar as regras. Se
          quiser participar dos picks como técnico, vincule um clube disponível.
        </p>
        <Button
          asChild
          size="sm"
          className="h-9 w-full gap-1.5 bg-primary font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          <Link href={`/app/federations/${federationId}/onboarding`}>
            <UserCheck className="size-3.5" aria-hidden="true" />
            <span>Ir para Vínculo de Clube</span>
          </Link>
        </Button>
      </aside>
    );
  }

  const { club } = userClubSummary;
  const isAuctionMode = roomState.config.draftMode === "opening_auction";
  const symbol = roomState.config.currencySymbol;
  const freeBalance = club.availableBalance ?? club.remainingBudget;
  const escrowReserved = club.escrowReserved ?? 0;
  const showPayroll =
    roomState.config.salariesEnabled !== false &&
    (roomState.config.ovrSalaryTiers?.length ?? 0) > 0;
  const projectedPayroll = showPayroll
    ? computeClubProjectedDraftPayroll(userClubSummary.picks, roomState.config)
    : 0;
  const salaryCapAmount =
    roomState.config.salaryCapEnabled === true &&
    typeof roomState.config.salaryCapAmount === "number" &&
    roomState.config.salaryCapAmount > 0
      ? roomState.config.salaryCapAmount
      : null;
  const isBlockingSalaryCap =
    salaryCapAmount !== null &&
    roomState.config.salaryCapExceedAction === "block_signings";
  const isPayrollOverCap =
    salaryCapAmount !== null && projectedPayroll > salaryCapAmount;

  return (
    <aside
      aria-label={`Resumo do elenco de ${club.name} no draft`}
      className="flex min-w-0 flex-col gap-4"
    >
      {/* Card 1: Cotas Posicionais & Faixas de OVR */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-4 py-3.5">
          <div className="min-w-0">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
              {isOperatingVacantClub ? "Clube Vago em Operação" : "Seu Clube"} •
              Ordem #{club.orderIndex + 1}
            </span>
            <h2 className="truncate font-heading text-sm font-black uppercase tracking-wider text-foreground">
              {club.name}
            </h2>
          </div>
          <div className="text-right tabular-nums">
            <span className="block font-heading text-lg font-black leading-none text-foreground">
              {userClubSummary.totalPlayers}/{userClubSummary.targetPlayers}
            </span>
            <span className="font-mono text-[10px] text-muted-foreground">
              OVR{" "}
              {userClubSummary.averageOvr > 0
                ? formatOvrAverage(userClubSummary.averageOvr)
                : "—"}
            </span>
          </div>
        </div>

        <div className="space-y-4 p-4">
          {isAuctionMode && (
            <div className="space-y-2.5 rounded-xl border border-primary/35 bg-primary/10 p-3 tabular-nums">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                    Saldo Livre
                  </p>
                  <p className="font-heading text-base font-black text-foreground">
                    {formatDraftCurrency(freeBalance, symbol)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="flex items-center justify-end gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Lock className="size-2.5 text-secondary" aria-hidden="true" />
                    <span>Em Escrow</span>
                  </p>
                  <p
                    className={cn(
                      "font-heading text-base font-black",
                      escrowReserved > 0
                        ? "text-secondary"
                        : "text-muted-foreground",
                    )}
                  >
                    {formatDraftCurrency(escrowReserved, symbol)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-primary/25 pt-2">
                <span className="flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Coins className="size-3 text-quaternary" aria-hidden="true" />
                  <span>Lance Máx. Seguro</span>
                </span>
                <span className="font-mono text-xs font-bold text-quaternary">
                  {formatDraftCurrency(userClubSummary.maxAllowedBid, symbol)}
                </span>
              </div>
            </div>
          )}

          {/* Regra: DRF-FIN-01 / FIN-CAP-01 (A14-02) — folha projetada por rodada e teto salarial */}
          {showPayroll && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-background/65 px-3 py-2.5 tabular-nums">
              <div>
                <p className="flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Wallet
                    className="size-3 text-secondary"
                    aria-hidden="true"
                  />
                  <span>Folha Projetada / Rodada</span>
                </p>
                <p
                  className={cn(
                    "font-heading text-sm font-black",
                    isPayrollOverCap ? "text-tertiary" : "text-foreground",
                  )}
                >
                  {formatDraftCurrency(projectedPayroll, symbol)}
                </p>
              </div>
              {salaryCapAmount !== null && (
                <div className="text-right">
                  <p className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                    Teto Salarial
                  </p>
                  <p className="font-mono text-xs font-bold text-foreground">
                    {formatDraftCurrency(salaryCapAmount, symbol)}
                  </p>
                  {isBlockingSalaryCap && (
                    <span className="mt-0.5 inline-block rounded bg-tertiary/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-tertiary">
                      Bloqueia excedente
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Cotas por Posição */}
          <div className="space-y-2">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Cotas Posicionais
            </p>
            <div className="grid grid-cols-4 gap-2 tabular-nums">
              {POSITION_CATEGORY_ORDER.map((cat) => {
                const current = userClubSummary.positionCounts[cat];
                const target = userClubSummary.positionTargets[cat];
                const isComplete = current >= target;

                return (
                  <div
                    key={cat}
                    className={cn(
                      "rounded-lg border p-2 text-center",
                      isComplete
                        ? "border-primary/45 bg-primary/12"
                        : "border-border/75 bg-background/65",
                    )}
                  >
                    <span className="block font-heading text-[10px] font-bold uppercase text-muted-foreground">
                      {cat}
                    </span>
                    <span
                      className={cn(
                        "font-heading text-sm font-black",
                        isComplete ? "text-primary" : "text-foreground",
                      )}
                    >
                      {current}/{target}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Faixas de Overall */}
          {userClubSummary.overallRuleCompliance.length > 0 && (
            <div className="space-y-2 border-t border-border/60 pt-3">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Faixas Obrigatórias de OVR
              </p>
              <ul className="space-y-1.5">
                {userClubSummary.overallRuleCompliance.map((rule) => (
                  <li
                    key={rule.ruleId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/65 bg-background/60 px-2.5 py-1.5 text-xs tabular-nums"
                  >
                    <span className="font-mono text-[11px] font-semibold text-foreground">
                      OVR {rule.min}–{rule.max}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-mono text-[11px] font-bold",
                        rule.satisfied ? "text-primary" : "text-quaternary",
                      )}
                    >
                      {rule.satisfied && (
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                      )}
                      <span>
                        {rule.actual}/{rule.required}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Card 2: Fila de Prioridades (Auto-pick — exibida apenas para o clube próprio do técnico) */}
      {roomState.status !== "completed" && canManageShortlist && (
        <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
          <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-4 py-3">
            <div className="flex items-center gap-1.5">
              <Star className="size-3.5 text-quaternary" aria-hidden="true" />
              <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Fila de Prioridades
              </h3>
            </div>
            <span className="font-mono text-[10px] font-bold text-quaternary tabular-nums">
              {shortlistPlayers.length}
            </span>
          </div>

          <ScrollArea className="w-full [&>[data-radix-scroll-area-viewport]]:max-h-64 [&>[data-radix-scroll-area-viewport]>div]:block!">
            <div className="p-3 pr-3.5">
              {shortlistPlayers.length === 0 ? (
                <p className="px-1 py-2 font-sans text-[11px] leading-relaxed text-muted-foreground">
                  Favorite atletas na pool para criar sua ordem de auto-pick
                  caso o relógio zere no seu turno.
                </p>
              ) : (
                <ol className="space-y-1.5">
                  {shortlistPlayers.map((entry, idx) => {
                    const posStyle = getPlayerPositionStyle(
                      entry.player.position,
                    );
                    return (
                      <li
                        key={entry.player.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/65 px-2.5 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="w-4 shrink-0 font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                            {idx + 1}.
                          </span>
                          <span
                            className={cn(
                              "rounded-sm border px-1 py-0.5 font-heading text-[9px] font-bold uppercase",
                              posStyle.bg,
                              posStyle.border,
                              posStyle.text,
                            )}
                          >
                            {entry.player.position}
                          </span>
                          <span className="truncate font-sans font-medium text-foreground">
                            {entry.player.name}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 font-heading text-xs font-black tabular-nums",
                              getRatingTextColor(entry.player.overall),
                            )}
                          >
                            {entry.player.overall}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Subir ${entry.player.name} na fila`}
                            onClick={() =>
                              onMoveShortlist(entry.player.id, "up")
                            }
                            className="flex size-8 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
                          >
                            <ArrowUp className="size-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === shortlistPlayers.length - 1}
                            aria-label={`Descer ${entry.player.name} na fila`}
                            onClick={() =>
                              onMoveShortlist(entry.player.id, "down")
                            }
                            className="flex size-8 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
                          >
                            <ArrowDown
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remover ${entry.player.name} da fila`}
                            onClick={() => onToggleShortlist(entry.player.id)}
                            className="flex size-8 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </ScrollArea>
        </section>
      )}

      {/* Card 3: Atletas já Draftados */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-4 py-3">
          <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
            {isOperatingVacantClub
              ? "Elenco do Clube Vago"
              : "Seu Elenco Draftado"}
          </h3>
          <span className="font-mono text-[10px] font-bold text-primary tabular-nums">
            {userClubSummary.picks.length}
          </span>
        </div>

        <ScrollArea className="w-full [&>[data-radix-scroll-area-viewport]]:max-h-72 [&>[data-radix-scroll-area-viewport]>div]:block!">
          <div className="p-3 pr-3.5">
            {userClubSummary.picks.length === 0 ? (
              <p className="px-1 py-2 font-sans text-[11px] text-muted-foreground">
                Nenhum atleta selecionado ainda. Suas escolhas confirmadas
                aparecerão aqui.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {userClubSummary.picks.map((pick) => {
                  const posStyle = getPlayerPositionStyle(pick.playerPosition);
                  return (
                    <li
                      key={pick.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/65 bg-background/60 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono text-[9px] text-muted-foreground tabular-nums">
                          {pick.roundNumber === 0
                            ? "BASE"
                            : `R${pick.roundNumber}`}
                        </span>
                        <span
                          className={cn(
                            "rounded-sm border px-1 py-0.5 font-heading text-[9px] font-bold uppercase",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {pick.playerPosition}
                        </span>
                        <span className="truncate font-sans font-medium text-foreground">
                          {pick.playerName}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 tabular-nums">
                        {pick.pricePaid !== null && (
                          <span className="font-mono text-[10px] text-quaternary">
                            {formatDraftCurrency(
                              pick.pricePaid,
                              roomState.config.currencySymbol,
                            )}
                          </span>
                        )}
                        <span
                          className={cn(
                            "font-heading text-xs font-black",
                            getRatingTextColor(pick.overall),
                          )}
                        >
                          {pick.overall}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </ScrollArea>
      </section>
    </aside>
  );
}
