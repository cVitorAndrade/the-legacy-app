"use client";

import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Network,
  PlusCircle,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@repo/ui/components/ui/tooltip";
import { cn } from "@repo/ui/lib/utils";
import {
  computeCupQualificationSummary,
  formatPositionRange,
} from "../competition-validation";
import type {
  CupConfig,
  CupEntryStage,
  CupQualificationRule,
  CupQualificationSourceType,
  LeagueConfig,
} from "../types";
import { CupRelationsModal } from "../cup-relations-modal";
import { NumberStepper } from "../../../_shared/number-stepper";
import { SectionCard } from "../../../_shared/section-card";
import { TiebreakersSortableSection } from "./tiebreakers-sortable-section";

interface CupQualificationTabProps {
  cup: CupConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  onUpdateCup: (patch: Partial<CupConfig>) => void;
  onAddRule: () => void;
  onUpdateRule: (ruleId: string, patch: Partial<CupQualificationRule>) => void;
  onChangeRuleSourceType: (
    ruleId: string,
    sourceType: CupQualificationSourceType,
  ) => void;
  onRemoveRule: (ruleId: string) => void;
}

const SOURCE_TYPE_LABELS: Record<CupQualificationSourceType, string> = {
  league_positions: "Posições de uma Liga",
  league_all: "Todos os Clubes de uma Liga",
  cup_champion: "Campeão / Finalistas de Copa",
  all_federation: "Todos os Clubes da Federação",
  manual_invite: "Convite / Vaga Livre",
};

const ENTRY_STAGE_LABELS: Record<CupEntryStage, string> = {
  initial: "Fase Inicial",
  knockout_bye: "Pré-classificado (Mata-mata)",
};

export function CupQualificationTab({
  cup,
  allLeagues,
  allCups,
  onUpdateCup,
  onAddRule,
  onUpdateRule,
  onChangeRuleSourceType,
  onRemoveRule,
}: CupQualificationTabProps) {
  const otherCups = allCups.filter((item) => item.id !== cup.id);
  const summary = computeCupQualificationSummary(cup, allLeagues, allCups);
  const hasPointsStage =
    cup.cupFormat === "groups_knockout" || cup.cupFormat === "league_knockout";

  const hasErrors =
    summary.overflowSlots > 0 ||
    summary.hasMissingSource ||
    summary.hasPositionOverflow ||
    summary.hasDuplicateLeaguePositions;

  const statusTone = hasErrors
    ? "text-destructive border-destructive/30 bg-destructive/10"
    : summary.isExactMatch
      ? "text-primary border-primary/30 bg-primary/10"
      : "text-quaternary border-quaternary/30 bg-quaternary/10";

  const remainingPercent =
    (summary.remainingSlots / Math.max(1, cup.totalSlots)) * 100;

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <SectionCard
        title="Distribuição de Vagas"
        description="Acompanhe quantas vagas únicas já foram preenchidas pelas competições classificatórias."
        icon={<Users className="w-4 h-4" />}
        accent="secondary"
        badge={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <CupRelationsModal
              cup={cup}
              allLeagues={allLeagues}
              allCups={allCups}
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Ver fluxo de classificação de ${cup.name.trim() || "Copa sem nome"}`}
                  className="h-7 px-2.5 text-[10px] font-heading font-bold uppercase tracking-wider border-secondary/35 bg-secondary/5 text-secondary hover:bg-secondary/15 hover:text-secondary cursor-pointer"
                >
                  <Network className="w-3 h-3" aria-hidden="true" />
                  Ver Fluxo
                </Button>
              }
            />
            <span
              className={cn(
                "inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-1 rounded-sm border tabular-nums",
                statusTone,
              )}
            >
              {!hasErrors && summary.isExactMatch ? (
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
              )}
              {summary.allocatedSlots} / {cup.totalSlots} vagas
            </span>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <TooltipProvider delayDuration={150}>
            <div
              role="group"
              aria-label={`Distribuição de ${summary.allocatedSlots} de ${cup.totalSlots} vagas únicas da copa`}
              className="flex w-full h-10 gap-0.5 p-1 bg-background rounded-md border border-border/60 shadow-inner overflow-hidden"
            >
              {summary.breakdown.map((entry) => {
                if (entry.slots <= 0) return null;
                const widthBase = Math.max(
                  cup.totalSlots,
                  summary.allocatedSlots,
                );
                const flexPercent =
                  (entry.slots / Math.max(1, widthBase)) * 100;

                return (
                  <Tooltip key={entry.ruleId}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={`${entry.sourceName}: ${entry.slots} vagas únicas (${entry.detail})`}
                        style={{
                          width: `${flexPercent}%`,
                          backgroundColor: entry.color,
                        }}
                        className="h-full rounded-[2px] transition-all motion-reduce:transition-none duration-300 flex items-center justify-center cursor-crosshair focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        {flexPercent >= 10 && (
                          <span
                            aria-hidden="true"
                            className="text-[10px] font-bold font-mono bg-background/85 text-foreground px-1.5 py-0.5 rounded-[2px] tabular-nums leading-none"
                          >
                            {entry.slots}
                          </span>
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      sideOffset={12}
                      className="flex flex-col gap-1.5 p-3 max-w-64 bg-popover border border-border shadow-xl"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-1.5">
                        <span className="font-heading font-bold text-xs text-foreground">
                          {entry.sourceName}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-secondary">
                          {entry.slots} vaga(s)
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {entry.detail} • {ENTRY_STAGE_LABELS[entry.entryStage]}
                      </p>
                      {entry.duplicateSlots > 0 && (
                        <p className="text-[11px] text-destructive font-medium">
                          {entry.duplicateSlots} vaga(s) sobreposta(s) já
                          contada(s) em outra regra.
                        </p>
                      )}
                    </TooltipContent>
                  </Tooltip>
                );
              })}

              {summary.remainingSlots > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Vagas em aberto: ${summary.remainingSlots} vaga(s) sem origem definida`}
                      style={{ width: `${remainingPercent}%` }}
                      className="h-full rounded-[2px] bg-muted/30 hover:bg-muted/50 flex items-center justify-center transition-colors cursor-crosshair focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      {remainingPercent >= 10 && (
                        <span
                          aria-hidden="true"
                          className="text-[10px] font-mono font-bold text-muted-foreground tabular-nums"
                        >
                          +{summary.remainingSlots}
                        </span>
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent
                    sideOffset={12}
                    className="flex flex-col gap-1.5 p-3 max-w-64 bg-popover border border-border shadow-xl"
                  >
                    <span className="font-heading font-bold text-xs text-quaternary">
                      Vagas em Aberto
                    </span>
                    <p className="text-xs text-muted-foreground">
                      Ainda faltam distribuir {summary.remainingSlots} vaga(s)
                      para completar os {cup.totalSlots} participantes.
                    </p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </TooltipProvider>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 px-1">
            {summary.breakdown.map((entry) => (
              <div key={entry.ruleId} className="flex items-center gap-2">
                <div
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded"
                  style={{ backgroundColor: entry.color }}
                />
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest tabular-nums">
                  {entry.sourceName} ({entry.slots} — {entry.detail})
                </span>
              </div>
            ))}

            {summary.remainingSlots > 0 && (
              <div className="flex items-center gap-2">
                <div
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded bg-muted/40 border border-border/60"
                />
                <span className="text-[10px] font-bold text-quaternary uppercase tracking-widest tabular-nums">
                  Em aberto ({summary.remainingSlots} vagas)
                </span>
              </div>
            )}

            {summary.totalDuplicateSlots > 0 && (
              <span
                role="status"
                aria-live="polite"
                className="text-[10px] font-bold text-destructive uppercase tracking-widest tabular-nums"
              >
                Sobreposição: {summary.totalDuplicateSlots} vaga(s) repetida(s)
                desconsiderada(s)
              </span>
            )}

            {summary.overflowSlots > 0 && (
              <span
                role="status"
                aria-live="polite"
                className="text-[10px] font-bold text-destructive uppercase tracking-widest tabular-nums"
              >
                Excedente: +{summary.overflowSlots} vaga(s) acima do limite
              </span>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Origens de Classificação"
        description="Defina quem se classifica, quantos clubes entram e de quais competições vêm as vagas."
        icon={<GitBranch className="w-4 h-4" />}
        accent="secondary"
        badge={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onAddRule}
            className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            Adicionar Origem
          </Button>
        }
      >
        {cup.qualificationRules.length === 0 ? (
          <div className="border border-dashed border-border/70 rounded-lg p-6 flex flex-col items-center justify-center text-center gap-3 bg-card/20">
            <p className="text-xs font-medium text-muted-foreground max-w-md">
              Nenhuma origem configurada. Adicione ao menos uma competição de
              origem (como Série A, Série B ou outra copa) para definir quem
              disputa este torneio.
            </p>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onAddRule}
              className="font-heading font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              Adicionar primeira origem
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {cup.qualificationRules.map((rule, index) => {
              const entry = summary.breakdown[index];
              const effectiveSlots = entry?.slots ?? 0;
              const duplicateSlots = entry?.duplicateSlots ?? 0;
              const accentColor = entry?.color ?? cup.color;
              const selectedLeague = allLeagues.find(
                (l) => l.id === rule.sourceCompetitionId,
              );
              const selectedCup = otherCups.find(
                (c) => c.id === rule.sourceCompetitionId,
              );

              const needsLeagueSelect =
                rule.sourceType === "league_positions" ||
                rule.sourceType === "league_all";
              const needsCupSelect = rule.sourceType === "cup_champion";

              const maxLeagueSlots = selectedLeague?.clubsCount ?? 32;
              const maxSlotsFromPosition = Math.max(
                1,
                maxLeagueSlots - rule.positionFrom + 1,
              );
              const positionEnd =
                rule.positionFrom + Math.max(1, rule.slotsCount) - 1;

              const anotherRuleUsesAllFederation = cup.qualificationRules.some(
                (other) =>
                  other.id !== rule.id && other.sourceType === "all_federation",
              );

              const hasRuleError =
                Boolean(entry?.hasMissingSource) ||
                Boolean(entry?.hasPositionOverflow) ||
                duplicateSlots > 0;

              return (
                <div
                  key={rule.id}
                  className={cn(
                    "relative overflow-hidden rounded-lg border bg-card/40 p-4 space-y-4",
                    hasRuleError ? "border-destructive/50" : "border-border/60",
                  )}
                >
                  <div
                    aria-hidden="true"
                    className="absolute top-0 left-0 w-1 h-full"
                    style={{ backgroundColor: accentColor }}
                  />

                  <div className="flex items-center justify-between gap-2 pl-2 border-b border-border/40 pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-muted text-muted-foreground">
                        REGRA #{index + 1}
                      </span>
                      <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground tabular-nums">
                        {effectiveSlots} vaga(s) única(s)
                      </span>
                      {entry?.hasMissingSource && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-destructive bg-destructive/10 border border-destructive/30 px-1.5 py-0.5 rounded-sm">
                          Selecione a origem
                        </span>
                      )}
                      {entry?.hasPositionOverflow && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-destructive bg-destructive/10 border border-destructive/30 px-1.5 py-0.5 rounded-sm">
                          Excede clubes da liga
                        </span>
                      )}
                      {duplicateSlots > 0 && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-destructive bg-destructive/10 border border-destructive/30 px-1.5 py-0.5 rounded-sm tabular-nums">
                          {duplicateSlots} sobreposta(s)
                        </span>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemoveRule(rule.id)}
                      aria-label={`Remover regra de classificação ${index + 1}`}
                      className="h-7 px-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 pl-2">
                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor={`${rule.id}-source-type`}
                        className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                      >
                        Critério de Classificação
                      </Label>
                      <Select
                        value={rule.sourceType}
                        onValueChange={(val) =>
                          onChangeRuleSourceType(
                            rule.id,
                            val as CupQualificationSourceType,
                          )
                        }
                      >
                        <SelectTrigger
                          id={`${rule.id}-source-type`}
                          className="h-10 bg-background border-border text-foreground"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(
                            Object.keys(
                              SOURCE_TYPE_LABELS,
                            ) as CupQualificationSourceType[]
                          ).map((type) => (
                            <SelectItem
                              key={type}
                              value={type}
                              disabled={
                                type === "all_federation" &&
                                anotherRuleUsesAllFederation
                              }
                            >
                              {SOURCE_TYPE_LABELS[type]}
                              {type === "all_federation" &&
                              anotherRuleUsesAllFederation
                                ? " (já incluído)"
                                : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {needsLeagueSelect && (
                      <div className="flex flex-col gap-1.5">
                        <Label
                          htmlFor={`${rule.id}-source-league`}
                          className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                        >
                          Liga de Origem
                        </Label>
                        <Select
                          value={rule.sourceCompetitionId}
                          onValueChange={(sourceCompetitionId) => {
                            const nextLeague = allLeagues.find(
                              (l) => l.id === sourceCompetitionId,
                            );
                            const nextMax = nextLeague?.clubsCount ?? 32;
                            const nextPos = Math.min(
                              rule.positionFrom,
                              nextMax,
                            );
                            const nextSlots = Math.min(
                              rule.slotsCount,
                              Math.max(1, nextMax - nextPos + 1),
                            );
                            onUpdateRule(rule.id, {
                              sourceCompetitionId,
                              positionFrom: nextPos,
                              slotsCount:
                                rule.sourceType === "league_all"
                                  ? nextMax
                                  : nextSlots,
                            });
                          }}
                        >
                          <SelectTrigger
                            id={`${rule.id}-source-league`}
                            className={cn(
                              "h-10 bg-background text-foreground",
                              entry?.hasMissingSource
                                ? "border-destructive"
                                : "border-border",
                            )}
                          >
                            <SelectValue placeholder="Selecione uma liga..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">
                              Selecione uma liga...
                            </SelectItem>
                            {allLeagues.map((league) => (
                              <SelectItem key={league.id} value={league.id}>
                                {league.name.trim() ||
                                  `${league.divisionLevel}ª Divisão`}{" "}
                                ({league.clubsCount} clubes)
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {needsCupSelect && (
                      <div className="flex flex-col gap-1.5">
                        <Label
                          htmlFor={`${rule.id}-source-cup`}
                          className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                        >
                          Copa de Origem
                        </Label>
                        <Select
                          value={rule.sourceCompetitionId}
                          onValueChange={(sourceCompetitionId) =>
                            onUpdateRule(rule.id, { sourceCompetitionId })
                          }
                        >
                          <SelectTrigger
                            id={`${rule.id}-source-cup`}
                            className={cn(
                              "h-10 bg-background text-foreground",
                              entry?.hasMissingSource
                                ? "border-destructive"
                                : "border-border",
                            )}
                          >
                            <SelectValue placeholder="Selecione uma copa..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">
                              {otherCups.length === 0
                                ? "Nenhuma outra copa criada"
                                : "Selecione uma copa..."}
                            </SelectItem>
                            {otherCups.map((refCup) => (
                              <SelectItem key={refCup.id} value={refCup.id}>
                                {refCup.name.trim() || "Copa sem nome"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {rule.sourceType === "league_positions" && (
                      <div className="flex flex-col gap-1.5">
                        <Label
                          htmlFor={`${rule.id}-pos-from`}
                          className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                        >
                          A Partir da Posição
                        </Label>
                        <NumberStepper
                          id={`${rule.id}-pos-from`}
                          label="Posição inicial"
                          value={rule.positionFrom}
                          onChange={(positionFrom) => {
                            const nextMaxSlots = Math.max(
                              1,
                              maxLeagueSlots - positionFrom + 1,
                            );
                            onUpdateRule(rule.id, {
                              positionFrom,
                              slotsCount: Math.min(
                                rule.slotsCount,
                                nextMaxSlots,
                              ),
                            });
                          }}
                          min={1}
                          max={maxLeagueSlots}
                          suffix="º"
                          tone="secondary"
                        />
                      </div>
                    )}

                    {(rule.sourceType === "league_positions" ||
                      rule.sourceType === "manual_invite" ||
                      rule.sourceType === "cup_champion") && (
                      <div className="flex flex-col gap-1.5">
                        <Label
                          htmlFor={`${rule.id}-slots`}
                          className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                        >
                          {rule.sourceType === "cup_champion"
                            ? "Vagas (1 = Campeão, 2 = Finalistas)"
                            : "Quantos Classificados"}
                        </Label>
                        <NumberStepper
                          id={`${rule.id}-slots`}
                          label="Quantidade de classificados"
                          value={rule.slotsCount}
                          onChange={(slotsCount) =>
                            onUpdateRule(rule.id, { slotsCount })
                          }
                          min={1}
                          max={
                            rule.sourceType === "cup_champion"
                              ? 2
                              : rule.sourceType === "league_positions"
                                ? maxSlotsFromPosition
                                : cup.totalSlots
                          }
                          tone="secondary"
                        />
                      </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor={`${rule.id}-entry-stage`}
                        className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                      >
                        Fase de Entrada
                      </Label>
                      <Select
                        value={rule.entryStage}
                        onValueChange={(val) =>
                          onUpdateRule(rule.id, {
                            entryStage: val as CupEntryStage,
                          })
                        }
                      >
                        <SelectTrigger
                          id={`${rule.id}-entry-stage`}
                          className="h-10 bg-background border-border text-foreground"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="initial">Fase Inicial</SelectItem>
                          <SelectItem value="knockout_bye">
                            Pré-classificado (Mata-mata)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="pl-2 pt-2 border-t border-border/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      {rule.sourceType === "league_positions" &&
                        (selectedLeague
                          ? rule.slotsCount === 1
                            ? `Classifica o ${rule.positionFrom}º colocado da ${selectedLeague.name.trim() || `${selectedLeague.divisionLevel}ª Divisão`}`
                            : `Classifica do ${formatPositionRange(rule.positionFrom, positionEnd)} da ${selectedLeague.name.trim() || `${selectedLeague.divisionLevel}ª Divisão`}`
                          : "Selecione a liga de origem para contabilizar as vagas")}
                      {rule.sourceType === "league_all" &&
                        (selectedLeague
                          ? `Inclui todos os ${entry?.rawSlots ?? 0} clubes da ${selectedLeague.name.trim() || `${selectedLeague.divisionLevel}ª Divisão`}`
                          : "Selecione a liga de origem para contabilizar as vagas")}
                      {rule.sourceType === "cup_champion" &&
                        (selectedCup
                          ? `${(entry?.rawSlots ?? 1) > 1 ? "Campeão e Vice" : "Campeão"} da ${selectedCup.name.trim() || "Copa sem nome"}`
                          : "Selecione a copa de origem para contabilizar as vagas")}
                      {rule.sourceType === "all_federation" &&
                        `Inclui todos os ${entry?.rawSlots ?? 0} clubes ativos em todas as divisões`}
                      {rule.sourceType === "manual_invite" &&
                        `${effectiveSlots} clube(s) definido(s) manualmente pelo organizador`}
                    </span>

                    <span className="font-mono text-[10px] uppercase tracking-widest text-secondary font-bold">
                      → {ENTRY_STAGE_LABELS[rule.entryStage]}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {hasPointsStage && (
        <TiebreakersSortableSection
          accent="secondary"
          title="Critérios de Desempate (Fase Classificatória)"
          description="Ordem de desempate aplicada na tabela de grupos ou pontos corridos antes do mata-mata."
          tiebreakers={cup.tiebreakers}
          onChange={(tiebreakers) => onUpdateCup({ tiebreakers })}
        />
      )}
    </div>
  );
}
