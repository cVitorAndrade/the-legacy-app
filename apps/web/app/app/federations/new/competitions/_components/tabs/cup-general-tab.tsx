"use client";

import {
  ArrowLeftRight,
  ArrowRight,
  Flag,
  Info,
  LayoutGrid,
  ListOrdered,
  Medal,
  Scale,
  Shuffle,
  SlidersHorizontal,
  Swords,
  Trophy,
} from "lucide-react";
import {
  COMPETITION_ACRONYM_MAX_LENGTH,
  COMPETITION_ACRONYM_MIN_LENGTH,
  COMPETITION_NAME_MAX_LENGTH,
  COMPETITION_NAME_MIN_LENGTH,
  MAX_CLUBS,
  MIN_CLUBS,
  POINTS_KNOCKOUT_MIN_CLUBS,
  getEffectiveCupKnockoutSlots,
} from "@repo/contracts";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import {
  calculateKnockoutPhases,
  computeCupQualificationSummary,
} from "../competition-validation";
import {
  CUP_CATEGORY_LABELS,
  CUP_SLOT_PRESETS,
  type BracketSeedingMode,
  type CupCategory,
  type CupConfig,
  type KnockoutLegs,
  type KnockoutTiebreak,
  type LeagueConfig,
} from "../types";
import { CompetitionColorPicker } from "../shared/competition-color-picker";
import { NumberStepper } from "../../../_shared/number-stepper";
import { PointsScoringFields } from "../shared/points-scoring-fields";
import { RemoveCompetitionDialog } from "../shared/remove-competition-dialog";
import { SectionCard } from "../../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../../_shared/toggle-setting-row";

interface CupGeneralTabProps {
  cup: CupConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  totalFederationClubs: number;
  impactedByRemoval: readonly string[];
  onUpdate: (patch: Partial<CupConfig>) => void;
  onRemove: () => void;
}

const BASE_LEAGUE_STAGE_QUALIFIER_OPTIONS = [2, 4, 8, 16, 32, 64] as const;

const SEEDING_OPTIONS: {
  value: BracketSeedingMode;
  label: string;
  description: string;
}[] = [
  {
    value: "seeded_ranking",
    label: "Potes por Campanha / Ranking",
    description:
      "Cabeças de chave ordenados por mérito (byes pela ordem das regras + campanha da 1ª fase; melhor campanha decide em casa).",
  },
  {
    value: "fixed_bracket",
    label: "Chave Fixa (1º × Último)",
    description:
      "Cruzamento olímpico fixo entre o melhor e o pior seed no chaveamento eliminatório.",
  },
  {
    value: "random",
    label: "Sorteio Livre",
    description:
      "Todos os clubes classificados entram no mesmo pote com confrontos aleatórios.",
  },
];

export function CupGeneralTab({
  cup,
  allLeagues,
  allCups,
  totalFederationClubs,
  impactedByRemoval,
  onUpdate,
  onRemove,
}: CupGeneralTabProps) {
  const trimmedNameLength = cup.name.trim().length;
  const trimmedAcronymLength = cup.acronym.trim().length;
  const isNameInvalid =
    trimmedNameLength < COMPETITION_NAME_MIN_LENGTH ||
    trimmedNameLength > COMPETITION_NAME_MAX_LENGTH;
  const isAcronymInvalid =
    trimmedAcronymLength < COMPETITION_ACRONYM_MIN_LENGTH ||
    trimmedAcronymLength > COMPETITION_ACRONYM_MAX_LENGTH;

  const maxAllowedSlots = Math.min(
    MAX_CLUBS,
    Math.max(MIN_CLUBS, totalFederationClubs),
  );

  const summary = computeCupQualificationSummary(cup, allLeagues, allCups);
  const byeStageSlots = summary.byeStageSlots;
  const initialStageSlots =
    summary.allocatedSlots === cup.totalSlots && summary.initialStageSlots > 0
      ? summary.initialStageSlots
      : Math.max(0, cup.totalSlots - byeStageSlots);

  const canUseTwoStageFormat = cup.totalSlots >= POINTS_KNOCKOUT_MIN_CLUBS;
  const knockoutPhases = calculateKnockoutPhases(cup.totalSlots);
  const maxGroups = Math.max(2, Math.floor(Math.max(4, initialStageSlots) / 2));
  const clubsPerGroup = Math.floor(
    initialStageSlots / Math.max(1, cup.groupsCount),
  );
  const groupKnockoutQualifiers =
    cup.groupsCount * cup.advancePerGroup + byeStageSlots;
  const allGroupsAdvance =
    cup.cupFormat === "groups_knockout" &&
    clubsPerGroup >= 2 &&
    cup.advancePerGroup === clubsPerGroup;
  const allLeagueAdvance =
    cup.cupFormat === "league_knockout" &&
    initialStageSlots >= POINTS_KNOCKOUT_MIN_CLUBS &&
    cup.leagueStageQualifiers === initialStageSlots;

  const effectiveKnockoutSlots = getEffectiveCupKnockoutSlots({
    cupFormat: cup.cupFormat,
    totalSlots: cup.totalSlots,
    groupsCount: cup.groupsCount,
    advancePerGroup: cup.advancePerGroup,
    leagueStageQualifiers: cup.leagueStageQualifiers,
    byeSlots: byeStageSlots,
  });

  // Regra: CMP-FMT-01 (A06-05) — quando só existe a Grande Final (<= 2 clubes), oculta knockoutLegs/seedingMode/thirdPlaceMatch
  const isFinalOnly = effectiveKnockoutSlots <= 2;
  const hasSemifinals = effectiveKnockoutSlots >= 4;
  const hasTwoLeggedMatch = isFinalOnly
    ? cup.finalLegs === "two_legs"
    : cup.knockoutLegs === "two_legs" || cup.finalLegs === "two_legs";

  const availableSlotPresets = CUP_SLOT_PRESETS.filter(
    (preset) => preset <= maxAllowedSlots,
  );
  const showAllClubsPreset =
    maxAllowedSlots >= MIN_CLUBS &&
    !(availableSlotPresets as readonly number[]).includes(maxAllowedSlots);

  const availableLeagueStageQualifiers = Array.from(
    new Set([
      ...BASE_LEAGUE_STAGE_QUALIFIER_OPTIONS.filter(
        (opt) => opt <= Math.max(2, initialStageSlots),
      ),
      ...(initialStageSlots >= POINTS_KNOCKOUT_MIN_CLUBS
        ? [initialStageSlots]
        : []),
    ]),
  ).sort((a, b) => a - b);

  const handleTotalSlotsChange = (totalSlots: number) => {
    const clamped = Math.min(maxAllowedSlots, Math.max(MIN_CLUBS, totalSlots));
    const nextInitial = Math.max(2, clamped - byeStageSlots);
    const nextMaxGroups = Math.max(2, Math.floor(nextInitial / 2));
    const nextGroupsCount = Math.min(cup.groupsCount, nextMaxGroups);
    const nextClubsPerGroup = Math.max(
      1,
      Math.floor(nextInitial / nextGroupsCount),
    );
    const maxSafeAdvance =
      nextClubsPerGroup === 2 ? 1 : Math.max(1, nextClubsPerGroup);
    const nextAdvancePerGroup = Math.min(cup.advancePerGroup, maxSafeAdvance);
    const nextLeagueQualifiers = Math.min(
      cup.leagueStageQualifiers,
      nextInitial,
    );

    onUpdate({
      totalSlots: clamped,
      cupFormat:
        clamped < POINTS_KNOCKOUT_MIN_CLUBS ? "knockout" : cup.cupFormat,
      groupsCount: nextGroupsCount,
      advancePerGroup: nextAdvancePerGroup,
      leagueStageQualifiers: Math.max(2, nextLeagueQualifiers),
    });
  };

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <SectionCard
        title="Identidade da Copa"
        description="Configure o nome, sigla, categoria, capacidade de clubes (2 até o total da federação) e cor de destaque."
        icon={<SlidersHorizontal className="w-4 h-4" />}
        accent="secondary"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${cup.id}-name`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Nome da Copa
            </Label>
            <Input
              id={`${cup.id}-name`}
              value={cup.name}
              maxLength={COMPETITION_NAME_MAX_LENGTH}
              onChange={(e) => onUpdate({ name: e.target.value })}
              placeholder="Ex.: Copa Nacional"
              aria-invalid={isNameInvalid}
              aria-describedby={
                isNameInvalid ? `${cup.id}-name-error` : undefined
              }
              className={cn(
                "bg-card h-10",
                isNameInvalid &&
                  "border-destructive focus-visible:ring-destructive",
              )}
            />
            {isNameInvalid && (
              <p
                id={`${cup.id}-name-error`}
                role="alert"
                className="text-[11px] font-medium text-destructive"
              >
                Informe de {COMPETITION_NAME_MIN_LENGTH} a{" "}
                {COMPETITION_NAME_MAX_LENGTH} caracteres.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${cup.id}-acronym`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Sigla
            </Label>
            <Input
              id={`${cup.id}-acronym`}
              value={cup.acronym}
              maxLength={COMPETITION_ACRONYM_MAX_LENGTH}
              onChange={(e) =>
                onUpdate({ acronym: e.target.value.toUpperCase() })
              }
              placeholder="Ex.: CPN"
              aria-invalid={isAcronymInvalid}
              aria-describedby={
                isAcronymInvalid ? `${cup.id}-acronym-error` : undefined
              }
              className={cn(
                "bg-card h-10 uppercase font-mono tracking-wider",
                isAcronymInvalid &&
                  "border-destructive focus-visible:ring-destructive",
              )}
            />
            {isAcronymInvalid && (
              <p
                id={`${cup.id}-acronym-error`}
                role="alert"
                className="text-[11px] font-medium text-destructive"
              >
                Informe {COMPETITION_ACRONYM_MIN_LENGTH} a{" "}
                {COMPETITION_ACRONYM_MAX_LENGTH} caracteres.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${cup.id}-category`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Categoria
            </Label>
            <Select
              value={cup.category}
              onValueChange={(category) =>
                onUpdate({ category: category as CupCategory })
              }
            >
              <SelectTrigger
                id={`${cup.id}-category`}
                className="h-10 bg-card border-border text-foreground"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(CUP_CATEGORY_LABELS) as CupCategory[]).map(
                  (key) => (
                    <SelectItem key={key} value={key}>
                      {CUP_CATEGORY_LABELS[key]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${cup.id}-total-slots`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Total de Participantes (2 a {maxAllowedSlots} vagas)
            </Label>
            <NumberStepper
              id={`${cup.id}-total-slots`}
              label="Total de participantes da copa"
              value={cup.totalSlots}
              onChange={handleTotalSlotsChange}
              min={MIN_CLUBS}
              max={maxAllowedSlots}
              tone="secondary"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Atalhos de Chave
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {availableSlotPresets.map((preset) => {
                const isActive = cup.totalSlots === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleTotalSlotsChange(preset)}
                    className={cn(
                      "h-10 px-3 rounded-md border text-xs font-heading font-bold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "border-secondary bg-secondary/15 text-secondary"
                        : "border-border/60 bg-card/40 text-muted-foreground hover:text-foreground hover:border-border",
                    )}
                  >
                    {preset}
                  </button>
                );
              })}

              {showAllClubsPreset && (
                <button
                  type="button"
                  aria-pressed={cup.totalSlots === maxAllowedSlots}
                  onClick={() => handleTotalSlotsChange(maxAllowedSlots)}
                  className={cn(
                    "h-10 px-3 rounded-md border text-xs font-heading font-bold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    cup.totalSlots === maxAllowedSlots
                      ? "border-secondary bg-secondary/15 text-secondary"
                      : "border-border/60 bg-card/40 text-muted-foreground hover:text-foreground hover:border-border",
                  )}
                >
                  Todos ({maxAllowedSlots})
                </button>
              )}
            </div>
          </div>
        </div>

        <CompetitionColorPicker
          id={`${cup.id}-color`}
          label="Cor da Copa"
          value={cup.color}
          onChange={(color) => onUpdate({ color })}
        />
      </SectionCard>

      <SectionCard
        title="Formato da Competição"
        description="Escolha entre mata-mata direto, fase de grupos com mata-mata ou pontos corridos com mata-mata."
        icon={<Scale className="w-4 h-4" />}
        accent="secondary"
      >
        <SelectableOptionGroup
          id={`${cup.id}-cup-format-label`}
          label="Estrutura de Disputa"
          accent="secondary"
          gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
        >
          <SelectableOptionCard
            accent="secondary"
            selected={cup.cupFormat === "knockout"}
            onSelect={() => onUpdate({ cupFormat: "knockout" })}
            icon={<Swords className="w-5 h-5" />}
            title="Mata-mata Direto"
            description="Eliminação direta desde a primeira fase até a grande final (inclusive Supercopas de 2 clubes)."
            footerLabel="Chave"
            footerBadge={
              knockoutPhases === 1 ? "Final Direta" : `${knockoutPhases} fases`
            }
          />

          <SelectableOptionCard
            accent="secondary"
            selected={cup.cupFormat === "groups_knockout"}
            disabled={!canUseTwoStageFormat}
            lockedHint={
              !canUseTwoStageFormat
                ? "Exige ao menos 4 clubes participantes."
                : undefined
            }
            onSelect={() => onUpdate({ cupFormat: "groups_knockout" })}
            icon={<LayoutGrid className="w-5 h-5" />}
            title="Grupos + Mata-mata"
            description="Fase inicial em grupos de pontos corridos classificando os melhores para a fase eliminatória."
            footerLabel="Estrutura"
            footerBadge={`${cup.groupsCount} grupos`}
          />

          <SelectableOptionCard
            accent="secondary"
            selected={cup.cupFormat === "league_knockout"}
            disabled={!canUseTwoStageFormat}
            lockedHint={
              !canUseTwoStageFormat
                ? "Exige ao menos 4 clubes participantes."
                : undefined
            }
            onSelect={() => onUpdate({ cupFormat: "league_knockout" })}
            icon={<ListOrdered className="w-5 h-5" />}
            title="Pontos Corridos + Mata-mata"
            description="Fase classificatória em tabela única de pontos corridos seguida por mata-mata decisivo."
            footerLabel="Avançam"
            footerBadge={`Top ${cup.leagueStageQualifiers}`}
          />
        </SelectableOptionGroup>

        {cup.cupFormat === "groups_knockout" && (
          <div className="space-y-4 pl-4 border-l-2 border-secondary/35 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-secondary uppercase tracking-widest block">
                Configuração da Fase de Grupos
              </span>
              {byeStageSlots > 0 && (
                <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                  {initialStageSlots} na Fase de Grupos + {byeStageSlots} pré-classificados no mata-mata
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${cup.id}-groups-count`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Quantidade de Grupos
                </Label>
                <NumberStepper
                  id={`${cup.id}-groups-count`}
                  label="Quantidade de grupos"
                  value={cup.groupsCount}
                  onChange={(groupsCount) => {
                    const nextPerGroup = Math.max(
                      1,
                      Math.floor(initialStageSlots / Math.max(1, groupsCount)),
                    );
                    onUpdate({
                      groupsCount,
                      advancePerGroup: Math.min(
                        cup.advancePerGroup,
                        nextPerGroup,
                      ),
                    });
                  }}
                  min={2}
                  max={maxGroups}
                  tone="secondary"
                />
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Aprox. {clubsPerGroup} clube(s) por grupo (sobre{" "}
                  {initialStageSlots} na fase inicial)
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${cup.id}-advance-per-group`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Classificados por Grupo
                </Label>
                <NumberStepper
                  id={`${cup.id}-advance-per-group`}
                  label="Classificados por grupo"
                  value={cup.advancePerGroup}
                  onChange={(advancePerGroup) => onUpdate({ advancePerGroup })}
                  min={1}
                  max={Math.max(1, clubsPerGroup)}
                  tone="secondary"
                />
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {groupKnockoutQualifiers} clubes no mata-mata
                  {byeStageSlots > 0
                    ? ` (${cup.groupsCount * cup.advancePerGroup} dos grupos + ${byeStageSlots} byes)`
                    : ""}
                  {allGroupsAdvance ? " • Todos avançam (mérito obrigatório)" : ""}
                </p>
              </div>
            </div>

            <SelectableOptionGroup
              id={`${cup.id}-group-turns-label`}
              label="Turnos na Fase de Grupos"
              accent="secondary"
            >
              <SelectableOptionCard
                compact
                accent="secondary"
                selected={cup.groupStageMatchFormat === "single"}
                onSelect={() => onUpdate({ groupStageMatchFormat: "single" })}
                icon={<ArrowRight className="w-4 h-4" />}
                title="Turno Único"
                description="Cada equipe enfrenta os rivais do grupo uma única vez."
              />
              <SelectableOptionCard
                compact
                accent="secondary"
                selected={cup.groupStageMatchFormat === "round_trip"}
                onSelect={() =>
                  onUpdate({ groupStageMatchFormat: "round_trip" })
                }
                icon={<ArrowLeftRight className="w-4 h-4" />}
                title="Ida e Volta"
                description="Confrontos em turno e returno dentro de cada grupo."
              />
            </SelectableOptionGroup>

            <PointsScoringFields
              idPrefix={`${cup.id}-groups`}
              pointsWin={cup.pointsWin}
              pointsDraw={cup.pointsDraw}
              pointsLoss={cup.pointsLoss}
              onChange={(patch) => onUpdate(patch)}
            />
          </div>
        )}

        {cup.cupFormat === "league_knockout" && (
          <div className="space-y-4 pl-4 border-l-2 border-secondary/35 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-secondary uppercase tracking-widest block">
                Configuração da Fase de Pontos Corridos
              </span>
              {byeStageSlots > 0 && (
                <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                  {initialStageSlots} na Fase de Liga + {byeStageSlots} pré-classificados no mata-mata
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${cup.id}-league-qualifiers`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Classificados ao Mata-mata
                </Label>
                <Select
                  value={String(cup.leagueStageQualifiers)}
                  onValueChange={(val) =>
                    onUpdate({ leagueStageQualifiers: Number.parseInt(val, 10) })
                  }
                >
                  <SelectTrigger
                    id={`${cup.id}-league-qualifiers`}
                    className="h-10 bg-background border-secondary/40 text-foreground"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableLeagueStageQualifiers.map((count) => (
                      <SelectItem key={count} value={String(count)}>
                        Top {count} clubes avançam
                        {count === initialStageSlots ? " (todos)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {cup.leagueStageQualifiers + byeStageSlots} clubes no
                  mata-mata
                  {allLeagueAdvance
                    ? " • Todos avançam (chaveamento por campanha obrigatório)"
                    : ""}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${cup.id}-league-stage-turns`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Modelo de Turnos
                </Label>
                <Select
                  value={cup.groupStageMatchFormat}
                  onValueChange={(val) =>
                    onUpdate({
                      groupStageMatchFormat: val as "single" | "round_trip",
                    })
                  }
                >
                  <SelectTrigger
                    id={`${cup.id}-league-stage-turns`}
                    className="h-10 bg-background border-border text-foreground"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single">Turno Único (Ida)</SelectItem>
                    <SelectItem value="round_trip">
                      Turno e Returno (Ida e Volta)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <PointsScoringFields
              idPrefix={`${cup.id}-league`}
              pointsWin={cup.pointsWin}
              pointsDraw={cup.pointsDraw}
              pointsLoss={cup.pointsLoss}
              onChange={(patch) => onUpdate(patch)}
            />
          </div>
        )}
      </SectionCard>

      <SectionCard
        title={isFinalOnly ? "Regras da Grande Final" : "Regras do Mata-mata"}
        description={
          isFinalOnly
            ? "Com 2 finalistas, a disputa ocorre diretamente em jogo único ou ida e volta na Grande Final."
            : "Defina confrontos eliminatórios, final, critérios de desempate e método de chaveamento."
        }
        icon={<Trophy className="w-4 h-4" />}
        accent="secondary"
      >
        <div
          className={cn(
            "grid grid-cols-1 gap-4",
            isFinalOnly ? "md:grid-cols-2" : "md:grid-cols-3",
          )}
        >
          {!isFinalOnly && (
            <div className="flex flex-col gap-2">
              <Label
                htmlFor={`${cup.id}-knockout-legs`}
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Fases Eliminatórias
              </Label>
              <Select
                value={cup.knockoutLegs}
                onValueChange={(val) =>
                  onUpdate({ knockoutLegs: val as KnockoutLegs })
                }
              >
                <SelectTrigger
                  id={`${cup.id}-knockout-legs`}
                  className="h-10 bg-background border-secondary/40 text-foreground"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="two_legs">Ida e Volta</SelectItem>
                  <SelectItem value="single_leg">Jogo Único</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${cup.id}-final-legs`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Decisão da Final
            </Label>
            <Select
              value={cup.finalLegs}
              onValueChange={(val) =>
                onUpdate({ finalLegs: val as KnockoutLegs })
              }
            >
              <SelectTrigger
                id={`${cup.id}-final-legs`}
                className="h-10 bg-background border-border text-foreground"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="single_leg">Final Única</SelectItem>
                <SelectItem value="two_legs">Final em Ida e Volta</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${cup.id}-ko-tiebreak`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Desempate no Mata-mata
            </Label>
            <Select
              value={cup.knockoutTiebreak}
              onValueChange={(val) =>
                onUpdate({ knockoutTiebreak: val as KnockoutTiebreak })
              }
            >
              <SelectTrigger
                id={`${cup.id}-ko-tiebreak`}
                className="h-10 bg-background border-border text-foreground"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="extra_time_penalties">
                  Prorrogação + Pênaltis
                </SelectItem>
                <SelectItem value="penalties_direct">
                  Pênaltis Direto
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {!isFinalOnly && (
          <>
            <SelectableOptionGroup
              id={`${cup.id}-seeding-mode-label`}
              label="Chaveamento e Sorteio"
              labelIcon={<Shuffle className="w-3.5 h-3.5" />}
              accent="secondary"
              gridClassName="grid-cols-1 md:grid-cols-3 gap-2.5"
            >
              {SEEDING_OPTIONS.map((opt) => {
                const isDisabled =
                  (allGroupsAdvance && opt.value === "random") ||
                  (allLeagueAdvance && opt.value !== "seeded_ranking");

                const lockedHint = isDisabled
                  ? allLeagueAdvance
                    ? "Quando todos avançam da fase de liga, o chaveamento segue obrigatoriamente a campanha."
                    : "Quando todos avançam dos grupos, o sorteio livre fica bloqueado."
                  : undefined;

                return (
                  <SelectableOptionCard
                    key={opt.value}
                    compact
                    accent="secondary"
                    selected={cup.seedingMode === opt.value}
                    disabled={isDisabled}
                    lockedHint={lockedHint}
                    onSelect={() => onUpdate({ seedingMode: opt.value })}
                    title={opt.label}
                    description={opt.description}
                  />
                );
              })}
            </SelectableOptionGroup>

            <div className="flex items-start gap-2.5 rounded-md border border-border/50 bg-card/30 px-3 py-2 text-[11px] text-muted-foreground">
              <Info
                aria-hidden="true"
                className="w-3.5 h-3.5 text-secondary shrink-0 mt-0.5"
              />
              <span>
                Critério de cabeças de chave: pré-classificados no mata-mata
                ocupam os primeiros lugares seguindo a ordem das regras de
                classificação; classificados da 1ª fase seguem a campanha na
                tabela.
              </span>
            </div>
          </>
        )}

        {(hasTwoLeggedMatch || hasSemifinals) && (
          <div className="flex flex-col gap-3 pt-2 border-t border-border/40">
            {hasTwoLeggedMatch && (
              <ToggleSettingRow
                id={`${cup.id}-away-goals`}
                title="Regra de Gol Fora (Away Goals)"
                description="Gols marcados como visitante servem como critério de desempate nos confrontos de ida e volta."
                icon={<Flag className="size-5" />}
                accent="secondary"
                checked={cup.awayGoalsRule}
                onCheckedChange={(awayGoalsRule) => onUpdate({ awayGoalsRule })}
              />
            )}

            {hasSemifinals && (
              <ToggleSettingRow
                id={`${cup.id}-third-place`}
                title="Disputa de 3º Lugar"
                description="Os perdedores das semifinais disputam uma partida decisiva pelo terceiro lugar da copa."
                icon={<Medal className="size-5" />}
                accent="secondary"
                checked={cup.thirdPlaceMatch}
                onCheckedChange={(thirdPlaceMatch) =>
                  onUpdate({ thirdPlaceMatch })
                }
              />
            )}
          </div>
        )}
      </SectionCard>

      <RemoveCompetitionDialog
        triggerLabel="Remover esta copa"
        title={`Remover ${cup.name.trim() || "esta copa"}?`}
        description="As regras de classificação e o formato desta copa serão removidos da configuração da temporada."
        impactedItems={impactedByRemoval}
        onConfirm={onRemove}
      />
    </div>
  );
}
