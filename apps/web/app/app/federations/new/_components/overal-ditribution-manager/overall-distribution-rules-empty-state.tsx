import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/ui/empty";
import { PlusCircle, SlidersHorizontal } from "lucide-react";
import { CreateOverallDistributionRuleModal } from "./create-overall-distribution-rule-modal";
import { Button } from "@repo/ui/components/ui/button";

export function OverallDistributionRulesEmptyState() {
  return (
    <div className="flex items-center col-span-full justify-center">
      <Empty className="border border-border md:p-8 gap-4">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SlidersHorizontal className="text-muted-foreground" />
          </EmptyMedia>

          <EmptyTitle className="font-heading font-semibold uppercase">
            Nenhuma regra de overall definida
          </EmptyTitle>

          <EmptyDescription className="font-heading">
            Você ainda não definiu como os overalls serão distribuídos. Crie
            regras e limites para garantir equipes balanceadas e competições
            justas.
          </EmptyDescription>
        </EmptyHeader>

        <EmptyContent>
          <CreateOverallDistributionRuleModal>
            <Button className="font-semibold font-heading capitalize">
              <PlusCircle className="mr-2 h-4 w-4" />
              Criar restrição de overall
            </Button>
          </CreateOverallDistributionRuleModal>
        </EmptyContent>
      </Empty>
    </div>
  );
}
