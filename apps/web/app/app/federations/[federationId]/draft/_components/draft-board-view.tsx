"use client";

import { useMemo } from "react";
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  SkipForward,
  Users,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { ScrollArea, ScrollBar } from "@repo/ui/components/ui/scroll-area";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  POSITION_CATEGORY_LABELS,
  formatDraftCurrency,
  type DraftPickRecord,
  type DraftRoomState,
  type DraftTurnSlot,
} from "./draft-room-engine";

interface DraftBoardViewProps {
  roomState: DraftRoomState;
  onGoToRosters?: () => void;
}

export function DraftBoardView({
  roomState,
  onGoToRosters,
}: DraftBoardViewProps) {
  const { rounds, pickById } = useMemo(() => {
    const pMap = new Map<string, DraftPickRecord>(
      roomState.picks.map((pick) => [pick.id, pick]),
    );
    const byRound = new Map<number, DraftTurnSlot[]>();
    for (const slot of roomState.schedule) {
      const existing = byRound.get(slot.roundNumber) ?? [];
      existing.push(slot);
      byRound.set(slot.roundNumber, existing);
    }

    const sortedRounds = Array.from(byRound.entries())
      .sort(([a], [b]) => a - b)
      .map(([roundNumber, slots]) => ({
        roundNumber,
        requiredCategory: slots[0]?.requiredCategory ?? null,
        isReversed:
          roomState.config.draftMode !== "opening_auction" &&
          roundNumber % 2 === 0,
        slotsByClubId: new Map(slots.map((slot) => [slot.clubId, slot])),
      }));

    return { rounds: sortedRounds, pickById: pMap };
  }, [roomState.config.draftMode, roomState.picks, roomState.schedule]);

  const clubById = useMemo(
    () => new Map(roomState.clubs.map((club) => [club.id, club])),
    [roomState.clubs],
  );

  const preAllocByClubId = useMemo(() => {
    const map = new Map<string, DraftPickRecord[]>();
    for (const pick of roomState.picks) {
      if (pick.source !== "pre_allocated") continue;
      const list = map.get(pick.clubId) ?? [];
      list.push(pick);
      map.set(pick.clubId, list);
    }
    return map;
  }, [roomState.picks]);

  return (
    <section
      aria-label="Quadro completo de picks por rodada e clube"
      className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
        <div>
          <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
            Quadro de Picks (Rodada × Clube)
          </h2>
          <p className="font-sans text-[11px] text-muted-foreground">
            Ordem oficial de draft definida por{" "}
            <strong className="text-foreground">{roomState.config.seed}</strong>
            . Rodadas pares invertem automaticamente nos modos Snake.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded border border-primary/45 bg-primary/12 px-2 py-0.5 text-primary">
            <Clock className="size-3" aria-hidden="true" />
            <span>Na Vez</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-border/80 bg-background/70 px-2 py-0.5 text-foreground">
            <CheckCircle2 className="size-3 text-secondary" aria-hidden="true" />
            <span>Confirmado</span>
          </span>
        </div>
      </div>

      {rounds.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <Users
            className="mb-3 size-9 text-primary/70"
            aria-hidden="true"
          />
          <h3 className="font-heading text-base font-black uppercase tracking-wider text-foreground">
            Sem Grade de Turnos por Rodada
          </h3>
          <p className="mt-1.5 max-w-md font-sans text-xs leading-relaxed text-muted-foreground">
            Os elencos desta temporada foram distribuídos via Sorteio Balanceado
            determinístico ({roomState.picks.length} atletas alocados), sem
            fila de rodadas turno a turno.
          </p>
          {onGoToRosters && (
            <Button
              type="button"
              size="sm"
              onClick={onGoToRosters}
              className="mt-4 h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Users className="size-3.5" aria-hidden="true" />
              <span>Ver Elencos &amp; Regras</span>
            </Button>
          )}
        </div>
      ) : (
        <ScrollArea className="w-full">
          <div
            role="region"
            tabIndex={0}
            aria-label="Tabela rolável de picks por rodada e clube"
            className="pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
          <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border/70 bg-background/75">
              <th
                scope="col"
                className="sticky left-0 z-10 w-28 border-r border-border/70 bg-background px-3 py-3 font-heading text-[10px] font-black uppercase tracking-widest text-muted-foreground"
              >
                Rodada
              </th>
              {roomState.clubs.map((club) => (
                <th
                  key={club.id}
                  scope="col"
                  className={cn(
                    "min-w-36 border-r border-border/50 px-3 py-3 last:border-r-0",
                    club.isUserClub && "bg-primary/10",
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-heading text-xs font-black uppercase tracking-wider text-foreground">
                      {club.abbreviation}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                      #{club.orderIndex + 1}
                    </span>
                  </div>
                  <p className="truncate font-sans text-[10px] font-normal text-muted-foreground">
                    {club.name}
                  </p>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-border/55">
            {/* Linha opcional de Base Pré-Alocada */}
            {preAllocByClubId.size > 0 && (
              <tr className="bg-quaternary/5">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-r border-border/70 bg-background/95 px-3 py-2.5 text-left font-heading text-[10px] font-black uppercase tracking-widest text-quaternary"
                >
                  Base Fixa
                </th>
                {roomState.clubs.map((club) => {
                  const list = preAllocByClubId.get(club.id) ?? [];
                  return (
                    <td
                      key={club.id}
                      className="border-r border-border/40 px-2.5 py-2 align-top last:border-r-0"
                    >
                      {list.length === 0 ? (
                        <span className="font-mono text-[10px] text-muted-foreground/60">
                          —
                        </span>
                      ) : (
                        <div className="space-y-1">
                          {list.map((pick) => (
                            <div
                              key={pick.id}
                              className="flex items-center justify-between gap-1 rounded border border-quaternary/35 bg-quaternary/10 px-2 py-1 text-[11px]"
                            >
                              <span className="truncate font-medium text-foreground">
                                {pick.playerName}
                              </span>
                              <span className="font-heading font-black text-quaternary tabular-nums">
                                {pick.overall}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            )}

            {rounds.map((round) => (
              <tr
                key={round.roundNumber}
                className="transition-colors hover:bg-card/35"
              >
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-r border-border/70 bg-background/95 px-3 py-2.5 text-left align-middle font-normal"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-heading text-xs font-black uppercase text-foreground tabular-nums">
                      R{String(round.roundNumber).padStart(2, "0")}
                    </span>
                    <ArrowLeftRight
                      className={cn(
                        "size-3",
                        round.isReversed
                          ? "text-secondary"
                          : "text-muted-foreground/70",
                      )}
                      aria-hidden="true"
                    />
                  </div>
                  {round.requiredCategory && (
                    <span className="mt-0.5 block font-mono text-[9px] font-bold uppercase text-quaternary">
                      {POSITION_CATEGORY_LABELS[round.requiredCategory]}
                    </span>
                  )}
                </th>

                {roomState.clubs.map((club) => {
                  const slot = round.slotsByClubId.get(club.id);
                  if (!slot) {
                    return (
                      <td
                        key={club.id}
                        className="border-r border-border/40 px-2.5 py-2 text-center font-mono text-[10px] text-muted-foreground last:border-r-0"
                      >
                        Base
                      </td>
                    );
                  }

                  const pick = slot.pickId
                    ? (pickById.get(slot.pickId) ?? null)
                    : null;
                  const isActive = slot.status === "active";
                  const isSkipped = slot.status === "skipped";

                  if (pick) {
                    const posStyle = getPlayerPositionStyle(pick.playerPosition);
                    const winnerClub =
                      pick.clubId !== slot.clubId
                        ? (clubById.get(pick.clubId) ?? null)
                        : null;
                    return (
                      <td
                        key={club.id}
                        className={cn(
                          "border-r border-border/40 px-2 py-2 align-middle last:border-r-0",
                          club.isUserClub && "bg-primary/6",
                        )}
                      >
                        <div className="rounded-lg border border-border/75 bg-card/85 p-2">
                          <div className="flex items-center justify-between gap-1">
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
                            <span
                              className={cn(
                                "font-heading text-xs font-black tabular-nums",
                                getRatingTextColor(pick.overall),
                              )}
                            >
                              {pick.overall}
                            </span>
                          </div>
                          <p className="mt-1 truncate font-sans text-xs font-semibold text-foreground">
                            {pick.playerName}
                          </p>
                          {/* Regra: A14-15 — identifica explicitamente o clube arrematante quando difere do nomeador */}
                          {winnerClub && (
                            <p
                              title={`Arrematado por ${winnerClub.name}`}
                              className="mt-1 truncate rounded-sm border border-secondary/45 bg-secondary/12 px-1.5 py-0.5 font-heading text-[9px] font-black uppercase tracking-wider text-secondary"
                            >
                              Arrematado por {winnerClub.abbreviation}
                            </p>
                          )}
                          <div className="mt-0.5 flex items-center justify-between font-mono text-[9px] text-muted-foreground tabular-nums">
                            <span>#{slot.overallPickNumber}</span>
                            {pick.pricePaid !== null && (
                              <span className="text-quaternary">
                                {formatDraftCurrency(
                                  pick.pricePaid,
                                  roomState.config.currencySymbol,
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    );
                  }

                  return (
                    <td
                      key={club.id}
                      className={cn(
                        "border-r border-border/40 px-2 py-2 align-middle last:border-r-0",
                        club.isUserClub && "bg-primary/6",
                      )}
                    >
                      <div
                        className={cn(
                          "flex min-h-14 flex-col items-center justify-center rounded-lg border border-dashed px-2 py-1.5 text-center",
                          isActive
                            ? "border-primary/70 bg-primary/14 text-primary"
                            : isSkipped
                              ? "border-tertiary/40 bg-tertiary/10 text-tertiary"
                              : "border-border/60 bg-background/40 text-muted-foreground/75",
                        )}
                      >
                        {isActive ? (
                          <>
                            <span className="font-heading text-[10px] font-black uppercase tracking-widest">
                              Na Vez
                            </span>
                            <span className="font-mono text-[9px] tabular-nums">
                              Pick #{slot.overallPickNumber}
                            </span>
                          </>
                        ) : isSkipped ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                            <SkipForward className="size-3" aria-hidden="true" />
                            <span>Pulado</span>
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] tabular-nums">
                            #{slot.overallPickNumber}
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          </table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}
    </section>
  );
}
