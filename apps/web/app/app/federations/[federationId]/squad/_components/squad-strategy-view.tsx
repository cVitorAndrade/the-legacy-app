"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Crown,
  Gavel,
  History,
  Layers,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  computeSquadKpiSummary,
  FORMATION_MAP,
  GAME_PLAN_META,
  getSetPieceRoleTopStatHint,
  PES6_QUICK_STRATEGIES,
  SET_PIECE_ROLE_LABELS,
  TACTICAL_BUILDUP_LABELS,
  TACTICAL_LINE_LABELS,
  TACTICAL_MENTALITY_LABELS,
  TACTICAL_PRESSING_LABELS,
  type ClubSquadState,
  type GamePlanId,
  type Pes6QuickStrategyId,
  type SectorDepthEntry,
  type SetPieceRoleKey,
  type SquadFederationRules,
  type SquadGamePlan,
  type SquadPlayer,
  type TacticalBuildUp,
  type TacticalInstructions,
  type TacticalLineHeight,
  type TacticalMentality,
  type TacticalPressing,
} from "./squad-engine";

const SET_PIECE_KEYS: readonly SetPieceRoleKey[] = [
  "captain",
  "shortFreeKick",
  "longFreeKick",
  "leftCorner",
  "rightCorner",
  "penalty",
];

interface SquadStrategyViewProps {
  federationId: string;
  squadState: ClubSquadState;
  activePlan: SquadGamePlan;
  rules: SquadFederationRules;
  sectorDepth: SectorDepthEntry[];
  canManage: boolean;
  onSwitchPlan: (planId: GamePlanId) => void;
  onUpdateSetPiece: (role: SetPieceRoleKey, playerId: string) => void;
  onAutoAssignSetPieces: () => void;
  onUpdateInstructions: (patch: Partial<TacticalInstructions>) => void;
  onJumpToPitch: () => void;
}

function formatAuditDate(iso: string): string {
  const part = iso.slice(0, 10);
  const segs = part.split("-");
  if (segs.length === 3) return `${segs[2]}/${segs[1]}`;
  return part;
}

export function SquadStrategyView({
  federationId,
  squadState,
  activePlan,
  rules,
  sectorDepth,
  canManage,
  onSwitchPlan,
  onUpdateSetPiece,
  onAutoAssignSetPieces,
  onUpdateInstructions,
  onJumpToPitch,
}: SquadStrategyViewProps) {
  const playerMap = new Map<string, SquadPlayer>(
    squadState.players.map((p) => [p.id, p]),
  );

  const starters = activePlan.slots
    .map((slot) => (slot.playerId ? playerMap.get(slot.playerId) : undefined))
    .filter((p): p is SquadPlayer => Boolean(p));

  const toggleQuickStrategy = (strategyId: Pes6QuickStrategyId) => {
    const current = activePlan.instructions.quickStrategies;
    const exists = current.includes(strategyId);
    if (exists) {
      onUpdateInstructions({
        quickStrategies: current.filter((id) => id !== strategyId),
      });
    } else if (current.length < 4) {
      onUpdateInstructions({
        quickStrategies: [...current, strategyId],
      });
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Coluna Principal: Bolas Paradas + Instruções PES 6 */}
      <div className="space-y-5 xl:col-span-8">
        {/* Capitão & Cobradores de Bola Parada */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/65 px-5 py-4">
            <div className="flex items-center gap-2">
              <Crown className="size-4 text-quaternary" aria-hidden="true" />
              <div>
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Capitão &amp; Bolas Paradas — {activePlan.shortLabel}
                </h2>
                <p className="font-sans text-[11px] text-muted-foreground">
                  Escolha entre os 11 titulares ativos ou deixe o motor PES 6
                  otimizar pelos atributos.
                </p>
              </div>
            </div>

            {canManage && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onAutoAssignSetPieces}
                className="h-8 cursor-pointer gap-1.5 border-primary/50 bg-primary/10 px-3 font-heading text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/20 hover:text-primary"
              >
                <Wand2 className="size-3.5" aria-hidden="true" />
                <span>Auto-Definir Cobradores</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
            {SET_PIECE_KEYS.map((roleKey) => {
              const meta = SET_PIECE_ROLE_LABELS[roleKey];
              const assignedId = activePlan.setPieces[roleKey] ?? "";
              const assignedPlayer = assignedId
                ? (playerMap.get(assignedId) ?? null)
                : null;

              return (
                <div
                  key={roleKey}
                  className="flex flex-col gap-2.5 rounded-xl border border-border/75 bg-background/65 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-sm border border-quaternary/45 bg-quaternary/14 px-1.5 py-0.5 font-mono text-[9px] font-black text-quaternary">
                          {meta.shortBadge}
                        </span>
                        <h3 className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                          {meta.label}
                        </h3>
                      </div>
                      <p className="font-sans text-[11px] text-muted-foreground">
                        {meta.description}
                      </p>
                    </div>
                  </div>

                  <Select
                    value={assignedId}
                    disabled={!canManage || starters.length === 0}
                    onValueChange={(val) => onUpdateSetPiece(roleKey, val)}
                  >
                    <SelectTrigger
                      aria-label={`Selecionar ${meta.label}`}
                      className="h-9 border-border/80 bg-card/90 text-xs font-semibold"
                    >
                      <SelectValue placeholder="Escolher titular..." />
                    </SelectTrigger>
                    <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                      {starters.map((player) => (
                        <SelectItem key={player.id} value={player.id}>
                          #{player.shirtNumber} {player.name} ({player.position})
                          — {getSetPieceRoleTopStatHint(player, roleKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {assignedPlayer && (
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground tabular-nums">
                      <span>
                        {getSetPieceRoleTopStatHint(assignedPlayer, roleKey)}
                      </span>
                      <span
                        className={cn(
                          "font-heading font-black",
                          getRatingTextColor(assignedPlayer.overall),
                        )}
                      >
                        OVR {assignedPlayer.overall}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Instruções Táticas & Estratégias Rápidas PES 6 */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/65 px-5 py-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="size-4 text-secondary"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Postura &amp; Estratégias PES 6 — {activePlan.shortLabel}
                </h2>
                <p className="font-sans text-[11px] text-muted-foreground">
                  Ajuste postura de ataque/defesa e até 4 estratégias rápidas do
                  plano tático ativo.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-5 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
              {/* Mentalidade */}
              <div className="space-y-2">
                <span
                  id="tactics-mentality-label"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Postura da Equipe
                </span>
                <div
                  role="group"
                  aria-labelledby="tactics-mentality-label"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {(
                    ["defensive", "balanced", "attacking"] as TacticalMentality[]
                  ).map((val) => (
                    <button
                      key={val}
                      type="button"
                      disabled={!canManage}
                      aria-pressed={activePlan.instructions.mentality === val}
                      onClick={() => onUpdateInstructions({ mentality: val })}
                      className={cn(
                        "cursor-pointer rounded-lg border px-2 py-2 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                        activePlan.instructions.mentality === val
                          ? "border-primary/65 bg-primary/15 text-primary"
                          : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      {TACTICAL_MENTALITY_LABELS[val]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Linha Defensiva */}
              <div className="space-y-2">
                <span
                  id="tactics-line-label"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Altura da Linha Defensiva
                </span>
                <div
                  role="group"
                  aria-labelledby="tactics-line-label"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {(["low", "medium", "high"] as TacticalLineHeight[]).map(
                    (val) => (
                      <button
                        key={val}
                        type="button"
                        disabled={!canManage}
                        aria-pressed={
                          activePlan.instructions.defensiveLine === val
                        }
                        onClick={() =>
                          onUpdateInstructions({ defensiveLine: val })
                        }
                        className={cn(
                          "cursor-pointer rounded-lg border px-2 py-2 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                          activePlan.instructions.defensiveLine === val
                            ? "border-secondary/65 bg-secondary/15 text-secondary"
                            : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:text-foreground",
                        )}
                      >
                        {TACTICAL_LINE_LABELS[val]}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {/* Pressão */}
              <div className="space-y-2">
                <span
                  id="tactics-pressing-label"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Pressão na Marcação
                </span>
                <div
                  role="group"
                  aria-labelledby="tactics-pressing-label"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {(
                    [
                      "conservative",
                      "balanced",
                      "high_press",
                    ] as TacticalPressing[]
                  ).map((val) => (
                    <button
                      key={val}
                      type="button"
                      disabled={!canManage}
                      aria-pressed={activePlan.instructions.pressing === val}
                      onClick={() => onUpdateInstructions({ pressing: val })}
                      className={cn(
                        "cursor-pointer rounded-lg border px-2 py-2 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                        activePlan.instructions.pressing === val
                          ? "border-quaternary/65 bg-quaternary/15 text-quaternary"
                          : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      {TACTICAL_PRESSING_LABELS[val]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Construção */}
              <div className="space-y-2">
                <span
                  id="tactics-buildup-label"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Estilo de Construção
                </span>
                <div
                  role="group"
                  aria-labelledby="tactics-buildup-label"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {(["counter", "balanced", "possession"] as TacticalBuildUp[]).map(
                    (val) => (
                      <button
                        key={val}
                        type="button"
                        disabled={!canManage}
                        aria-pressed={activePlan.instructions.buildUp === val}
                        onClick={() => onUpdateInstructions({ buildUp: val })}
                        className={cn(
                          "cursor-pointer rounded-lg border px-2 py-2 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                          activePlan.instructions.buildUp === val
                            ? "border-primary/65 bg-primary/15 text-primary"
                            : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:text-foreground",
                        )}
                      >
                        {TACTICAL_BUILDUP_LABELS[val]}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>

            {/* Estratégias Rápidas PES 6 (máx 4) */}
            <div className="space-y-2.5 border-t border-border/70 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span
                  id="tactics-quick-strategies-label"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Estratégias Rápidas (D-Pad PES 6)
                </span>
                <span className="font-mono text-[10px] font-bold text-secondary tabular-nums">
                  {activePlan.instructions.quickStrategies.length}/4 ativas
                </span>
              </div>

              <div
                role="group"
                aria-labelledby="tactics-quick-strategies-label"
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {PES6_QUICK_STRATEGIES.map((strategy) => {
                  const isActive =
                    activePlan.instructions.quickStrategies.includes(
                      strategy.id,
                    );
                  const limitReached =
                    !isActive &&
                    activePlan.instructions.quickStrategies.length >= 4;

                  return (
                    <button
                      key={strategy.id}
                      type="button"
                      disabled={!canManage || limitReached}
                      aria-pressed={isActive}
                      onClick={() => toggleQuickStrategy(strategy.id)}
                      className={cn(
                        "flex cursor-pointer flex-col gap-1 rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                        isActive
                          ? "border-primary/65 bg-primary/12 text-foreground"
                          : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                          {strategy.label}
                        </span>
                        {isActive && (
                          <CheckCircle2
                            className="size-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="font-sans text-[11px] leading-snug text-muted-foreground">
                        {strategy.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Coluna Lateral: Planos A/B/C + Profundidade por Setor + Log */}
      <div className="space-y-5 xl:col-span-4">
        {/* Comparativo Planos de Jogo */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/65 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <Layers className="size-4 text-primary" aria-hidden="true" />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Planos de Jogo (A / B / C)
              </h2>
            </div>
            <button
              type="button"
              onClick={onJumpToPitch}
              className="cursor-pointer rounded-sm font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Ver Campo
            </button>
          </div>

          <div className="space-y-2.5 p-4">
            {GAME_PLAN_META.map((meta) => {
              const plan = squadState.plans[meta.id];
              const isSelected = squadState.activePlanId === meta.id;
              const planKpi = computeSquadKpiSummary(
                { ...squadState, activePlanId: meta.id },
                rules,
              );
              const form = FORMATION_MAP[plan.formationId];

              return (
                <div
                  key={meta.id}
                  className={cn(
                    "rounded-xl border p-3.5 transition-colors",
                    isSelected
                      ? "border-primary/60 bg-primary/10"
                      : "border-border/75 bg-background/60",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                        {plan.name}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {form.name} •{" "}
                        {TACTICAL_MENTALITY_LABELS[plan.instructions.mentality]}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "font-heading text-xl font-black tabular-nums",
                        getRatingTextColor(planKpi.startingOverall),
                      )}
                    >
                      {planKpi.startingOverall}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/55 pt-2">
                    <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                      ATA {planKpi.attackRating} • MEI {planKpi.midfieldRating} •
                      DEF {planKpi.defenseRating}
                    </span>
                    {!isSelected ? (
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => onSwitchPlan(meta.id)}
                        className="cursor-pointer rounded-md border border-border/80 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-primary/55 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                      >
                        Ativar
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-heading text-[10px] font-black uppercase tracking-wider text-primary">
                        <Sparkles className="size-3" aria-hidden="true" />
                        <span>Ativo</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Profundidade por Setor */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/65 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <Compass className="size-4 text-secondary" aria-hidden="true" />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Profundidade do Elenco
              </h2>
            </div>
            <Shield className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </div>

          <div className="space-y-3 p-4">
            {sectorDepth.map((sector) => {
              const samplePos =
                sector.category === "GK"
                  ? "GK"
                  : sector.category === "DEF"
                    ? "CB"
                    : sector.category === "MID"
                      ? "CMF"
                      : "CF";
              const posStyle = getPlayerPositionStyle(samplePos);

              return (
                <div
                  key={sector.category}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/65 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-black uppercase",
                        posStyle.bg,
                        posStyle.border,
                        posStyle.text,
                      )}
                    >
                      {sector.category}
                    </span>
                    <div>
                      <p className="font-heading text-xs font-bold uppercase text-foreground">
                        {sector.label}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        {sector.count} atletas (ideal ≥ {sector.recommendedMin})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {sector.status === "shortage" && (
                      <span
                        title="Setor com poucos jogadores"
                        className="inline-flex items-center gap-0.5 rounded-sm border border-tertiary/50 bg-tertiary/12 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-tertiary"
                      >
                        <AlertTriangle className="size-2.5" aria-hidden="true" />
                        <span>Carência</span>
                      </span>
                    )}
                    <span
                      className={cn(
                        "font-heading text-sm font-black tabular-nums",
                        getRatingTextColor(sector.averageOverall),
                      )}
                    >
                      {sector.averageOverall}
                    </span>
                  </div>
                </div>
              );
            })}

            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 w-full gap-1.5 border-secondary/45 bg-secondary/10 font-heading text-[10px] font-black uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
            >
              <Link href={`/app/federations/${federationId}/market`}>
                <Gavel className="size-3.5" aria-hidden="true" />
                <span>Reforçar no Mercado &amp; Leilões</span>
              </Link>
            </Button>
          </div>
        </section>

        {/* Histórico Auditável da Prancheta */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex items-center gap-2 border-b border-border/75 bg-card/65 px-4 py-3.5">
            <History className="size-4 text-muted-foreground" aria-hidden="true" />
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Histórico Recente
            </h2>
          </div>

          <ul className="divide-y divide-border/55 px-4 py-2">
            {squadState.auditLog.slice(0, 6).map((entry) => (
              <li key={entry.id} className="space-y-0.5 py-2.5">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                  <span className="truncate font-bold text-foreground/85">
                    {entry.actorName}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatAuditDate(entry.timestampIso)}
                  </span>
                </div>
                <p className="font-sans text-[11px] leading-snug text-muted-foreground">
                  {entry.summary}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
