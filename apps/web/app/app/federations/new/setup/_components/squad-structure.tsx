"use client";

import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { Info, Minus, Plus } from "lucide-react";
import {
  MAX_PLAYERS_PER_CLUB,
  MIN_PLAYERS_PER_CLUB,
  SQUAD_PRESETS,
  type PositionCounts,
} from "./draft-setup-types";

export type { PositionCounts };

interface SquadStructureProps {
  positionCounts: PositionCounts;
  clubsCount: number;
  onIncrement: (position: keyof PositionCounts) => void;
  onDecrement: (position: keyof PositionCounts) => void;
  onApplyPreset: (counts: PositionCounts) => void;
}

const POSITION_CARDS: ReadonlyArray<{
  key: keyof PositionCounts;
  badge: string;
  title: string;
  subtitle: string;
  borderClass: string;
  badgeBorderClass: string;
  textClass: string;
  buttonClass: string;
  glowClass: string;
}> = [
  {
    key: "goalkeepers",
    badge: "GK",
    title: "Goleiros",
    subtitle: "Mín. 2 recomendado",
    borderClass: "border-pos-goalkeeper/40",
    badgeBorderClass: "border-pos-goalkeeper/25",
    textClass: "text-pos-goalkeeper",
    buttonClass:
      "bg-pos-goalkeeper/20 border-pos-goalkeeper text-pos-goalkeeper hover:bg-pos-goalkeeper/40",
    glowClass:
      "drop-shadow-[0_0_8px_color-mix(in_srgb,var(--pos-goalkeeper)_55%,transparent)]",
  },
  {
    key: "defenders",
    badge: "DEF",
    title: "Defensores",
    subtitle: "SW, CB, SB, WB, LB, RB",
    borderClass: "border-pos-defender/40",
    badgeBorderClass: "border-pos-defender/25",
    textClass: "text-pos-defender",
    buttonClass:
      "bg-pos-defender/20 border-pos-defender text-pos-defender hover:bg-pos-defender/40",
    glowClass:
      "drop-shadow-[0_0_8px_color-mix(in_srgb,var(--pos-defender)_55%,transparent)]",
  },
  {
    key: "midfielders",
    badge: "MID",
    title: "Meio-campistas",
    subtitle: "DM, CM, SM, AM, DMF, CMF, AMF",
    borderClass: "border-pos-midfielder/40",
    badgeBorderClass: "border-pos-midfielder/25",
    textClass: "text-pos-midfielder",
    buttonClass:
      "bg-pos-midfielder/20 border-pos-midfielder text-pos-midfielder hover:bg-pos-midfielder/40",
    glowClass:
      "drop-shadow-[0_0_8px_color-mix(in_srgb,var(--pos-midfielder)_55%,transparent)]",
  },
  {
    key: "forwards",
    badge: "FWD",
    title: "Atacantes",
    subtitle: "WF, LWF, RWF, SS, CF",
    borderClass: "border-pos-forward/40",
    badgeBorderClass: "border-pos-forward/25",
    textClass: "text-pos-forward",
    buttonClass:
      "bg-pos-forward/20 border-pos-forward text-pos-forward hover:bg-pos-forward/40",
    glowClass:
      "drop-shadow-[0_0_8px_color-mix(in_srgb,var(--pos-forward)_55%,transparent)]",
  },
];

export function SquadStructure({
  positionCounts,
  clubsCount,
  onIncrement,
  onDecrement,
  onApplyPreset,
}: SquadStructureProps) {
  const totalPlayersPerClub =
    positionCounts.goalkeepers +
    positionCounts.defenders +
    positionCounts.midfielders +
    positionCounts.forwards;

  const totalRequiredPlayers = totalPlayersPerClub * clubsCount;
  const hasReachedMinCapacity = totalPlayersPerClub <= MIN_PLAYERS_PER_CLUB;
  const isAtMaxCapacity = totalPlayersPerClub >= MAX_PLAYERS_PER_CLUB;

  return (
    <Card>
      <CardHeader className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
            <h2>Estrutura do Plantel</h2>
          </CardTitle>
          <CardDescription className="font-medium">
            Defina a composição exata de jogadores por equipe no sorteio.
          </CardDescription>
        </div>

        <div className="bg-card w-fit px-5 py-2.5 border-l-2 border-primary shrink-0 tabular-nums">
          <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground">
            Elenco por Clube
          </div>
          <div className="text-xl font-heading font-bold text-primary flex items-baseline gap-1.5">
            {totalPlayersPerClub}
            <span className="text-xs font-medium text-muted-foreground">
              / {MAX_PLAYERS_PER_CLUB} máx. ({totalRequiredPlayers} total)
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-4 pb-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground mr-1">
            Presets rápidos:
          </span>
          {SQUAD_PRESETS.map((preset) => {
            const isSelected =
              preset.counts.goalkeepers === positionCounts.goalkeepers &&
              preset.counts.defenders === positionCounts.defenders &&
              preset.counts.midfielders === positionCounts.midfielders &&
              preset.counts.forwards === positionCounts.forwards;

            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onApplyPreset(preset.counts)}
                title={preset.description}
                className={cn(
                  "px-2.5 py-1 rounded border text-[11px] font-heading font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "bg-primary/15 border-primary/50 text-primary"
                    : "bg-muted/20 border-border text-muted-foreground hover:text-foreground hover:border-border/80",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {POSITION_CARDS.map((card) => {
            const value = positionCounts[card.key];
            const totalForPosition = value * clubsCount;
            const canDecrement = !hasReachedMinCapacity && value > 1;

            return (
              <div
                key={card.key}
                className={cn(
                  "flex items-center justify-between gap-3 bg-bento-card p-4 rounded border",
                  card.borderClass,
                )}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={cn(
                      "w-12 h-12 bg-background/80 flex items-center justify-center rounded border shrink-0",
                      card.badgeBorderClass,
                    )}
                  >
                    <span
                      className={cn("font-heading font-bold", card.textClass)}
                    >
                      {card.badge}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-heading font-semibold text-foreground truncate">
                      {card.title}
                    </p>
                    <p className="font-sans text-xs text-muted-foreground font-medium truncate">
                      {card.subtitle}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground tabular-nums mt-0.5">
                      Exige {totalForPosition} na pool ({clubsCount} clubes)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Button
                    type="button"
                    aria-label={`Diminuir ${card.title.toLowerCase()}`}
                    className={cn(
                      "border size-7 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
                      card.buttonClass,
                    )}
                    size="icon"
                    disabled={!canDecrement}
                    onClick={() => onDecrement(card.key)}
                  >
                    <Minus className="size-3.5" aria-hidden="true" />
                  </Button>

                  <span
                    className={cn(
                      "text-2xl font-heading font-black tabular-nums w-7 text-center",
                      card.textClass,
                      card.glowClass,
                    )}
                  >
                    {value}
                  </span>

                  <Button
                    type="button"
                    aria-label={`Aumentar ${card.title.toLowerCase()}`}
                    className={cn(
                      "border size-7 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
                      card.buttonClass,
                    )}
                    size="icon"
                    disabled={isAtMaxCapacity}
                    onClick={() => onIncrement(card.key)}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>

      <CardFooter className="p-4 pt-0">
        <div className="relative overflow-hidden bg-card/40 border border-border py-2.5 px-4 flex gap-3 items-start w-full">
          <div
            aria-hidden="true"
            className="absolute top-0 left-0 w-1 h-full bg-secondary shadow-[0_0_12px_var(--secondary)]"
          />

          <div className="bg-secondary/10 p-2 rounded-lg border border-secondary/20 shrink-0">
            <Info className="w-4 h-4 text-secondary" aria-hidden="true" />
          </div>

          <div className="flex-1">
            <h3 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1 text-secondary leading-tight">
              Tamanho do elenco
            </h3>
            <p className="text-xs font-medium text-muted-foreground leading-relaxed">
              Para que o elenco seja validado, o total por clube deve ficar
              entre o mínimo de{" "}
              <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                {MIN_PLAYERS_PER_CLUB} jogadores
              </strong>{" "}
              e o máximo de{" "}
              <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                {MAX_PLAYERS_PER_CLUB} jogadores
              </strong>
              , com ao menos 1 atleta em cada setor tático.
            </p>
          </div>
        </div>
      </CardFooter>
    </Card>
  );
}
