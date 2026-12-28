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

interface PreAllocatedPlayersEmptyStateProps {
  disabled?: boolean;
  onOpenCreateModal: () => void;
}

export function PreAllocatedPlayersEmptyState({
  disabled = false,
  onOpenCreateModal,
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
          <Button
            type="button"
            disabled={disabled}
            onClick={onOpenCreateModal}
            className="font-semibold font-heading cursor-pointer"
          >
            <PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            Vincular jogador
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
