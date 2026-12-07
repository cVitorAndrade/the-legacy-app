"use client";

import {
  ArrowLeftRight,
  ArrowRight,
  CalendarDays,
  Cpu,
  ListOrdered,
  Scale,
  SlidersHorizontal,
  Swords,
  ToggleLeft,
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
import { calculateTotalRounds } from "../competition-validation";
import type { KnockoutLegs, LeagueConfig } from "../types";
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

interface LeagueGeneralTabProps {
  league: LeagueConfig;
  canRemove: boolean;
  onUpdate: (patch: Partial<LeagueConfig>) => void;
  onRemove: () => void;
}

const PLAYOFF_QUALIFIER_OPTIONS = [2, 4, 8, 16] as const;

export function LeagueGeneralTab({
  league,
  canRemove,
  onUpdate,
  onRemove,
}: LeagueGeneralTabProps) {
  const singleRounds = calculateTotalRounds(league.clubsCount, "single");
  const roundTripRounds = calculateTotalRounds(league.clubsCount, "round_trip");
  const activeRounds =
    league.format === "round_trip" ? roundTripRounds : singleRounds;
  const isOddClubs = league.clubsCount % 2 !== 0;

  const trimmedNameLength = league.name.trim().length;
  const trimmedAcronymLength = league.acronym.trim().length;
  const isNameInvalid = trimmedNameLength < 2 || trimmedNameLength > 60;
  const isAcronymInvalid =
    trimmedAcronymLength < 2 || trimmedAcronymLength > 10;

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <SectionCard
        title="Identidade"
        description="Defina o nome oficial, sigla, volume de clubes e cor de destaque desta divisão."
        icon={<SlidersHorizontal className="w-4 h-4" />}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${league.id}-name`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Nome da Liga
            </Label>
            <Input
              id={`${league.id}-name`}
              value={league.name}
              maxLength={60}
              onChange={(e) => onUpdate({ name: e.target.value })}
              placeholder="Ex.: Série A Elite"
              aria-invalid={isNameInvalid}
              aria-describedby={
                isNameInvalid ? `${league.id}-name-error` : undefined
              }
              className={cn(
                "bg-card h-10",
                isNameInvalid &&
                  "border-destructive focus-visible:ring-destructive",
              )}
            />
            {isNameInvalid && (
              <p
                id={`${league.id}-name-error`}
                role="alert"
                className="text-[11px] font-medium text-destructive"
              >
                Informe de 2 a 60 caracteres para o nome da liga.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${league.id}-acronym`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Sigla da Liga
            </Label>
            <Input
              id={`${league.id}-acronym`}
              value={league.acronym}
              maxLength={10}
              onChange={(e) =>
                onUpdate({ acronym: e.target.value.toUpperCase() })
              }
              placeholder="Ex.: SAE"
              aria-invalid={isAcronymInvalid}
              aria-describedby={
                isAcronymInvalid ? `${league.id}-acronym-error` : undefined
              }
              className={cn(
                "bg-card h-10 uppercase font-mono tracking-wider",
                isAcronymInvalid &&
                  "border-destructive focus-visible:ring-destructive",
              )}
            />
            {isAcronymInvalid && (
              <p
                id={`${league.id}-acronym-error`}
                role="alert"
                className="text-[11px] font-medium text-destructive"
              >
                Informe uma sigla com 2 a 10 caracteres.
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`${league.id}-clubs-count`}
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Quantidade de Clubes Participantes
            </Label>
            <NumberStepper
              id={`${league.id}-clubs-count`}
              label="Quantidade de clubes"
              value={league.clubsCount}
              onChange={(clubsCount) => onUpdate({ clubsCount })}
              min={4}
              max={32}
              tone="primary"
            />
          </div>

          <div className="flex items-center justify-between gap-3 h-10 px-3.5 rounded-md border border-border/50 bg-card/50">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Total Previsto
            </span>
            <div className="flex items-center gap-2">
              <span className="font-heading text-xs font-bold text-foreground tabular-nums">
                {activeRounds} rodadas
                {league.leagueFormat === "points_knockout" && " + mata-mata"}
              </span>
              {isOddClubs && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-quaternary/15 text-quaternary border border-quaternary/30">
                  1 folga/rodada
                </span>
              )}
            </div>
          </div>
        </div>

        <CompetitionColorPicker
          id={`${league.id}-color`}
          label="Cor da Liga"
          value={league.color}
          onChange={(color) => onUpdate({ color })}
        />
      </SectionCard>

      <SectionCard
        title="Formato de Disputa"
        description="Escolha o sistema competitivo da liga, turnos, pontuação e geração do calendário."
        icon={<Scale className="w-4 h-4" />}
      >
        <SelectableOptionGroup
          id={`${league.id}-league-format-label`}
          label="Sistema da Liga"
        >
          <SelectableOptionCard
            selected={league.leagueFormat === "points"}
            onSelect={() => onUpdate({ leagueFormat: "points" })}
            icon={<ListOrdered className="w-5 h-5" />}
            title="Pontos Corridos"
            description="Tabela única de regularidade. O clube com maior pontuação ao término das rodadas conquista o título."
            footerLabel="Decisão"
            footerBadge="Tabela Geral"
          />

          <SelectableOptionCard
            selected={league.leagueFormat === "points_knockout"}
            onSelect={() => onUpdate({ leagueFormat: "points_knockout" })}
            icon={<Swords className="w-5 h-5" />}
            title="Pontos Corridos + Mata-mata"
            description="Fase classificatória em pontos corridos seguida por mata-mata eliminatório entre os melhores colocados."
            footerLabel="Decisão"
            footerBadge={`Top ${league.playoffQualifiers} no Mata-mata`}
          />
        </SelectableOptionGroup>

        {league.leagueFormat === "points_knockout" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pl-4 border-l-2 border-primary/30 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-col gap-2">
              <Label
                htmlFor={`${league.id}-playoff-qualifiers`}
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Classificados ao Mata-mata
              </Label>
              <Select
                value={String(league.playoffQualifiers)}
                onValueChange={(val) =>
                  onUpdate({ playoffQualifiers: Number.parseInt(val, 10) })
                }
              >
                <SelectTrigger
                  id={`${league.id}-playoff-qualifiers`}
                  className="h-10 bg-background border-primary/40 text-foreground"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLAYOFF_QUALIFIER_OPTIONS.map((count) => (
                    <SelectItem key={count} value={String(count)}>
                      Top {count} clubes
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label
                htmlFor={`${league.id}-playoff-legs`}
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Fases Eliminatórias
              </Label>
              <Select
                value={league.playoffLegs}
                onValueChange={(val) =>
                  onUpdate({ playoffLegs: val as KnockoutLegs })
                }
              >
                <SelectTrigger
                  id={`${league.id}-playoff-legs`}
                  className="h-10 bg-background border-border text-foreground"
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
                htmlFor={`${league.id}-playoff-final-legs`}
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Grande Final
              </Label>
              <Select
                value={league.playoffFinalLegs}
                onValueChange={(val) =>
                  onUpdate({ playoffFinalLegs: val as KnockoutLegs })
                }
              >
                <SelectTrigger
                  id={`${league.id}-playoff-final-legs`}
                  className="h-10 bg-background border-border text-foreground"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="single_leg">Final Única</SelectItem>
                  <SelectItem value="two_legs">Ida e Volta</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <SelectableOptionGroup
          id={`${league.id}-format-label`}
          label="Modelo de Turnos (Fase de Pontos Corridos)"
          className="pt-2 border-t border-border/40"
        >
          <SelectableOptionCard
            selected={league.format === "single"}
            onSelect={() => onUpdate({ format: "single" })}
            icon={<ArrowRight className="w-5 h-5" />}
            title="Turno Único (Ida)"
            description="As equipes se enfrentam apenas uma vez no campeonato. Cada clube faz metade dos jogos em casa e metade fora."
            footerLabel="Volume de Jogos"
            footerBadge={`1x • ${singleRounds} rodadas`}
          />

          <SelectableOptionCard
            selected={league.format === "round_trip"}
            onSelect={() => onUpdate({ format: "round_trip" })}
            icon={<ArrowLeftRight className="w-5 h-5" />}
            title="Turno e Returno (Ida e Volta)"
            description="Formato clássico. As equipes se enfrentam duas vezes na temporada, com um jogo como mandante e outro visitante."
            footerLabel="Volume de Jogos"
            footerBadge={`2x • ${roundTripRounds} rodadas`}
          />
        </SelectableOptionGroup>

        <PointsScoringFields
          idPrefix={league.id}
          pointsWin={league.pointsWin}
          pointsDraw={league.pointsDraw}
          pointsLoss={league.pointsLoss}
          onChange={(patch) => onUpdate(patch)}
        />

        <div className="flex flex-col gap-3 pt-2 border-t border-border/40">
          <SelectableOptionGroup
            id={`${league.id}-calendar-mode-label`}
            label="Geração do Calendário"
          >
            <SelectableOptionCard
              selected={league.calendarMode === "auto"}
              onSelect={() => onUpdate({ calendarMode: "auto" })}
              icon={<Cpu className="w-5 h-5" />}
              title="Automático"
              description="O sistema sorteia e distribui todos os confrontos entre as rodadas automaticamente."
            />

            <SelectableOptionCard
              selected={league.calendarMode === "manual"}
              onSelect={() => onUpdate({ calendarMode: "manual" })}
              icon={<CalendarDays className="w-5 h-5" />}
              title="Manual"
              description="O organizador monta cada rodada manualmente, definindo confronto a confronto."
            />
          </SelectableOptionGroup>

          {league.calendarMode === "auto" && (
            <div className="flex flex-col gap-3 mt-1 pl-3 border-l-2 border-primary/30 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
              <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                Opções do calendário automático
              </span>
              <ToggleSettingRow
                id={`${league.id}-alternate-home`}
                title="Alternar Mando de Campo"
                description="Evita que um mesmo clube jogue rodadas consecutivas como mandante sempre que possível."
                icon={<ToggleLeft className="size-5" />}
                checked={league.alternateHomeAway}
                onCheckedChange={(alternateHomeAway) =>
                  onUpdate({ alternateHomeAway })
                }
              />
            </div>
          )}
        </div>
      </SectionCard>

      {canRemove && (
        <RemoveCompetitionDialog
          triggerLabel="Remover esta liga"
          title={`Remover ${league.name.trim() || `${league.divisionLevel}ª Divisão`}?`}
          description="Todas as configurações de formato, desempate, zonas e prazos desta divisão serão descartadas e as divisões restantes serão reorganizadas."
          onConfirm={onRemove}
        />
      )}
    </div>
  );
}
