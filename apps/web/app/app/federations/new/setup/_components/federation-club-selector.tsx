"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { MIN_CLUBS_REQUIRED, type FederationClub } from "./draft-setup-types";
import { ClubSelectionTable } from "./club-selection-table/club-selection-table";

interface FederationClubSelectorProps {
  clubs: FederationClub[];
  selectedClubIds: string[];
  isLoading?: boolean;
  onSelectedClubIdsChange: (clubIds: string[]) => void;
}

export function FederationClubSelector({
  clubs,
  selectedClubIds,
  isLoading = false,
  onSelectedClubIdsChange,
}: FederationClubSelectorProps) {
  const isValidCount = selectedClubIds.length >= MIN_CLUBS_REQUIRED;

  return (
    <Card>
      <CardHeader className="p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
            <h2>Gestão de Equipes</h2>
          </CardTitle>
          <CardDescription className="font-medium">
            Defina os times vinculados à federação e selecione quais participarão
            desta temporada.
          </CardDescription>
        </div>

        <div
          className={cn(
            "bg-card w-fit px-5 py-2.5 border-l-2 shrink-0 tabular-nums",
            isLoading
              ? "border-border"
              : isValidCount
                ? "border-primary"
                : "border-destructive",
          )}
        >
          <div className="text-[10px] font-heading font-semibold uppercase tracking-widest text-muted-foreground">
            Clubes Selecionados
          </div>
          <div
            className={cn(
              "text-xl font-heading font-bold flex items-baseline gap-1",
              isLoading
                ? "text-muted-foreground"
                : isValidCount
                  ? "text-primary"
                  : "text-destructive",
            )}
          >
            {isLoading ? (
              <>
                —{" "}
                <span className="text-sm font-medium text-muted-foreground">
                  carregando...
                </span>
              </>
            ) : (
              <>
                {selectedClubIds.length}{" "}
                <span className="text-sm font-medium text-muted-foreground">
                  / {clubs.length} clubes
                </span>
              </>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <ClubSelectionTable
          clubs={clubs}
          selectedClubIds={selectedClubIds}
          isLoading={isLoading}
          onSelectedClubIdsChange={onSelectedClubIdsChange}
        />
      </CardContent>
    </Card>
  );
}
