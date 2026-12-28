"use client";

import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Info,
  Network,
  PlusCircle,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import {
  MAX_QUALIFICATION_RULES_PER_CUP,
  MISSING_ORIGIN_CONTINGENCIES,
} from "@repo/contracts";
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
  evaluateCupMissingOrigins,
  formatPositionRange,
} from "../competition-validation";
import {
  MISSING_ORIGIN_CONTINGENCY_LABELS,
  type CupConfig,
  type CupEntryStage,
  type CupQualificationRule,
  type CupQualificationSourceType,
  type LeagueConfig,
} from "../types";
import { CupRelationsModal } from "../cup-relations-modal";
import { NumberStepper } from "../../../_shared/number-stepper";
import { SectionCard } from "../../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../../_shared/selectable-option-card";
import { TiebreakersSortableSection } from "./tiebreakers-sortable-section";

interface CupQualificationTabProps {
  cup: CupConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  totalFederationClubs: number;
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
  totalFederationClubs,
  onUpdateCup,
  onAddRule,
  onUpdateRule,
  onChangeRuleSourceType,
  onRemoveRule,
}: CupQualificationTabProps) {
  const otherCups = allCups.filter((item) => item.id !== cup.id);
  const summary = computeCupQualificationSummary(cup, allLeagues, allCups);
  const missingOriginsEval = evaluateCupMissingOrigins(
    cup,
    allLeagues,
    allCups,
  );
  const hasPointsStage =
    cup.cupFormat === "groups_knockout" || cup.cupFormat === "league_knockout";
  const allowsKnockoutBye = hasPointsStage;

  const hasAllFederationRule = cup.qualificationRules.some(
    (rule) => rule.sourceType === "all_federation",
  );
  const hasReachedMaxRules =
    cup.qualificationRules.length >= MAX_QUALIFICATION_RULES_PER_CUP;
  const hasMultipleOriginRules = cup.qualificationRules.length > 1;
  const hasCupAndLeagueMix =
    cup.qualificationRules.some((r) => r.sourceType === "cup_champion") &&
    cup.qualificationRules.some(
      (r) =>
        r.sourceType === "league_positions" || r.sourceType === "league_all",
    );

  const hasErrors =
    summary.overflowSlots > 0 ||
    summary.remainingSlots > 0 ||
    summary.hasMissingSource ||
    summary.hasPositionOverflow ||
    summary.hasDuplicateLeaguePositions ||
    summary.hasInvalidAllFederationCombination ||
    summary.hasInvalidByeInDirectKnockout;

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
        description="Todas as vagas da copa precisam ter origem explícita (100% preenchidas)."
        icon={<Users className="w-4 h-4" />}
        accent="secondary"
        badge={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <CupRelationsModal
              cup={cup}
              allLeagues={allLeagues}
              allCups={allCups}
              totalFederationClubs={totalFederationClubs}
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
                        aria-label={`${entry.sourceName}: ${entry.slots} ${entry.slots === 1 ? "vaga única" : "vagas únicas"} (${entry.detail})`}
                        style={{
                          width: `${flexPercent}%`,
                          backgroundColor: entry.color,
                        }}
                        className="h-full rounded-[2px] transition-all motion-reduce:transition-none duration-300 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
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
                      aria-label={`Vagas sem origem: ${summary.remainingSlots} vaga(s) pendente(s)`}
                      style={{ width: `${remainingPercent}%` }}
                      className="h-full rounded-[2px] bg-destructive/15 hover:bg-destructive/25 border border-dashed border-destructive/40 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      {remainingPercent >= 10 && (
                        <span
                          aria-hidden="true"
                          className="text-[10px] font-mono font-bold text-destructive tabular-nums"
                        >
                          -{summary.remainingSlots}
                        </span>
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent
                    sideOffset={12}
                    className="flex flex-col gap-1.5 p-3 max-w-64 bg-popover border border-border shadow-xl"
                  >
                    <span className="font-heading font-bold text-xs text-destructive">
                      Vagas Sem Origem (Obrigatório)
                    </span>
                    <p className="text-xs text-muted-foreground">
                      Faltam preencher {summary.remainingSlots} de{" "}
                      {cup.totalSlots} vagas. Adicione origens ou use &ldquo;Convite
                      / Vaga Livre&rdquo;.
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
                  style={{
                    backgroundColor:
                      entry.slots === 0 && entry.duplicateSlots > 0
                        ? "var(--destructive)"
                        : entry.color,
                  }}
                />
                <span
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-widest tabular-nums",
                    entry.slots === 0 && entry.duplicateSlots > 0
                      ? "text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {entry.sourceName} ({entry.slots}
                  {entry.slots === 0 && entry.duplicateSlots > 0
                    ? " — 100% sobreposta"
                    : ` — ${entry.detail}`}
                  )
                </span>
              </div>
            ))}

            {summary.remainingSlots > 0 && (
              <div className="flex items-center gap-2">
                <div
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded bg-destructive/20 border border-destructive/60"
                />
                <span className="text-[10px] font-bold text-destructive uppercase tracking-widest tabular-nums">
                  Sem origem ({summary.remainingSlots}{" "}
                  {summary.remainingSlots === 1 ? "vaga" : "vagas"})
                </span>
              </div>
            )}

            {summary.totalDuplicateSlots > 0 && (
              <span
                role="alert"
                className="text-[10px] font-bold text-destructive uppercase tracking-widest tabular-nums"
              >
                Sobreposição: {summary.totalDuplicateSlots} vaga(s) repetida(s)
              </span>
            )}

            {summary.overflowSlots > 0 && (
              <span
                role="alert"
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
        description="A ordem das regras abaixo define a prioridade de cabeças de chave (pré-classificados) e o desempate de vagas duplicadas."
        icon={<GitBranch className="w-4 h-4" />}
        accent="secondary"
        badge={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={hasAllFederationRule || hasReachedMaxRules}
            title={
              hasAllFederationRule
                ? '"Todos os Clubes da Federação" já cobre 100% dos clubes.'
                : hasReachedMaxRules
                  ? `Limite máximo de ${MAX_QUALIFICATION_RULES_PER_CUP} regras por copa atingido.`
                  : undefined
            }
            onClick={onAddRule}
            className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed"
          >
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            {hasReachedMaxRules
              ? `Limite de ${MAX_QUALIFICATION_RULES_PER_CUP} origens`
              : "Adicionar Origem"}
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

              const hasOtherRules = cup.qualificationRules.length > 1;
              const maxManualSlots = Math.max(
                1,
                Math.min(cup.totalSlots, totalFederationClubs),
              );

              const hasRuleError =
                Boolean(entry?.hasMissingSource) ||
                Boolean(entry?.hasPositionOverflow) ||
                duplicateSlots > 0 ||
                (rule.sourceType === "all_federation" &&
                  summary.hasInvalidAllFederationCombination);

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
                          className="h-10 bg-background border-border text-foreground cursor-pointer"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(
                            Object.keys(
                              SOURCE_TYPE_LABELS,
                            ) as CupQualificationSourceType[]
                          ).map((type) => {
                            const disableAllFed =
                              type === "all_federation" && hasOtherRules;
                            return (
                              <SelectItem
                                key={type}
                                value={type}
                                disabled={disableAllFed}
                              >
                                {SOURCE_TYPE_LABELS[type]}
                                {disableAllFed ? " (requer regra única)" : ""}
                              </SelectItem>
                            );
                          })}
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
                              positionFrom:
                                rule.sourceType === "league_positions"
                                  ? nextPos
                                  : 1,
                              slotsCount:
                                rule.sourceType === "league_all"
                                  ? nextMax
                                  : nextSlots,
                            });
                          }}
                        >
                          <SelectTrigger
                            id={`${rule.id}-source-league`}
                            aria-invalid={Boolean(entry?.hasMissingSource)}
                            className={cn(
                              "h-10 bg-background text-foreground cursor-pointer",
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
                            aria-invalid={Boolean(entry?.hasMissingSource)}
                            className={cn(
                              "h-10 bg-background text-foreground cursor-pointer",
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
                                : maxManualSlots
                          }
                          tone="secondary"
                        />
                      </div>
                    )}

                    {/* Regra: CMP-QLF-01 (A06-04) — knockout_bye somente em copas de 2 fases */}
                    {allowsKnockoutBye ? (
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
                            className="h-10 bg-background border-border text-foreground cursor-pointer"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="initial">
                              Fase Inicial (1ª Fase)
                            </SelectItem>
                            <SelectItem value="knockout_bye">
                              Pré-classificado no Mata-mata
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                          Fase de Entrada
                        </span>
                        <div className="h-10 px-3 rounded-md border border-border/50 bg-background/50 flex items-center text-xs text-muted-foreground">
                          Fase Inicial (Mata-mata Direto)
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pl-2 pt-2 border-t border-border/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      {rule.sourceType === "league_positions" &&
                        (selectedLeague
                          ? rule.slotsCount === 1
                            ? `Classifica o ${rule.positionFrom}º colocado da tabela final da ${selectedLeague.name.trim() || `${selectedLeague.divisionLevel}ª Divisão`}`
                            : `Classifica do ${formatPositionRange(rule.positionFrom, positionEnd)} da tabela final da ${selectedLeague.name.trim() || `${selectedLeague.divisionLevel}ª Divisão`}`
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
                        `${effectiveSlots} clube(s) definidos pelo organizador no painel da copa em Classificação & Copas (/standings)`}
                    </span>

                    <span className="font-mono text-[10px] uppercase tracking-widest text-secondary font-bold">
                      →{" "}
                      {
                        ENTRY_STAGE_LABELS[
                          allowsKnockoutBye ? rule.entryStage : "initial"
                        ]
                      }
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {(hasCupAndLeagueMix || hasMultipleOriginRules) && (
          <div className="flex items-start gap-2.5 rounded-md border border-secondary/30 bg-secondary/5 px-3.5 py-2.5 text-xs text-muted-foreground">
            <Info
              aria-hidden="true"
              className="w-4 h-4 text-secondary shrink-0 mt-0.5"
            />
            <span>
              <strong className="text-foreground">
                Vaga Duplicada Multi-Via:
              </strong>{" "}
              se um clube se classificar por duas vias simultâneas, ele ocupa a
              entrada mais avançada (Pré-classificado no Mata-mata prevalece
              sobre a Fase Inicial) e a vaga redundante escorrega
              automaticamente para a próxima posição elegível da liga (ou
              vice-campeão da liga em caso de dobradinha na Supercopa).
            </span>
          </div>
        )}
      </SectionCard>

      {/* Regra: CMP-QLF-02 (A06-01) — Contingência condicional na Temporada 1 / Expansão */}
      {missingOriginsEval.hasPendingOrigins && (
        <SectionCard
          title="Edição Sem Resultado Prévio (T1 / Expansão)"
          description="Uma ou mais origens desta copa ainda não terão classificação encerrada quando ela iniciar na Temporada 1. Escolha a contingência aplicada à edição inaugural:"
          icon={<ShieldAlert className="w-4 h-4" />}
          accent="secondary"
        >
          <ul className="list-disc pl-5 space-y-1 text-xs text-quaternary">
            {missingOriginsEval.pendingReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>

          <SelectableOptionGroup
            id={`${cup.id}-missing-origin-contingency-label`}
            label="Política de Contingência da Copa"
            accent="secondary"
            gridClassName="grid-cols-1 md:grid-cols-3 gap-2.5"
          >
            {MISSING_ORIGIN_CONTINGENCIES.map((option) => {
              const meta = MISSING_ORIGIN_CONTINGENCY_LABELS[option];
              return (
                <SelectableOptionCard
                  key={option}
                  compact
                  accent="secondary"
                  selected={cup.missingOriginContingency === option}
                  onSelect={() =>
                    onUpdateCup({ missingOriginContingency: option })
                  }
                  title={meta.title}
                  description={meta.description}
                />
              );
            })}
          </SelectableOptionGroup>

          {missingOriginsEval.inheritedSkipFromCupIds.length > 0 && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-quaternary/40 bg-quaternary/10 px-3 py-2 text-xs text-quaternary"
            >
              <AlertTriangle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Atenção: uma copa de origem está configurada como{" "}
                <strong>Pular Edição</strong> na Temporada 1. Caso deseje pular
                esta edição em cascata, selecione <strong>Pular Edição</strong>{" "}
                acima.
              </span>
            </div>
          )}
        </SectionCard>
      )}

      {hasPointsStage && (
        <TiebreakersSortableSection
          accent="secondary"
          title="Critérios de Desempate (Fase Classificatória)"
          description='Ordem de desempate aplicada na fase de grupos ou pontos corridos. "Sorteio" permanece fixo por último.'
          tiebreakers={cup.tiebreakers}
          onChange={(tiebreakers) => onUpdateCup({ tiebreakers })}
        />
      )}
    </div>
  );
}
