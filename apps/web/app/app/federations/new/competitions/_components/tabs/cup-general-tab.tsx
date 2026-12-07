"use client";

import {
  ArrowLeftRight,
  ArrowRight,
  Flag,
  LayoutGrid,
  ListOrdered,
  Medal,
  Scale,
  Shuffle,
  SlidersHorizontal,
  Swords,
  Trophy,
} from "lucide-react";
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
import { calculateKnockoutPhases } from "../competition-validation";
import {
  CUP_CATEGORY_LABELS,
  CUP_SLOT_PRESETS,
  type BracketSeedingMode,
  type CupCategory,
  type CupConfig,
  type KnockoutLegs,
  type KnockoutTiebreak,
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
  onUpdate: (patch: Partial<CupConfig>) => void;
  onRemove: () => void;
}

const LEAGUE_STAGE_QUALIFIERS = [2, 4, 8, 16, 32] as const;

const SEEDING_OPTIONS: {
  value: BracketSeedingMode;
  label: string;
  description: string;
}[] = [
  {
    value: "seeded_ranking",
    label: "Potes por Divisão / Ranking",
    description:
      "Cabeças de chave separados por potes para evitar confrontos diretos logo no início.",
  },
  {
    value: "fixed_bracket",
    label: "Chave Fixa por Campanha",
    description:
      "Melhor classificado enfrenta o pior classificado (1º x último) no chaveamento.",
  },
  {
    value: "random",
    label: "Sorteio Livre",
    description:
      "Todos os clubes classificados entram no mesmo pote com confrontos totalmente aleatórios.",
  },
];

export function CupGeneralTab({ cup, onUpdate, onRemove }: CupGeneralTabProps) {
  const trimmedNameLength = cup.name.trim().length;
  const trimmedAcronymLength = cup.acronym.trim().length;
  const isNameInvalid = trimmedNameLength < 2 || trimmedNameLength > 60;
  const isAcronymInvalid =
    trimmedAcronymLength < 2 || trimmedAcronymLength > 10;

  const knockoutPhases = calculateKnockoutPhases(cup.totalSlots);
  const maxGroups = Math.max(2, Math.floor(cup.totalSlots / 2));
  const clubsPerGroup = Math.floor(
    cup.totalSlots / Math.max(1, cup.groupsCount),
  );
  const groupKnockoutQualifiers = cup.groupsCount * cup.advancePerGroup;
  const hasTwoLeggedMatch =
    cup.knockoutLegs === "two_legs" || cup.finalLegs === "two_legs";

  const handleTotalSlotsChange = (totalSlots: number) => {
    const nextMaxGroups = Math.max(2, Math.floor(totalSlots / 2));
    onUpdate({
      totalSlots,
      groupsCount: Math.min(cup.groupsCount, nextMaxGroups),
    });
  };

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <SectionCard
        title="Identidade da Copa"
        description="Configure o nome, sigla, categoria, capacidade de clubes e cor de destaque do torneio."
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
              maxLength={60}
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
                Informe de 2 a 60 caracteres.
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
              maxLength={10}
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
                Informe 2 a 10 caracteres.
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
              Total de Participantes (Vagas)
            </Label>
            <NumberStepper
              id={`${cup.id}-total-slots`}
              label="Total de participantes da copa"
              value={cup.totalSlots}
              onChange={handleTotalSlotsChange}
              min={2}
              max={64}
              tone="secondary"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Atalhos de Chave
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {CUP_SLOT_PRESETS.map((preset) => {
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
            description="Eliminação direta desde a primeira rodada até a grande final, no estilo Copa Nacional."
            footerLabel="Chave"
            footerBadge={`${knockoutPhases} fases`}
          />

          <SelectableOptionCard
            accent="secondary"
            selected={cup.cupFormat === "groups_knockout"}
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
            <span className="text-[10px] font-bold text-secondary uppercase tracking-widest block">
              Configuração da Fase de Grupos
            </span>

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
                  onChange={(groupsCount) => onUpdate({ groupsCount })}
                  min={2}
                  max={maxGroups}
                  tone="secondary"
                />
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Aprox. {clubsPerGroup} clube(s) por grupo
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
                  max={Math.max(1, clubsPerGroup - 1)}
                  tone="secondary"
                />
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {groupKnockoutQualifiers} clubes avançam ao mata-mata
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
            <span className="text-[10px] font-bold text-secondary uppercase tracking-widest block">
              Configuração da Fase de Pontos Corridos
            </span>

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
                    {LEAGUE_STAGE_QUALIFIERS.map((count) => (
                      <SelectItem key={count} value={String(count)}>
                        Top {count} clubes avançam
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
        title="Regras do Mata-mata"
        description="Defina confrontos eliminatórios, final, critérios de desempate e método de chaveamento."
        icon={<Trophy className="w-4 h-4" />}
        accent="secondary"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

        <SelectableOptionGroup
          id={`${cup.id}-seeding-mode-label`}
          label="Chaveamento e Sorteio"
          labelIcon={<Shuffle className="w-3.5 h-3.5" />}
          accent="secondary"
          gridClassName="grid-cols-1 md:grid-cols-3 gap-2.5"
        >
          {SEEDING_OPTIONS.map((opt) => (
            <SelectableOptionCard
              key={opt.value}
              compact
              accent="secondary"
              selected={cup.seedingMode === opt.value}
              onSelect={() => onUpdate({ seedingMode: opt.value })}
              title={opt.label}
              description={opt.description}
            />
          ))}
        </SelectableOptionGroup>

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
        </div>
      </SectionCard>

      <RemoveCompetitionDialog
        triggerLabel="Remover esta copa"
        title={`Remover ${cup.name.trim() || "esta copa"}?`}
        description="As regras de classificação e o formato desta copa serão removidos da configuração da temporada."
        onConfirm={onRemove}
      />
    </div>
  );
}
