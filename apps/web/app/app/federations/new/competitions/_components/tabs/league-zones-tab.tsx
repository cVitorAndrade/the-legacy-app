"use client";

import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ArrowUpRight,
  Crown,
  Shield,
  Swords,
  Trophy,
} from "lucide-react";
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
  computeStandingsSlots,
  formatPositionRange,
  type CompetitionTabKey,
} from "../competition-validation";
import { getDivisionStyle, type CupConfig, type LeagueConfig } from "../types";
import { NumberStepper } from "../../../_shared/number-stepper";
import { SectionCard } from "../../../_shared/section-card";
import { StandingsZonesPreview } from "./standings-zones-preview";
import { TiebreakersSortableSection } from "./tiebreakers-sortable-section";

interface LeagueZonesTabProps {
  league: LeagueConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  onUpdate: (patch: Partial<LeagueConfig>) => void;
  onSelectCompetition: (
    competitionId: string,
    tab?: CompetitionTabKey,
  ) => void;
}

export function LeagueZonesTab({
  league,
  allLeagues,
  allCups,
  onUpdate,
  onSelectCompetition,
}: LeagueZonesTabProps) {
  const isTopDivision = league.divisionLevel === 1;
  const divisionStyle = getDivisionStyle(league.divisionLevel);
  const otherLeagues = allLeagues.filter((item) => item.id !== league.id);

  const { slots, legend, hasZoneOverflow, derivedCups } = computeStandingsSlots(
    league,
    allCups,
  );

  const promotionRange =
    league.promotionSlots > 0
      ? formatPositionRange(1, Math.min(league.promotionSlots, league.clubsCount))
      : "Desativado";

  const relegationRange =
    league.relegationSlots > 0
      ? formatPositionRange(
          Math.max(1, league.clubsCount - league.relegationSlots + 1),
          league.clubsCount,
        )
      : "Desativado";

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <TiebreakersSortableSection
        tiebreakers={league.tiebreakers}
        onChange={(tiebreakers) => onUpdate({ tiebreakers })}
      />

      <SectionCard
        title="Matriz de Movimentação (Sobe e Cai)"
        description="Configure acesso, rebaixamento e playoffs. As vagas classificatórias para copas são refletidas automaticamente pelas regras de cada copa."
        icon={<ArrowDownUp className="w-4 h-4" />}
        badge={
          <span
            className={cn(
              "text-[10px] font-bold px-2 py-1 uppercase tracking-widest border rounded-sm font-heading",
              divisionStyle.badgeClass,
            )}
          >
            {divisionStyle.label}
          </span>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isTopDivision ? (
            <div className="border bg-primary/5 border-primary/20 rounded-lg p-4 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-primary flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
                  <Crown className="w-4 h-4" aria-hidden="true" />
                  Divisão de Elite
                </span>
                <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                  Topo da Pirâmide
                </span>
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">
                A 1ª Divisão é a elite da federação e não possui acesso para uma
                divisão superior. O 1º colocado conquista o título principal da
                temporada.
              </p>

              <div className="flex justify-between items-center border-t border-primary/15 pt-3">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Posição do Título:
                </span>
                <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-sm border border-primary/20">
                  1º Lugar
                </span>
              </div>
            </div>
          ) : (
            <div className="border bg-primary/5 border-primary/20 rounded-lg p-4 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor={`${league.id}-promotion-slots`}
                  className="font-bold text-primary flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading"
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  Acesso (Sobe)
                </Label>
                <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                  Promoção Direta
                </span>
              </div>

              <NumberStepper
                id={`${league.id}-promotion-slots`}
                label="Vagas de acesso"
                value={league.promotionSlots}
                onChange={(promotionSlots) => onUpdate({ promotionSlots })}
                min={0}
                max={Math.max(0, league.clubsCount - 1)}
                tone="primary"
              />

              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor={`${league.id}-promotion-dest`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Destino dos Promovidos
                </Label>
                <Select
                  value={league.promotionDestinationId}
                  onValueChange={(promotionDestinationId) =>
                    onUpdate({ promotionDestinationId })
                  }
                >
                  <SelectTrigger
                    id={`${league.id}-promotion-dest`}
                    className="h-9 bg-background border-primary/30 text-foreground"
                  >
                    <SelectValue placeholder="Selecione o destino..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem destino vinculado</SelectItem>
                    {otherLeagues.map((target) => (
                      <SelectItem key={target.id} value={target.id}>
                        {target.name || `${target.divisionLevel}ª Divisão`} (
                        {target.divisionLevel}ª Div.)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="mt-auto flex justify-between items-center border-t border-primary/15 pt-3">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Posições Diretas:
                </span>
                <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-sm border border-primary/20 tabular-nums">
                  {promotionRange}
                </span>
              </div>
            </div>
          )}

          <div className="border bg-destructive/5 border-destructive/20 rounded-lg p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor={`${league.id}-relegation-slots`}
                className="font-bold text-destructive flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading"
              >
                <ArrowDown className="w-4 h-4" aria-hidden="true" />
                Rebaixamento (Cai)
              </Label>
              <span className="text-[10px] font-bold text-destructive uppercase tracking-widest">
                Queda Direta
              </span>
            </div>

            <NumberStepper
              id={`${league.id}-relegation-slots`}
              label="Vagas de rebaixamento"
              value={league.relegationSlots}
              onChange={(relegationSlots) => onUpdate({ relegationSlots })}
              min={0}
              max={Math.max(0, league.clubsCount - 1)}
              tone="tertiary"
            />

            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor={`${league.id}-relegation-dest`}
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Destino dos Rebaixados
              </Label>
              <Select
                value={league.relegationDestinationId}
                onValueChange={(relegationDestinationId) =>
                  onUpdate({ relegationDestinationId })
                }
              >
                <SelectTrigger
                  id={`${league.id}-relegation-dest`}
                  className="h-9 bg-background border-destructive/30 text-foreground"
                >
                  <SelectValue placeholder="Selecione o destino..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem divisão inferior</SelectItem>
                  {otherLeagues.map((target) => (
                    <SelectItem key={target.id} value={target.id}>
                      {target.name || `${target.divisionLevel}ª Divisão`} (
                      {target.divisionLevel}ª Div.)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="mt-auto flex justify-between items-center border-t border-destructive/15 pt-3">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Posições Diretas:
              </span>
              <span className="font-mono text-xs font-bold text-destructive bg-destructive/10 px-2 py-0.5 rounded-sm border border-destructive/20 tabular-nums">
                {relegationRange}
              </span>
            </div>
          </div>
        </div>

        <div
          className={cn(
            "grid grid-cols-1 gap-4 pt-2 border-t border-border/40",
            !isTopDivision && "md:grid-cols-2",
          )}
        >
          {!isTopDivision && (
            <div className="bg-secondary/5 border border-secondary/20 rounded-lg p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor={`${league.id}-promo-playoff`}
                  className="font-bold text-secondary flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading"
                >
                  <Swords className="w-4 h-4" aria-hidden="true" />
                  Playoff de Acesso
                </Label>
                <span className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                  Repescagem
                </span>
              </div>

              <NumberStepper
                id={`${league.id}-promo-playoff`}
                label="Times no playoff de acesso"
                value={league.promotionPlayoffSlots}
                onChange={(promotionPlayoffSlots) =>
                  onUpdate({ promotionPlayoffSlots })
                }
                min={0}
                max={8}
                tone="secondary"
              />

              {league.promotionPlayoffSlots > 0 ? (
                <div className="flex flex-col gap-1.5 motion-safe:animate-in motion-safe:fade-in duration-150">
                  <Label
                    htmlFor={`${league.id}-promo-playoff-target`}
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Adversário do Playoff
                  </Label>
                  <Select
                    value={league.promotionPlayoffTarget}
                    onValueChange={(promotionPlayoffTarget) =>
                      onUpdate({ promotionPlayoffTarget })
                    }
                  >
                    <SelectTrigger
                      id={`${league.id}-promo-playoff-target`}
                      className="h-9 bg-background border-secondary/30 text-foreground"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="internal_bracket">
                        Mata-mata interno da divisão
                      </SelectItem>
                      <SelectItem value="zone_relegation_above">
                        Playoff de permanência da divisão acima
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Defina 0 para desativar repescagem de acesso.
                </p>
              )}
            </div>
          )}

          <div className="bg-card/40 border border-border/50 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor={`${league.id}-relegation-playoff`}
                className="font-bold text-muted-foreground flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading"
              >
                <Shield className="w-4 h-4 text-quaternary" aria-hidden="true" />
                Playoff de Permanência
              </Label>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Repescagem
              </span>
            </div>

            <NumberStepper
              id={`${league.id}-relegation-playoff`}
              label="Times no playoff de permanência"
              value={league.relegationPlayoffSlots}
              onChange={(relegationPlayoffSlots) =>
                onUpdate({ relegationPlayoffSlots })
              }
              min={0}
              max={8}
              tone="neutral"
              className="max-w-xs"
            />

            <p className="text-[11px] text-muted-foreground">
              Clubes logo acima do Z-rebaixamento que disputam repescagem pela
              permanência. Valor 0 = desativado.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-2 border-t border-border/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              Vagas para Copas (Sincronizado pelas Copas)
            </span>
          </div>

          {derivedCups.length === 0 ? (
            <p className="text-xs text-muted-foreground bg-card/30 border border-dashed border-border/60 rounded-md px-3.5 py-2.5">
              Nenhuma copa classifica clubes desta liga no momento. Defina as
              regras na aba{" "}
              <span className="text-foreground font-semibold">
                Classificação &amp; Vagas
              </span>{" "}
              de uma copa para refletir automaticamente na tabela abaixo.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {derivedCups.map((item) => (
                <button
                  key={`${item.cupId}-${item.kind}-${item.positionFrom}-${item.positionTo}`}
                  type="button"
                  onClick={() =>
                    onSelectCompetition(item.cupId, "qualification")
                  }
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-secondary/30 bg-secondary/5 hover:bg-secondary/10 transition-colors text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.cupColor }}
                  />
                  <span className="font-heading font-bold text-foreground">
                    {item.cupName}
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-secondary tabular-nums">
                    {item.rangeLabel}
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <StandingsZonesPreview
          clubsCount={league.clubsCount}
          slots={slots}
          legend={legend}
          hasZoneOverflow={hasZoneOverflow}
        />
      </SectionCard>
    </div>
  );
}
