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
import { Info, Minus, Plus } from "lucide-react";
import React from "react";

export type PositionCounts = {
  goalkeepers: number;
  defenders: number;
  midfielders: number;
  forwards: number;
};

const MAX_PLAYERS_PER_CLUBE = 32;
const MIN_PLAYERS_PER_CLUBE = 11;

export function SquadStructure() {
  const [positionCounts, setPositionsCount] = React.useState<PositionCounts>({
    goalkeepers: 2,
    defenders: 6,
    midfielders: 8,
    forwards: 4,
  });

  const totalPlayersPerClub =
    positionCounts.goalkeepers +
    positionCounts.defenders +
    positionCounts.midfielders +
    positionCounts.forwards;

  const hasReachedMinCapacity = totalPlayersPerClub <= MIN_PLAYERS_PER_CLUBE;
  const isAtMaxCapacity = totalPlayersPerClub >= MAX_PLAYERS_PER_CLUBE;


  const incrementPosition = (position: keyof PositionCounts) => {
    setPositionsCount((prev) => {
      const currentTotal =
        prev.goalkeepers + prev.defenders + prev.midfielders + prev.forwards;
      if (currentTotal >= MAX_PLAYERS_PER_CLUBE) return prev;

      return {
        ...prev,
        [position]: prev[position] + 1,
      };
    });
  };

  const decrementPosition = (position: keyof PositionCounts) => {
    setPositionsCount((prev) => {
      const currentTotal =
        prev.goalkeepers + prev.defenders + prev.midfielders + prev.forwards;
      if (currentTotal <= MIN_PLAYERS_PER_CLUBE) return prev;

      return {
        ...prev,
        [position]: Math.max(1, prev[position] - 1),
      };
    });
  };

  return (
    <Card>
      <CardHeader className="p-4">
        <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
          Estrutura do Plantel
        </CardTitle>
        <CardDescription className="font-medium">
          Defina a composição exata de jogadores por equipe.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid grid-cols-2 gap-4 p-4">
        <div className="flex items-center border border-pos-goalkeeper/40 justify-between bg-[#212228] p-4 rounded">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#181a1b] flex items-center justify-center rounded border border-pos-goalkeeper/20">
              <span className="font-heading font-bold text-pos-goalkeeper">
                GK
              </span>
            </div>
            <div>
              <p className="font-heading font-semibold text-foreground">
                Goleiros
              </p>
              <p className="font-body text-xs text-muted-foreground font-semibold">
                Mín. 2 recomendado
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              className="bg-pos-goalkeeper/20 border-pos-goalkeeper border text-pos-goalkeeper size-6 hover:bg-pos-goalkeeper/40 cursor-pointer transition-colors"
              size={"icon"}
              disabled={hasReachedMinCapacity}
              onClick={() => decrementPosition("goalkeepers")}
            >
              <Minus />
            </Button>
            <span className="text-2xl font-heading font-black text-pos-goalkeeper tabular-nums drop-shadow-[0_0_8px_rgba(255,227,115,0.6)]">
              {positionCounts.goalkeepers}
            </span>
            <Button
              className="bg-pos-goalkeeper/20 border-pos-goalkeeper border text-pos-goalkeeper size-6 hover:bg-pos-goalkeeper/40 cursor-pointer transition-colors"
              size={"icon"}
              disabled={isAtMaxCapacity}
              onClick={() => incrementPosition("goalkeepers")}
            >
              <Plus />
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between bg-[#212228] p-4 rounded border border-pos-defender/40">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#181a1b] flex items-center justify-center rounded border border-pos-defender/20">
              <span className="font-heading font-bold text-pos-defender">
                DEF
              </span>
            </div>
            <div>
              <p className="font-heading font-semibold text-foreground">
                Defensores
              </p>
              <p className="font-body text-xs text-muted-foreground font-semibold">
                SW, CB, LB, RB, LWB, RWB
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              className="bg-pos-defender/20 border-pos-defender border text-pos-defender size-6 hover:bg-pos-defender/40 cursor-pointer transition-colors"
              size={"icon"}
              disabled={hasReachedMinCapacity}
              onClick={() => decrementPosition("defenders")}
            >
              <Minus />
            </Button>
            <span className="text-2xl font-heading font-black text-pos-defender tabular-nums drop-shadow-[0_0_8px_rgba(125,229,255,0.6)]">
              {positionCounts.defenders}
            </span>
            <Button
              className="bg-pos-defender/20 border-pos-defender border text-pos-defender size-6 hover:bg-pos-defender/40 cursor-pointer transition-colors"
              size={"icon"}
              disabled={isAtMaxCapacity}
              onClick={() => incrementPosition("defenders")}
            >
              <Plus />
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between bg-[#212228] p-4 rounded border border-pos-midfielder/40">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#181a1b] flex items-center justify-center rounded border border-pos-midfielder/20">
              <span className="font-heading font-bold text-pos-midfielder">
                MID
              </span>
            </div>
            <div>
              <p className="font-heading font-semibold text-foreground">
                Meio-campistas
              </p>
              <p className="font-body text-xs text-muted-foreground font-semibold">
                DMF, CMF, LMF, RMF, AMF
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              className="bg-pos-midfielder/20 border-pos-midfielder border text-pos-midfielder size-6 hover:bg-pos-midfielder/40 cursor-pointer transition-colors"
              size={"icon"}
              disabled={hasReachedMinCapacity}
              onClick={() => decrementPosition("midfielders")}
            >
              <Minus />
            </Button>
            <span className="text-2xl font-heading font-black text-pos-midfielder tabular-nums drop-shadow-[0_0_8px_rgba(156,255,147,0.6)]">
              {positionCounts.midfielders}
            </span>
            <Button
              className="bg-pos-midfielder/20 border-pos-midfielder border text-pos-midfielder size-6 hover:bg-pos-midfielder/40 cursor-pointer transition-colors"
              size={"icon"}
              disabled={isAtMaxCapacity}
              onClick={() => incrementPosition("midfielders")}
            >
              <Plus />
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between bg-[#212228] p-4 rounded border border-pos-forward/40">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#181a1b] flex items-center justify-center rounded border border-pos-forward/20">
              <span className="font-heading font-bold text-pos-forward">
                FWD
              </span>
            </div>
            <div>
              <p className="font-heading font-semibold text-foreground">
                Atacantes
              </p>
              <p className="font-body text-xs text-muted-foreground font-semibold">
                LWF, RWF, SS, CF
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              className="bg-pos-forward/20 border-pos-forward border text-pos-forward size-6 hover:bg-pos-forward/40 cursor-pointer transition-colors"
              size={"icon"}
              disabled={hasReachedMinCapacity}
              onClick={() => decrementPosition("forwards")}
            >
              <Minus />
            </Button>
            <span className="text-2xl font-heading font-black text-pos-forward tabular-nums drop-shadow-[0_0_8px_rgba(255,71,87,0.6)]">
              {positionCounts.forwards}
            </span>
            <Button
              className="bg-pos-forward/20 border-pos-forward border text-pos-forward size-6 hover:bg-pos-forward/40 cursor-pointer transition-colors"
              size={"icon"}
              disabled={isAtMaxCapacity}
              onClick={() => incrementPosition("forwards")}
            >
              <Plus />
            </Button>
          </div>
        </div>
      </CardContent>

      <CardFooter className="p-4">
        <div className="relative overflow-hidden bg-card/40 border border-border py-2 px-4 flex gap-3 items-start group w-full">
          <div className="absolute top-0 left-0 w-1 h-full bg-secondary shadow-[0_0_12px_var(--secondary)]" />

          <div className="bg-secondary/10 p-2.5 rounded-lg border border-secondary/20 shrink-0">
            <Info className="w-5 h-5 text-secondary" />
          </div>

          <div className="flex-1">
            <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-secondary leading-tight">
              Tamanho do elenco
            </h4>
            <p className="text-xs font-medium text-muted-foreground leading-relaxed">
              Para que o elenco seja validado, o total de jogadores deve estar
              entre o mínimo de{" "}
              <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                11 jogadores
              </strong>{" "}
              e o máximo de
              <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                32 jogadores
              </strong>{" "}
              .
            </p>
          </div>
        </div>
      </CardFooter>
    </Card>
  );
}
