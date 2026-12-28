"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ArrowUpRight,
  Crown,
  Shield,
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

/**
 * Regra: CMP-ZON-01, CMP-PTS-01 (A05-01, A05-07)
 * - Zero playoffs de acesso ou permanência (movimentação exclusivamente direta).
 * - 1ª divisão exibe card "Divisão de Elite" (acesso = 0); última divisão / liga única exibe "Base da Pirâmide" (rebaixamento = 0).
 * - Selects de destino filtrados estritamente por hierarquia (`divisionLevel` superior/inferior).
 */
export function LeagueZonesTab({
  league,
  allLeagues,
  allCups,
  onUpdate,
  onSelectCompetition,
}: LeagueZonesTabProps) {
  const isTopDivision = league.divisionLevel === 1;
  const isBottomDivision = league.divisionLevel === allLeagues.length;
  const divisionStyle = getDivisionStyle(league.divisionLevel);

  const upperLeagues = allLeagues
    .filter((item) => item.divisionLevel < league.divisionLevel)
    .sort((a, b) => a.divisionLevel - b.divisionLevel);
  const lowerLeagues = allLeagues
    .filter((item) => item.divisionLevel > league.divisionLevel)
    .sort((a, b) => a.divisionLevel - b.divisionLevel);

  const { slots, legend, hasZoneOverflow, derivedCups } = computeStandingsSlots(
    league,
    allCups,
    allLeagues.length,
  );

  const promotionRange =
    !isTopDivision && league.promotionSlots > 0
      ? formatPositionRange(
          1,
          Math.min(league.promotionSlots, league.clubsCount),
        )
      : "Desativado";

  const relegationRange =
    !isBottomDivision && league.relegationSlots > 0
      ? formatPositionRange(
          Math.max(1, league.clubsCount - league.relegationSlots + 1),
          league.clubsCount,
        )
      : "Desativado";

  const hasMissingPromotionDest =
    !isTopDivision &&
    league.promotionSlots > 0 &&
    !upperLeagues.some((target) => target.id === league.promotionDestinationId);

  const hasMissingRelegationDest =
    !isBottomDivision &&
    league.relegationSlots > 0 &&
    !lowerLeagues.some((target) => target.id === league.relegationDestinationId);

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <TiebreakersSortableSection
        tiebreakers={league.tiebreakers}
        onChange={(tiebreakers) => onUpdate({ tiebreakers })}
      />

      <SectionCard
        title="Matriz de Movimentação Direta (Sobe e Cai)"
        description="Configure acesso e rebaixamento diretos entre divisões. Vagas classificatórias para copas são sincronizadas automaticamente pelas regras de cada copa."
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
                divisão superior.{" "}
                {league.leagueFormat === "points_knockout"
                  ? `Os Top ${league.knockoutQualifiers} avançam ao Mata-Mata Final em busca do título.`
                  : "O 1º colocado conquista o título principal da temporada."}
              </p>

              <div className="flex justify-between items-center border-t border-primary/15 pt-3">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  {league.leagueFormat === "points_knockout"
                    ? "Zona do Mata-Mata Final:"
                    : "Posição do Título:"}
                </span>
                <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-sm border border-primary/20 tabular-nums">
                  {league.leagueFormat === "points_knockout"
                    ? formatPositionRange(1, league.knockoutQualifiers)
                    : "1º Lugar"}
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
                  Acesso Direto (Sobe)
                </Label>
                <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                  Promoção Direta
                </span>
              </div>

              <NumberStepper
                id={`${league.id}-promotion-slots`}
                label="Vagas de acesso direto"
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
                  disabled={league.promotionSlots === 0}
                  onValueChange={(promotionDestinationId) =>
                    onUpdate({ promotionDestinationId })
                  }
                >
                  <SelectTrigger
                    id={`${league.id}-promotion-dest`}
                    aria-invalid={hasMissingPromotionDest}
                    aria-describedby={
                      hasMissingPromotionDest
                        ? `${league.id}-promotion-dest-error`
                        : undefined
                    }
                    className={cn(
                      "h-9 bg-background text-foreground cursor-pointer",
                      hasMissingPromotionDest
                        ? "border-destructive"
                        : "border-primary/30",
                    )}
                  >
                    <SelectValue placeholder="Selecione a divisão superior..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem destino vinculado</SelectItem>
                    {upperLeagues.map((target) => (
                      <SelectItem key={target.id} value={target.id}>
                        {target.name.trim() || `${target.divisionLevel}ª Divisão`}{" "}
                        ({target.divisionLevel}ª Div.)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {hasMissingPromotionDest && (
                  <p
                    id={`${league.id}-promotion-dest-error`}
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Selecione uma divisão superior válida para as vagas de acesso.
                  </p>
                )}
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

          {isBottomDivision ? (
            <div className="border bg-card/40 border-border/60 rounded-lg p-4 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-muted-foreground flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading">
                  <Shield className="w-4 h-4 text-secondary" aria-hidden="true" />
                  Base da Pirâmide
                </span>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Sem Rebaixamento
                </span>
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">
                {allLeagues.length === 1
                  ? "Em federações com divisão única não há rebaixamento. Crie uma 2ª divisão caso deseje configurar descenso."
                  : "Esta é a divisão mais baixa da pirâmide e mantém 0 vagas de rebaixamento."}
              </p>

              <div className="flex justify-between items-center border-t border-border/40 pt-3">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Vagas de Queda:
                </span>
                <span className="font-mono text-xs font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-sm border border-border/60 tabular-nums">
                  0 (Base)
                </span>
              </div>
            </div>
          ) : (
            <div className="border bg-destructive/5 border-destructive/20 rounded-lg p-4 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor={`${league.id}-relegation-slots`}
                  className="font-bold text-destructive flex items-center gap-1.5 uppercase text-xs tracking-widest font-heading"
                >
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  Rebaixamento Direto (Cai)
                </Label>
                <span className="text-[10px] font-bold text-destructive uppercase tracking-widest">
                  Queda Direta
                </span>
              </div>

              <NumberStepper
                id={`${league.id}-relegation-slots`}
                label="Vagas de rebaixamento direto"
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
                  disabled={league.relegationSlots === 0}
                  onValueChange={(relegationDestinationId) =>
                    onUpdate({ relegationDestinationId })
                  }
                >
                  <SelectTrigger
                    id={`${league.id}-relegation-dest`}
                    aria-invalid={hasMissingRelegationDest}
                    aria-describedby={
                      hasMissingRelegationDest
                        ? `${league.id}-relegation-dest-error`
                        : undefined
                    }
                    className={cn(
                      "h-9 bg-background text-foreground cursor-pointer",
                      hasMissingRelegationDest
                        ? "border-destructive"
                        : "border-destructive/30",
                    )}
                  >
                    <SelectValue placeholder="Selecione a divisão inferior..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem destino vinculado</SelectItem>
                    {lowerLeagues.map((target) => (
                      <SelectItem key={target.id} value={target.id}>
                        {target.name.trim() || `${target.divisionLevel}ª Divisão`}{" "}
                        ({target.divisionLevel}ª Div.)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {hasMissingRelegationDest && (
                  <p
                    id={`${league.id}-relegation-dest-error`}
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Selecione uma divisão inferior válida para as vagas de rebaixamento.
                  </p>
                )}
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
          )}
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
                  className={cn(
                    "inline-flex items-center gap-2 px-3 py-1.5 rounded-md border transition-colors text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    item.hasOverflow
                      ? "border-destructive/40 bg-destructive/10 hover:bg-destructive/15"
                      : "border-secondary/30 bg-secondary/5 hover:bg-secondary/10",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.cupColor }}
                  />
                  <span className="font-heading font-bold text-foreground">
                    {item.cupName}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums",
                      item.hasOverflow ? "text-destructive" : "text-secondary",
                    )}
                  >
                    {item.rangeLabel}
                  </span>
                  {item.hasOverflow && (
                    <AlertTriangle
                      className="w-3 h-3 text-destructive shrink-0"
                      aria-hidden="true"
                    />
                  )}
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
