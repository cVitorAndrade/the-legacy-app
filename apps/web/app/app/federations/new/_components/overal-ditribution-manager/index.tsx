"use client";

import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { Check, PlusCircle, Users, X } from "lucide-react";
import { CreateOverallDistributionRuleModal } from "./create-overall-distribution-rule-modal";
import { OverallDistributionRuleCard } from "./overall-distribution-rule-card";
import { OverallDistributionRulesEmptyState } from "./overall-distribution-rules-empty-state";

type OverallDistributionRule = {
  range: {
    min: number;
    max: number;
  };
  quantity: number;
};

const OVERALL_DISTRIBUTION_RULES: OverallDistributionRule[] = [
  {
    range: { min: 90, max: 99 },
    quantity: 1,
  },
  {
    range: { min: 85, max: 89 },
    quantity: 2,
  },
  {
    range: { min: 80, max: 84 },
    quantity: 4,
  },
  {
    range: { min: 75, max: 79 },
    quantity: 6,
  },
  {
    range: { min: 70, max: 74 },
    quantity: 5,
  },
];

export function OverallDistributionManager() {
  return (
    <Card>
      <CardHeader className="p-4 gap-4 flex flex-row justify-between items-center">
        <div>
          <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
            Regras de distribuição por overall
          </CardTitle>
          <CardDescription className="font-medium">
            Defina faixas de overall para equilibrar a montagem das equipes.
            Você tem flexibilidade total: crie várias regras para moldar o
            elenco inteiro ou apenas uma restrição específica. O sistema
            respeitará rigorosamente suas condições e preencherá as vagas
            restantes de forma aleatória.
          </CardDescription>
        </div>

        <div className="text-right">
          <CreateOverallDistributionRuleModal>
            <Button className="font-semibold font-heading capitalize">
              <PlusCircle /> Criar restrição por overall
            </Button>
          </CreateOverallDistributionRuleModal>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-3 gap-4 px-4">
        {OVERALL_DISTRIBUTION_RULES.length === 0 ? (
          <OverallDistributionRulesEmptyState />
        ) : (
          OVERALL_DISTRIBUTION_RULES.map(({ quantity, range }, index) => {
            return (
              <OverallDistributionRuleCard.Root range={range} key={index}>
                <OverallDistributionRuleCard.Header>
                  <OverallDistributionRuleCard.Info>
                    <OverallDistributionRuleCard.Title>
                      {range.min} - {range.max} OVERALL
                    </OverallDistributionRuleCard.Title>

                    <OverallDistributionRuleCard.Description
                      icon={<Users className="w-3 h-3" />}
                    >
                      {quantity} Jogador Estrela por time
                    </OverallDistributionRuleCard.Description>
                  </OverallDistributionRuleCard.Info>
                  <OverallDistributionRuleCard.Action
                    title="Remover regra"
                    onClick={() => console.log("removendo...")}
                  >
                    <X className="w-4 h-4" />
                  </OverallDistributionRuleCard.Action>
                </OverallDistributionRuleCard.Header>

                <OverallDistributionRuleCard.Footer>
                  <OverallDistributionRuleCard.FooterLabel>
                    Status da Pool
                  </OverallDistributionRuleCard.FooterLabel>
                  <OverallDistributionRuleCard.FooterBadge
                    icon={
                      <Check className="w-3 h-3 text-[#111415] stroke-[3px]" />
                    }
                  >
                    10/10 Pronto
                  </OverallDistributionRuleCard.FooterBadge>
                </OverallDistributionRuleCard.Footer>
              </OverallDistributionRuleCard.Root>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
