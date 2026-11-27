"use client";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/ui/empty";
import { Link, PlusCircle } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import type {
  FederationClub,
  OverallDistributionRule,
  PositionCounts,
  PreAllocatedPlayer,
} from "../draft-setup-types";
import type { Player as TablePlayer } from "../player-selection-table/columns";
import { CreatePlayerAllocationModal } from "./create-player-allocation-modal";

interface PreAllocatedPlayersEmptyStateProps {
  selectedClubs: FederationClub[];
  selectedPlayers: TablePlayer[];
  existingAllocations: PreAllocatedPlayer[];
  positionCounts: PositionCounts;
  overallRules: OverallDistributionRule[];
  onCreateAllocations: (
    allocations: Array<Omit<PreAllocatedPlayer, "id">>,
  ) => void;
}

export function PreAllocatedPlayersEmptyState({
  selectedClubs,
  selectedPlayers,
  existingAllocations,
  positionCounts,
  overallRules,
  onCreateAllocations,
}: PreAllocatedPlayersEmptyStateProps) {
  return (
    <div className="flex items-center col-span-full justify-center">
      <Empty className="border border-border md:p-8 gap-4">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Link className="text-muted-foreground" aria-hidden="true" />
          </EmptyMedia>

          <EmptyTitle className="font-heading font-semibold uppercase">
            Nenhum jogador pré-alocado
          </EmptyTitle>

          <EmptyDescription className="font-sans">
            Você ainda não vinculou jogadores diretamente a uma equipe. Crie
            alocações diretas para pular o sorteio geral e garantir que atletas
            específicos tenham um destino certo.
          </EmptyDescription>
        </EmptyHeader>

        <EmptyContent>
          <CreatePlayerAllocationModal
            selectedClubs={selectedClubs}
            selectedPlayers={selectedPlayers}
            existingAllocations={existingAllocations}
            positionCounts={positionCounts}
            overallRules={overallRules}
            onCreateAllocations={onCreateAllocations}
          >
            <Button
              type="button"
              disabled={selectedClubs.length === 0 || selectedPlayers.length === 0}
              className="font-semibold font-heading"
            >
              <PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" />
              Vincular jogador
            </Button>
          </CreatePlayerAllocationModal>
        </EmptyContent>
      </Empty>
    </div>
  );
}
