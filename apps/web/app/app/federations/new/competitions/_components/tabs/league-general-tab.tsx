"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  Flag,
  Info,
  ListOrdered,
  Medal,
  Scale,
  SlidersHorizontal,
  Swords,
  ToggleLeft,
} from "lucide-react";
import {
  COMPETITION_ACRONYM_MAX_LENGTH,
  COMPETITION_ACRONYM_MIN_LENGTH,
  COMPETITION_NAME_MAX_LENGTH,
  COMPETITION_NAME_MIN_LENGTH,
  POINTS_KNOCKOUT_MIN_CLUBS,
  POINTS_KNOCKOUT_QUALIFIER_OPTIONS,
  type EditableDivisionClubBounds,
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
import { WIZARD_ROUTES } from "../../../_shared/wizard-steps";
import { calculateTotalRounds } from "../competition-validation";
import type { KnockoutLegs, KnockoutTiebreak, LeagueConfig } from "../types";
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
  totalDivisions: number;
  editableClubBounds: EditableDivisionClubBounds;
  canRemove: boolean;
  impactedByRemoval: readonly string[];
  onUpdate: (patch: Partial<LeagueConfig>) => void;
  onRemove: () => void;
}

function formatRoundsLabel(rounds: number): string {
  return rounds === 1 ? "1 rodada" : `${rounds} rodadas`;
}

export function LeagueGeneralTab({
  league,
  totalDivisions,
  editableClubBounds,
  canRemove,
  impactedByRemoval,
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
  const isNameInvalid =
    trimmedNameLength < COMPETITION_NAME_MIN_LENGTH ||
    trimmedNameLength > COMPETITION_NAME_MAX_LENGTH;
  const isAcronymInvalid =
    trimmedAcronymLength < COMPETITION_ACRONYM_MIN_LENGTH ||
    trimmedAcronymLength > COMPETITION_ACRONYM_MAX_LENGTH;

  const isSingleDivision = totalDivisions <= 1;
  const canUsePointsKnockout = league.clubsCount >= POINTS_KNOCKOUT_MIN_CLUBS;
  const availableKnockoutQualifiers = POINTS_KNOCKOUT_QUALIFIER_OPTIONS.filter(
    (count) => count <= league.clubsCount,
  );
  // Regra: CMP-FMT-01 (A05-06) — quando há 2 classificados (Final Direta), apenas knockoutFinalLegs define ida/volta
  const hasTwoLeggedKnockout =
    league.knockoutQualifiers === 2
      ? league.knockoutFinalLegs === "two_legs"
      : league.knockoutLegs === "two_legs" ||
        league.knockoutFinalLegs === "two_legs";
  const hasKnockoutSemifinals = league.knockoutQualifiers >= 4;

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
              maxLength={COMPETITION_NAME_MAX_LENGTH}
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
                Informe de {COMPETITION_NAME_MIN_LENGTH} a{" "}
                {COMPETITION_NAME_MAX_LENGTH} caracteres para o nome da liga.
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
              maxLength={COMPETITION_ACRONYM_MAX_LENGTH}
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
                Informe uma sigla com {COMPETITION_ACRONYM_MIN_LENGTH} a{" "}
                {COMPETITION_ACRONYM_MAX_LENGTH} caracteres.
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div className="flex flex-col gap-2">
            {isSingleDivision || !editableClubBounds.editable ? (
              <>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Quantidade de Clubes Participantes
                </span>
                <div className="flex items-center justify-between gap-3 h-10 px-3.5 rounded-md border border-border/60 bg-card/60">
                  <span className="font-heading text-sm font-black text-primary tabular-nums">
                    {league.clubsCount} clubes (espelho do Passo 01)
                  </span>
                  <Link
                    href={WIZARD_ROUTES.setup}
                    className="text-[10px] font-heading font-bold uppercase tracking-wider text-muted-foreground hover:text-primary underline underline-offset-2 shrink-0"
                  >
                    Alterar no Passo 01
                  </Link>
                </div>
              </>
            ) : (
              <>
                <Label
                  htmlFor={`${league.id}-clubs-count`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Quantidade de Clubes Participantes
                </Label>
                <NumberStepper
                  id={`${league.id}-clubs-count`}
                  label="Quantidade de clubes da divisão"
                  value={league.clubsCount}
                  onChange={(clubsCount) => onUpdate({ clubsCount })}
                  min={editableClubBounds.min}
                  max={editableClubBounds.max}
                  tone="primary"
                />
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Limites desta divisão: {editableClubBounds.min} a{" "}
                  {editableClubBounds.max} clubes (rebalanceia a fila contínua
                  automaticamente).
                </p>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 h-10 px-3.5 rounded-md border border-border/50 bg-card/50">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Total Previsto
            </span>
            <div className="flex items-center gap-2">
              <span className="font-heading text-xs font-bold text-foreground tabular-nums">
                {formatRoundsLabel(activeRounds)}
                {league.leagueFormat === "points_knockout" &&
                  " + Mata-Mata Final"}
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
        description="Escolha o sistema competitivo da liga, turnos, pontuação e regras do Mata-Mata Final."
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
            disabled={!canUsePointsKnockout}
            lockedHint={
              !canUsePointsKnockout
                ? `Exige ao menos ${POINTS_KNOCKOUT_MIN_CLUBS} clubes na divisão.`
                : undefined
            }
            onSelect={() => onUpdate({ leagueFormat: "points_knockout" })}
            icon={<Swords className="w-5 h-5" />}
            title="Pontos Corridos + Mata-Mata Final"
            description="1ª fase em pontos corridos seguida por Mata-Mata Final com chaveamento fixo por campanha (1º × Nº)."
            footerLabel="Decisão"
            footerBadge={`Top ${league.knockoutQualifiers} no Mata-Mata`}
          />
        </SelectableOptionGroup>

        {league.leagueFormat === "points_knockout" && (
          <div className="space-y-4 pl-4 border-l-2 border-primary/30 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                Regras da 2ª Fase (Mata-Mata Final)
              </span>
              <span className="text-[11px] text-muted-foreground">
                Chaveamento fixo por campanha (1º × {league.knockoutQualifiers}º
                — melhor campanha decide em casa)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${league.id}-knockout-qualifiers`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Classificados ao Mata-Mata
                </Label>
                <Select
                  value={String(league.knockoutQualifiers)}
                  onValueChange={(val) =>
                    onUpdate({ knockoutQualifiers: Number.parseInt(val, 10) })
                  }
                >
                  <SelectTrigger
                    id={`${league.id}-knockout-qualifiers`}
                    className="h-10 bg-background border-primary/40 text-foreground"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableKnockoutQualifiers.map((count) => (
                      <SelectItem key={count} value={String(count)}>
                        Top {count} clubes
                        {count === league.clubsCount ? " (todos)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {league.knockoutQualifiers > 2 && (
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor={`${league.id}-knockout-legs`}
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Fases Eliminatórias
                  </Label>
                  <Select
                    value={league.knockoutLegs}
                    onValueChange={(val) =>
                      onUpdate({ knockoutLegs: val as KnockoutLegs })
                    }
                  >
                    <SelectTrigger
                      id={`${league.id}-knockout-legs`}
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
              )}

              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${league.id}-knockout-final-legs`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Grande Final
                </Label>
                <Select
                  value={league.knockoutFinalLegs}
                  onValueChange={(val) =>
                    onUpdate({ knockoutFinalLegs: val as KnockoutLegs })
                  }
                >
                  <SelectTrigger
                    id={`${league.id}-knockout-final-legs`}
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

              <div className="flex flex-col gap-2">
                <Label
                  htmlFor={`${league.id}-knockout-tiebreak`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Desempate no Mata-Mata
                </Label>
                <Select
                  value={league.knockoutTiebreak}
                  onValueChange={(val) =>
                    onUpdate({ knockoutTiebreak: val as KnockoutTiebreak })
                  }
                >
                  <SelectTrigger
                    id={`${league.id}-knockout-tiebreak`}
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

            <div className="flex flex-col gap-3">
              {hasTwoLeggedKnockout && (
                <ToggleSettingRow
                  id={`${league.id}-knockout-away-goals`}
                  title="Regra de Gol Fora (Away Goals)"
                  description="Gols marcados como visitante desempatam confrontos de ida e volta no Mata-Mata Final."
                  icon={<Flag className="size-5" />}
                  checked={league.knockoutAwayGoalsRule}
                  onCheckedChange={(knockoutAwayGoalsRule) =>
                    onUpdate({ knockoutAwayGoalsRule })
                  }
                />
              )}

              {hasKnockoutSemifinals && (
                <ToggleSettingRow
                  id={`${league.id}-knockout-third-place`}
                  title="Disputa de 3º Lugar"
                  description="Os perdedores das semifinais disputam a 3ª colocação do Mata-Mata Final."
                  icon={<Medal className="size-5" />}
                  checked={league.knockoutThirdPlaceMatch}
                  onCheckedChange={(knockoutThirdPlaceMatch) =>
                    onUpdate({ knockoutThirdPlaceMatch })
                  }
                />
              )}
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
            footerBadge={`1x • ${formatRoundsLabel(singleRounds)}`}
          />

          <SelectableOptionCard
            selected={league.format === "round_trip"}
            onSelect={() => onUpdate({ format: "round_trip" })}
            icon={<ArrowLeftRight className="w-5 h-5" />}
            title="Turno e Returno (Ida e Volta)"
            description="Formato clássico. As equipes se enfrentam duas vezes na temporada, com um jogo como mandante e outro visitante."
            footerLabel="Volume de Jogos"
            footerBadge={`2x • ${formatRoundsLabel(roundTripRounds)}`}
          />
        </SelectableOptionGroup>

        <PointsScoringFields
          idPrefix={league.id}
          pointsWin={league.pointsWin}
          pointsDraw={league.pointsDraw}
          pointsLoss={league.pointsLoss}
          onChange={(patch) => onUpdate(patch)}
        />

        {/* Regra: CMP-CAL-01 (A05-11) — grade automática no Deploy, sem modo manual de confrontos */}
        <div className="flex flex-col gap-3 pt-2 border-t border-border/40">
          <ToggleSettingRow
            id={`${league.id}-alternate-home`}
            title="Alternar Mando de Campo"
            description="Evita que um mesmo clube jogue rodadas consecutivas como mandante sempre que possível na grade gerada."
            icon={<ToggleLeft className="size-5" />}
            checked={league.alternateHomeAway}
            onCheckedChange={(alternateHomeAway) =>
              onUpdate({ alternateHomeAway })
            }
          />

          <div className="flex items-start gap-2.5 rounded-md border border-border/50 bg-card/30 px-3 py-2.5 text-xs text-muted-foreground">
            <Info
              aria-hidden="true"
              className="w-4 h-4 text-primary shrink-0 mt-0.5"
            />
            <span>
              A tabela completa de confrontos, rodadas e mandos de campo é
              gerada automaticamente no Deploy para preservar integridade da
              competição. O controle de datas e abertura de rodadas fica na aba{" "}
              <strong className="text-foreground">Calendário</strong>.
            </span>
          </div>
        </div>
      </SectionCard>

      {canRemove && (
        <RemoveCompetitionDialog
          triggerLabel="Remover esta liga"
          title={`Remover ${league.name.trim() || `${league.divisionLevel}ª Divisão`}?`}
          description="Os clubes desta divisão serão absorvidos automaticamente pelas divisões restantes (conservando todos os clubes do Passo 01) e os destinos adjacentes serão religados."
          impactedItems={impactedByRemoval}
          onConfirm={onRemove}
        />
      )}
    </div>
  );
}
