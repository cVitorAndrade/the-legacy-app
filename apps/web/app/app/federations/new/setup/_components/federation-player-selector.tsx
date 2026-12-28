"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { cn } from "@repo/ui/lib/utils";
import {
  MIN_CLUBS_REQUIRED,
  type PositionFilterCategory,
} from "./draft-setup-types";
import type { Player } from "./player-selection-table/columns";
import { PlayerSelectionTable } from "./player-selection-table/player-selection-table";

interface FederationPlayerSelectorProps {
  players: Player[];
  selectedPlayerIds: string[];
  clubsCount: number;
  requiredTotalForDraft: number;
  isLoading?: boolean;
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
  clubsCount,
  requiredTotalForDraft,
  isLoading = false,
  positionCategoryFilter,
  overallRangeFilter,
  filterResetNonce,
  onSelectedPlayerIdsChange,
  onPositionCategoryFilterChange,
  onOverallRangeFilterChange,
}: FederationPlayerSelectorProps) {
  // Regra: A04-09 — estado neutro quando < 2 clubes ou durante carregamento (sem falso positivo/negativo)
  const hasMinClubs = clubsCount >= MIN_CLUBS_REQUIRED;
  const isReady =
    hasMinClubs && selectedPlayerIds.length >= requiredTotalForDraft;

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
            isLoading || !hasMinClubs
              ? "border-border"
              : isReady
                ? "border-primary"
                : "border-destructive",
          )}
        >
          <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground">
            Jogadores Selecionados
          </div>
          <div
            className={cn(
              "text-xl font-heading font-bold flex items-baseline gap-1",
              isLoading
                ? "text-muted-foreground"
                : !hasMinClubs
                  ? "text-foreground"
                  : isReady
                    ? "text-primary"
                    : "text-destructive",
            )}
          >
            {isLoading ? (
              <>
                —{" "}
                <span className="text-sm font-medium text-muted-foreground">
                  • carregando base...
                </span>
              </>
            ) : (
              <>
                {selectedPlayerIds.length}{" "}
                <span className="text-sm font-medium text-muted-foreground">
                  {hasMinClubs
                    ? `/ mín. ${requiredTotalForDraft}`
                    : "• aguardando clubes"}
                </span>
              </>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <PlayerSelectionTable
          players={players}
          selectedPlayerIds={selectedPlayerIds}
          isLoading={isLoading}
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
