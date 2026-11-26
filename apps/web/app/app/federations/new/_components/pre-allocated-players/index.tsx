"use client";

import { useState } from "react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { AlertTriangle, Link, Pencil, PlusCircle, Trash2 } from "lucide-react";
import type {
  FederationClub,
  OverallDistributionRule,
  PositionCounts,
  PreAllocatedPlayer,
} from "../draft-setup-types";
import type { Player as TablePlayer } from "../player-selection-table/columns";
import { AllocatedPlayerCard } from "./allocated-player-card";
import { PreAllocatedPlayersEmptyState } from "./pre-allocated-players-empty-state";
import { CreatePlayerAllocationModal } from "./create-player-allocation-modal";

interface PreAllocatedPlayersProps {
  allocations: PreAllocatedPlayer[];
  selectedClubs: FederationClub[];
  selectedPlayers: TablePlayer[];
  positionCounts: PositionCounts;
  overallRules: OverallDistributionRule[];
  onAddAllocations: (allocations: Array<Omit<PreAllocatedPlayer, "id">>) => void;
  onUpdateAllocation: (
    allocationId: string,
    allocation: Omit<PreAllocatedPlayer, "id">,
  ) => void;
  onRemoveAllocation: (allocationId: string) => void;
}

export function PreAllocatedPlayers({
  allocations,
  selectedClubs,
  selectedPlayers,
  positionCounts,
  overallRules,
  onAddAllocations,
  onUpdateAllocation,
  onRemoveAllocation,
}: PreAllocatedPlayersProps) {
  const [editingAllocation, setEditingAllocation] =
    useState<PreAllocatedPlayer | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const handleOpenEditAllocation = (allocation: PreAllocatedPlayer) => {
    setEditingAllocation(allocation);
    setIsEditModalOpen(true);
  };
  const selectedClubIdSet = new Set(selectedClubs.map((club) => club.id));

  return (
    <Card>
      <CardHeader className="p-4 flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
              <h2>Alocação Direta de Jogadores</h2>
            </CardTitle>
            {allocations.length > 0 && (
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm border bg-muted/50 border-border text-muted-foreground tabular-nums">
                {allocations.length}{" "}
                {allocations.length === 1 ? "vínculo" : "vínculos"}
              </span>
            )}
          </div>
          <CardDescription className="font-medium">
            Pule o sorteio geral para jogadores específicos. Clique em qualquer
            vínculo para editar o clube ou o atleta, ou adicione novos vínculos.
          </CardDescription>
        </div>

        <div className="shrink-0">
          <CreatePlayerAllocationModal
            selectedClubs={selectedClubs}
            selectedPlayers={selectedPlayers}
            existingAllocations={allocations}
            positionCounts={positionCounts}
            overallRules={overallRules}
            onCreateAllocations={onAddAllocations}
          >
            <Button
              type="button"
              disabled={selectedClubs.length === 0 || selectedPlayers.length === 0}
              className="font-semibold font-heading"
            >
              <PlusCircle aria-hidden="true" /> Vincular Jogador
            </Button>
          </CreatePlayerAllocationModal>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4 px-4 pb-4">
        {allocations.length === 0 ? (
          <PreAllocatedPlayersEmptyState
            selectedClubs={selectedClubs}
            selectedPlayers={selectedPlayers}
            existingAllocations={allocations}
            positionCounts={positionCounts}
            overallRules={overallRules}
            onCreateAllocations={onAddAllocations}
          />
        ) : (
          allocations.map((allocation) => {
            const isClubInactive = !selectedClubIdSet.has(
              allocation.allocatedClubId,
            );

            return (
              <AllocatedPlayerCard.Root
                key={allocation.id}
                className={
                  isClubInactive ? "border-l-quaternary" : undefined
                }
              >
                <AllocatedPlayerCard.EditTrigger
                  aria-label={`Editar vínculo de ${allocation.name} com ${allocation.allocatedAt}`}
                  onClick={() => handleOpenEditAllocation(allocation)}
                />

                <AllocatedPlayerCard.Header>
                  <AllocatedPlayerCard.Info>
                    <AllocatedPlayerCard.Status
                      icon={
                        isClubInactive ? (
                          <AlertTriangle
                            className="w-3 h-3 text-quaternary"
                            aria-hidden="true"
                          />
                        ) : (
                          <Link className="w-3 h-3" aria-hidden="true" />
                        )
                      }
                      targetName={allocation.allocatedAt}
                      className={isClubInactive ? "text-quaternary" : undefined}
                    >
                      {isClubInactive ? "Clube inativo:" : "Vinculado ao"}
                    </AllocatedPlayerCard.Status>

                    <AllocatedPlayerCard.Name>
                      {allocation.name}
                    </AllocatedPlayerCard.Name>
                  </AllocatedPlayerCard.Info>

                  <AllocatedPlayerCard.Overall value={allocation.overall} />
                </AllocatedPlayerCard.Header>

                <AllocatedPlayerCard.Footer>
                  <AllocatedPlayerCard.Positions>
                    {allocation.positions.map((pos) => (
                      <AllocatedPlayerCard.PositionBadge
                        key={pos}
                        position={pos}
                      />
                    ))}
                  </AllocatedPlayerCard.Positions>

                  <div className="flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="p-1.5 text-muted-foreground/60 group-hover:text-foreground transition-colors motion-reduce:transition-none"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </span>
                    <AllocatedPlayerCard.Action
                      title={`Excluir vínculo de ${allocation.name}`}
                      aria-label={`Excluir vínculo de ${allocation.name}`}
                      onClick={() => onRemoveAllocation(allocation.id)}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </AllocatedPlayerCard.Action>
                  </div>
                </AllocatedPlayerCard.Footer>
              </AllocatedPlayerCard.Root>
            );
          })
        )}
      </CardContent>

      <CreatePlayerAllocationModal
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
        editingAllocation={editingAllocation}
        selectedClubs={selectedClubs}
        selectedPlayers={selectedPlayers}
        existingAllocations={allocations}
        positionCounts={positionCounts}
        overallRules={overallRules}
        onUpdateAllocation={onUpdateAllocation}
        onRemoveAllocation={onRemoveAllocation}
      />
    </Card>
  );
}
