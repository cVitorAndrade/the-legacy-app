"use client";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/ui/empty";
import { PlusCircle, SlidersHorizontal } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import type { OverallDistributionRule } from "../draft-setup-types";
import type { Player } from "../player-selection-table/columns";
import { CreateOverallDistributionRuleModal } from "./create-overall-distribution-rule-modal";

interface OverallDistributionRulesEmptyStateProps {
  clubsCount: number;
  totalPlayersPerClub: number;
  allocatedSlots: number;
  existingRules: OverallDistributionRule[];
  selectedPlayers: Player[];
  onCreateRule: (range: { min: number; max: number }, quantity: number) => void;
}

export function OverallDistributionRulesEmptyState({
  clubsCount,
  totalPlayersPerClub,
  allocatedSlots,
  existingRules,
  selectedPlayers,
  onCreateRule,
}: OverallDistributionRulesEmptyStateProps) {
  return (
    <div className="flex items-center col-span-full justify-center">
      <Empty className="border border-border md:p-8 gap-4">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SlidersHorizontal
              className="text-muted-foreground"
              aria-hidden="true"
            />
          </EmptyMedia>

          <EmptyTitle className="font-heading font-semibold uppercase">
            Nenhuma regra de overall definida
          </EmptyTitle>

          <EmptyDescription className="font-sans">
            Você ainda não definiu como os overalls serão distribuídos. Crie
            regras e limites para garantir equipes balanceadas e competições
            justas.
          </EmptyDescription>
        </EmptyHeader>

        <EmptyContent>
          <CreateOverallDistributionRuleModal
            clubsCount={clubsCount}
            totalPlayersPerClub={totalPlayersPerClub}
            allocatedSlots={allocatedSlots}
            existingRules={existingRules}
            selectedPlayers={selectedPlayers}
            onCreateRule={onCreateRule}
          >
            <Button type="button" className="font-semibold font-heading">
              <PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" />
              Criar restrição de overall
            </Button>
          </CreateOverallDistributionRuleModal>
        </EmptyContent>
      </Empty>
    </div>
  );
}
