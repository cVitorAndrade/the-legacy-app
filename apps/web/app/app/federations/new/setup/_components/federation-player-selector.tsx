"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { cn } from "@repo/ui/lib/utils";
import type { PositionFilterCategory } from "./draft-setup-types";
import type { Player } from "./player-selection-table/columns";
import { PlayerSelectionTable } from "./player-selection-table/player-selection-table";

interface FederationPlayerSelectorProps {
  players: Player[];
  selectedPlayerIds: string[];
  requiredTotalForDraft: number;
  positionCategoryFilter: PositionFilterCategory;
  overallRangeFilter: [number | undefined, number | undefined] | null;
  filterResetNonce: number;
  onSelectedPlayerIdsChange: (playerIds: string[]) => void;
  onPositionCategoryFilterChange: (category: PositionFilterCategory) => void;
  onOverallRangeFilterChange: (
    range: [number | undefined, number | undefined] | null,
  ) => void;
}

export function FederationPlayerSelector({
  players,
  selectedPlayerIds,
  requiredTotalForDraft,
  positionCategoryFilter,
  overallRangeFilter,
  filterResetNonce,
  onSelectedPlayerIdsChange,
  onPositionCategoryFilterChange,
  onOverallRangeFilterChange,
}: FederationPlayerSelectorProps) {
  const isReady = selectedPlayerIds.length >= requiredTotalForDraft;

  return (
    <Card className="border-border">
      <CardHeader className="p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
            <h2>Base de Jogadores do Sorteio</h2>
          </CardTitle>
          <CardDescription className="font-medium">
            Selecione os atletas que estarão disponíveis na roleta. É necessário
            atingir a cota mínima por setor e por faixa de Overall.
          </CardDescription>
        </div>

        <div
          className={cn(
            "bg-card w-fit px-5 py-2.5 border-l-2 shrink-0 tabular-nums",
            isReady ? "border-primary" : "border-destructive",
          )}
        >
          <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground">
            Jogadores Selecionados
          </div>
          <div
            className={cn(
              "text-xl font-heading font-bold flex items-baseline gap-1",
              isReady ? "text-primary" : "text-destructive",
            )}
          >
            {selectedPlayerIds.length}{" "}
            <span className="text-sm font-medium text-muted-foreground">
              / mín. {requiredTotalForDraft}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <PlayerSelectionTable
          players={players}
          selectedPlayerIds={selectedPlayerIds}
          positionCategoryFilter={positionCategoryFilter}
          overallRangeFilter={overallRangeFilter}
          filterResetNonce={filterResetNonce}
          onSelectedPlayerIdsChange={onSelectedPlayerIdsChange}
          onPositionCategoryFilterChange={onPositionCategoryFilterChange}
          onOverallRangeFilterChange={onOverallRangeFilterChange}
        />
      </CardContent>
    </Card>
  );
}
