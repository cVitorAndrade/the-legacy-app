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

interface OverallDistributionRulesEmptyStateProps {
  disabled?: boolean;
  onOpenCreateModal: () => void;
}

export function OverallDistributionRulesEmptyState({
  disabled = false,
  onOpenCreateModal,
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
            Você ainda não definiu cotas mínimas por faixa de Overall. Crie
            regras disjuntas para garantir equipes equilibradas — as vagas
            restantes do elenco permanecem livres para qualquer OVR.
          </EmptyDescription>
        </EmptyHeader>

        <EmptyContent>
          <Button
            type="button"
            disabled={disabled}
            onClick={onOpenCreateModal}
            className="font-semibold font-heading cursor-pointer"
          >
            <PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            Criar restrição de overall
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
