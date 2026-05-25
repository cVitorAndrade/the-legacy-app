import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/ui/empty";
import { PlusCircle, Link } from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";

export function PreAllocatedPlayersEmptyState() {
  return (
    <div className="flex items-center col-span-full justify-center">
      <Empty className="border border-border md:p-8 gap-4">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Link className="text-muted-foreground" />
          </EmptyMedia>

          <EmptyTitle className="font-heading font-semibold uppercase">
            Nenhum jogador pré-alocado
          </EmptyTitle>

          <EmptyDescription className="font-heading">
            Você ainda não vinculou jogadores diretamente a uma equipe. Crie
            alocações diretas para pular o sorteio geral e garantir que atletas
            específicos tenham um destino certo.
          </EmptyDescription>
        </EmptyHeader>

        <EmptyContent>
          <Button className="font-semibold font-heading capitalize">
            <PlusCircle className="mr-2 h-4 w-4" />
            Vincular jogador
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
