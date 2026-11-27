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
import { cn } from "@repo/ui/lib/utils";
import {
  AlertTriangle,
  Check,
  Pencil,
  PlusCircle,
  Users,
  X,
} from "lucide-react";
import type { OverallDistributionRule } from "../draft-setup-types";
import type { OverallRuleValidationRow } from "../draft-setup-validation";
import type { Player } from "../player-selection-table/columns";
import { CreateOverallDistributionRuleModal } from "./create-overall-distribution-rule-modal";
import { OverallDistributionRuleCard } from "./overall-distribution-rule-card";
import { OverallDistributionRulesEmptyState } from "./overall-distribution-rules-empty-state";

interface OverallDistributionManagerProps {
  overallRows: OverallRuleValidationRow[];
  clubsCount: number;
  totalPlayersPerClub: number;
  totalOverallSlotsPerClub: number;
  selectedPlayers: Player[];
  onAddRule: (range: { min: number; max: number }, quantity: number) => void;
  onUpdateRule: (
    ruleId: string,
    range: { min: number; max: number },
    quantity: number,
  ) => void;
  onRemoveRule: (ruleId: string) => void;
}

export function OverallDistributionManager({
  overallRows,
  clubsCount,
  totalPlayersPerClub,
  totalOverallSlotsPerClub,
  selectedPlayers,
  onAddRule,
  onUpdateRule,
  onRemoveRule,
}: OverallDistributionManagerProps) {
  const [editingRule, setEditingRule] =
    useState<OverallDistributionRule | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const handleOpenEditRule = (rule: OverallDistributionRule) => {
    setEditingRule(rule);
    setIsEditModalOpen(true);
  };

  const existingRules = overallRows.map((row) => row.rule);
  const isOverflowing = totalOverallSlotsPerClub > totalPlayersPerClub;
  const remainingSlots = Math.max(
    0,
    totalPlayersPerClub - totalOverallSlotsPerClub,
  );

  return (
    <Card>
      <CardHeader className="p-4 gap-4 flex flex-col sm:flex-row sm:justify-between sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
              <h2>Regras de distribuição por overall</h2>
            </CardTitle>
            <span
              className={cn(
                "font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm border tabular-nums",
                isOverflowing
                  ? "bg-destructive/15 border-destructive/40 text-destructive"
                  : "bg-muted/50 border-border text-muted-foreground",
              )}
            >
              {totalOverallSlotsPerClub}/{totalPlayersPerClub} vagas/clube
              {remainingSlots > 0 && ` • ${remainingSlots} livres`}
            </span>
          </div>
          <CardDescription className="font-medium">
            Defina faixas de overall para equilibrar a montagem das equipes.
            Clique em qualquer regra para editar ou crie novas restrições.
          </CardDescription>
        </div>

        <div className="shrink-0">
          <CreateOverallDistributionRuleModal
            clubsCount={clubsCount}
            totalPlayersPerClub={totalPlayersPerClub}
            allocatedSlots={totalOverallSlotsPerClub}
            existingRules={existingRules}
            selectedPlayers={selectedPlayers}
            onCreateRule={onAddRule}
          >
            <Button
              type="button"
              disabled={remainingSlots <= 0}
              className="font-semibold font-heading"
            >
              <PlusCircle aria-hidden="true" /> Criar restrição por overall
            </Button>
          </CreateOverallDistributionRuleModal>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4 px-4 pb-4">
        {overallRows.length === 0 ? (
          <OverallDistributionRulesEmptyState
            clubsCount={clubsCount}
            totalPlayersPerClub={totalPlayersPerClub}
            allocatedSlots={totalOverallSlotsPerClub}
            existingRules={existingRules}
            selectedPlayers={selectedPlayers}
            onCreateRule={onAddRule}
          />
        ) : (
          overallRows.map((row) => {
            const { rule, available, required, missing, isValid, hasOverlap } =
              row;

            return (
              <OverallDistributionRuleCard.Root
                range={rule.range}
                key={rule.id}
                className={
                  !isValid ? "border-destructive/40" : undefined
                }
              >
                <OverallDistributionRuleCard.EditTrigger
                  aria-label={`Editar regra OVR ${rule.range.min} a ${rule.range.max} (${rule.quantity} por clube)`}
                  onClick={() => handleOpenEditRule(rule)}
                />

                <OverallDistributionRuleCard.Header>
                  <OverallDistributionRuleCard.Info>
                    <OverallDistributionRuleCard.Title>
                      {rule.range.min} - {rule.range.max} OVR
                    </OverallDistributionRuleCard.Title>

                    <OverallDistributionRuleCard.Description
                      icon={<Users className="w-3 h-3" aria-hidden="true" />}
                    >
                      {rule.quantity}{" "}
                      {rule.quantity === 1 ? "atleta" : "atletas"} por time
                      {hasOverlap && " • sobreposição"}
                    </OverallDistributionRuleCard.Description>
                  </OverallDistributionRuleCard.Info>

                  <div className="flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="text-muted-foreground/60 group-hover:text-foreground transition-colors motion-reduce:transition-none -mt-1.5 mr-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </span>
                    <OverallDistributionRuleCard.Action
                      title={`Remover regra ${rule.range.min}-${rule.range.max}`}
                      aria-label={`Remover regra OVR ${rule.range.min} a ${rule.range.max}`}
                      onClick={() => onRemoveRule(rule.id)}
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </OverallDistributionRuleCard.Action>
                  </div>
                </OverallDistributionRuleCard.Header>

                <OverallDistributionRuleCard.Footer>
                  <OverallDistributionRuleCard.FooterLabel>
                    Pool ({available}/{required})
                  </OverallDistributionRuleCard.FooterLabel>
                  <OverallDistributionRuleCard.FooterBadge
                    variant={isValid ? "default" : "error"}
                    icon={
                      isValid ? (
                        <Check
                          className="w-3 h-3 stroke-[3px]"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="w-3 h-3 stroke-[2.5px]"
                          aria-hidden="true"
                        />
                      )
                    }
                  >
                    {isValid ? "Pronto" : `Faltam ${missing}`}
                  </OverallDistributionRuleCard.FooterBadge>
                </OverallDistributionRuleCard.Footer>
              </OverallDistributionRuleCard.Root>
            );
          })
        )}
      </CardContent>

      <CreateOverallDistributionRuleModal
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
        editingRule={editingRule}
        clubsCount={clubsCount}
        totalPlayersPerClub={totalPlayersPerClub}
        allocatedSlots={totalOverallSlotsPerClub}
        existingRules={existingRules}
        selectedPlayers={selectedPlayers}
        onUpdateRule={onUpdateRule}
      />
    </Card>
  );
}
