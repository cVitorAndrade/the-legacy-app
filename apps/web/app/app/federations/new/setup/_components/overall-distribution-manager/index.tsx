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
  Clock,
  Pencil,
  PlusCircle,
  Trash2,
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
  catalogOvrBounds: { min: number; max: number } | null;
  incompatibleOverallRuleIds: string[];
  selectedPlayers: Player[];
  onAddRule: (range: { min: number; max: number }, quantity: number) => void;
  onUpdateRule: (
    ruleId: string,
    range: { min: number; max: number },
    quantity: number,
  ) => void;
  onRemoveRule: (ruleId: string) => void;
  onRemoveIncompatibleRules?: () => void;
}

export function OverallDistributionManager({
  overallRows,
  clubsCount,
  totalPlayersPerClub,
  totalOverallSlotsPerClub,
  catalogOvrBounds,
  incompatibleOverallRuleIds,
  selectedPlayers,
  onAddRule,
  onUpdateRule,
  onRemoveRule,
  onRemoveIncompatibleRules,
}: OverallDistributionManagerProps) {
  // Regra: A04-11 — 1 única instância do modal OVR para criar/editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] =
    useState<OverallDistributionRule | null>(null);

  const handleOpenCreateModal = () => {
    setEditingRule(null);
    setIsModalOpen(true);
  };

  const handleOpenEditRule = (rule: OverallDistributionRule) => {
    setEditingRule(rule);
    setIsModalOpen(true);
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
              {totalOverallSlotsPerClub}/{totalPlayersPerClub} cotas/clube
              {remainingSlots > 0 &&
                ` • ${remainingSlots} ${remainingSlots === 1 ? "livre" : "livres"} (qualquer OVR)`}
            </span>
          </div>
          <CardDescription className="font-medium">
            Defina cotas mínimas garantidas por faixa disjunta de Overall (1–99).
            As vagas restantes do elenco são livres para qualquer OVR.
          </CardDescription>
        </div>

        <div className="shrink-0">
          <Button
            type="button"
            disabled={remainingSlots <= 0}
            onClick={handleOpenCreateModal}
            className="font-semibold font-heading cursor-pointer"
          >
            <PlusCircle aria-hidden="true" /> Criar restrição por overall
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 px-4 pb-4">
        {/* Regra: A04-10 (Decisão #5b) — exibe range real do .opt e botão determinístico sem heurística */}
        {incompatibleOverallRuleIds.length > 0 && catalogOvrBounds && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/45 bg-destructive/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle
                className="w-4 h-4 text-destructive shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-xs font-medium text-destructive leading-relaxed">
                <strong>
                  {incompatibleOverallRuleIds.length}{" "}
                  {incompatibleOverallRuleIds.length === 1
                    ? "faixa incompatível"
                    : "faixas incompatíveis"}{" "}
                  com este Option File:
                </strong>{" "}
                nenhum atleta do catálogo atual (
                <span className="font-mono font-bold tabular-nums">
                  OVR {catalogOvrBounds.min}–{catalogOvrBounds.max}
                </span>
                ) atende a{" "}
                {incompatibleOverallRuleIds.length === 1
                  ? "essa faixa"
                  : "essas faixas"}
                . Ajuste manualmente as faixas ou remova as incompatíveis.
              </p>
            </div>

            {onRemoveIncompatibleRules && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRemoveIncompatibleRules}
                className="border-destructive/45 text-destructive hover:bg-destructive/15 font-heading text-[11px] font-bold uppercase tracking-wider shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Remover faixas incompatíveis
              </Button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4">
          {overallRows.length === 0 ? (
            <OverallDistributionRulesEmptyState
              disabled={remainingSlots <= 0}
              onOpenCreateModal={handleOpenCreateModal}
            />
          ) : (
            overallRows.map((row) => {
              const {
                rule,
                available,
                required,
                missing,
                isValid,
                isAwaitingClubs,
                hasOverlap,
                isInvalidRange,
                hasDuplicateId,
              } = row;
              const hasStructuralError =
                hasOverlap || isInvalidRange || hasDuplicateId;
              const showErrorState = hasStructuralError || (!isAwaitingClubs && !isValid);

              return (
                <OverallDistributionRuleCard.Root
                  range={rule.range}
                  key={rule.id}
                  className={
                    showErrorState ? "border-destructive/50" : undefined
                  }
                >
                  <OverallDistributionRuleCard.EditTrigger
                    aria-label={`Editar regra OVR ${rule.range.min} a ${rule.range.max} (mín. ${rule.quantity} por clube)`}
                    onClick={() => handleOpenEditRule(rule)}
                  />

                  <OverallDistributionRuleCard.Header>
                    <OverallDistributionRuleCard.Info>
                      <OverallDistributionRuleCard.Title>
                        {rule.range.min} - {rule.range.max} OVR
                      </OverallDistributionRuleCard.Title>

                      <OverallDistributionRuleCard.Description
                        icon={<Users className="w-3 h-3" aria-hidden="true" />}
                        className={
                          hasStructuralError ? "text-destructive" : undefined
                        }
                      >
                        Mín. {rule.quantity}{" "}
                        {rule.quantity === 1 ? "atleta" : "atletas"}/time
                        {hasOverlap && " • sobreposição"}
                        {isInvalidRange && " • faixa inválida"}
                        {hasDuplicateId && " • ID duplicado"}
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
                      {isAwaitingClubs
                        ? `Pool (${available} disp.)`
                        : `Pool (${available}/${required})`}
                    </OverallDistributionRuleCard.FooterLabel>

                    {hasStructuralError ? (
                      <OverallDistributionRuleCard.FooterBadge
                        variant="error"
                        icon={
                          <AlertTriangle
                            className="w-3 h-3 stroke-[2.5px]"
                            aria-hidden="true"
                          />
                        }
                      >
                        {isInvalidRange
                          ? "Inválida"
                          : hasDuplicateId
                            ? "ID Duplicado"
                            : "Sobreposta"}
                      </OverallDistributionRuleCard.FooterBadge>
                    ) : isAwaitingClubs ? (
                      <OverallDistributionRuleCard.FooterBadge
                        variant="neutral"
                        icon={
                          <Clock
                            className="w-3 h-3 stroke-[2.5px]"
                            aria-hidden="true"
                          />
                        }
                      >
                        Aguardando clubes
                      </OverallDistributionRuleCard.FooterBadge>
                    ) : (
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
                    )}
                  </OverallDistributionRuleCard.Footer>
                </OverallDistributionRuleCard.Root>
              );
            })
          )}
        </div>
      </CardContent>

      <CreateOverallDistributionRuleModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        editingRule={editingRule}
        clubsCount={clubsCount}
        totalPlayersPerClub={totalPlayersPerClub}
        allocatedSlots={totalOverallSlotsPerClub}
        existingRules={existingRules}
        selectedPlayers={selectedPlayers}
        onCreateRule={onAddRule}
        onUpdateRule={onUpdateRule}
      />
    </Card>
  );
}
