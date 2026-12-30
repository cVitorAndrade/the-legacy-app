"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  Compass,
  Crown,
  Gamepad2,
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
import type {
  Pes6TeamSettingLevel,
  SquadTeamSettings364BApi,
} from "../../../../../../types/squad";
import {
  computeSquadKpiSummary,
  formatAuditTimestampInTimezone,
  formatOverallDecimal,
  GAME_PLAN_META,
  getSetPieceRoleTopStatHint,
  isCbOverlapQuickStrategyActive,
  isCenterBackRoleCode,
  PES6_QUICK_STRATEGY_BUTTONS,
  PES6_QUICK_STRATEGY_OPTIONS,
  PES6_TEAM_SETTINGS_META,
  SET_PIECE_ROLE_LABELS,
  type ClubSquadState,
  type GamePlanId,
  type SectorDepthEntry,
  type SetPieceRoleKey,
  type SquadGamePlanUi,
  type SquadPlayer,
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
  federationTimezone: string;
  squadState: ClubSquadState;
  activePlan: SquadGamePlanUi;
  sectorDepth: SectorDepthEntry[];
  canManage: boolean;
  isSaving: boolean;
  onSwitchPlan: (planId: GamePlanId) => void;
  onPromotePlanToPrimary: (sourcePlanId: "plan_b" | "plan_c") => void;
  onUpdateSetPiece: (role: SetPieceRoleKey, playerId: string) => void;
  onAutoAssignSetPieces: () => void;
  onUpdateTeamSettings: (patch: Partial<SquadTeamSettings364BApi>) => void;
  onUpdateQuickStrategy: (buttonIndex: 0 | 1 | 2 | 3, code: number) => void;
  onUpdateCbOverlap: (starterIndex: number) => void;
  onUpdateStrategyAuto: (strategyAuto: boolean) => void;
  onJumpToPitch: () => void;
}

export function SquadStrategyView({
  federationId,
  federationTimezone,
  squadState,
  activePlan,
  sectorDepth,
  canManage,
  isSaving,
  onSwitchPlan,
  onPromotePlanToPrimary,
  onUpdateSetPiece,
  onAutoAssignSetPieces,
  onUpdateTeamSettings,
  onUpdateQuickStrategy,
  onUpdateCbOverlap,
  onUpdateStrategyAuto,
  onJumpToPitch,
}: SquadStrategyViewProps) {
  const controlsDisabled = !canManage || isSaving;
  const playerMap = new Map<string, SquadPlayer>(
    squadState.players.map((p) => [p.id, p]),
  );

  const starters = squadState.starterPlayerIds
    .map((id) => playerMap.get(id))
    .filter((p): p is SquadPlayer => Boolean(p));

  // Regra: SQD-TAC-01 (A16-05, A16-11, D2) — CB Overlap sempre vinculado ao Plano A (Normal) e ao código 6
  const cbOverlapStrategyActive = isCbOverlapQuickStrategyActive(
    squadState.quickStrategies,
  );
  const cbEligibleSlots = squadState.plans.plan_a.slots.filter(
    (slot) =>
      slot.slotIndex >= 1 &&
      slot.slotIndex <= 10 &&
      isCenterBackRoleCode(slot.roleCode) &&
      slot.playerId !== null,
  );

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Coluna Principal: Ajustes A/B/C + Estratégias Rápidas + Bolas Paradas */}
      <div className="space-y-5 xl:col-span-8">
        {/* 1. Ajustes Coletivos do Plano Ativo (PES 6: A / B / C por plano) */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/65 px-5 py-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal
                className="size-4 text-secondary"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Ajustes Coletivos PES 6 — {activePlan.shortLabel} (
                  {activePlan.pes6Name})
                </h2>
                <p className="font-sans text-[11px] text-muted-foreground">
                  Configurações gravadas diretamente no bloco de 82 bytes deste
                  plano (`A`, `B` ou `C`).
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            {PES6_TEAM_SETTINGS_META.map((setting) => {
              const currentLevel = activePlan.teamSettings[setting.key];
              return (
                <div
                  key={setting.key}
                  className="space-y-2 rounded-xl border border-border/75 bg-background/65 p-3.5"
                >
                  <span
                    id={`team-setting-${setting.key}`}
                    className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    {setting.label}
                  </span>
                  <div
                    role="group"
                    aria-labelledby={`team-setting-${setting.key}`}
                    className="grid grid-cols-3 gap-1.5"
                  >
                    {(["A", "B", "C"] as Pes6TeamSettingLevel[]).map(
                      (level) => {
                        const isSelected = currentLevel === level;
                        return (
                          <button
                            key={level}
                            type="button"
                            disabled={controlsDisabled}
                            aria-pressed={isSelected}
                            onClick={() =>
                              onUpdateTeamSettings({ [setting.key]: level })
                            }
                            className={cn(
                              "cursor-pointer rounded-lg border px-2 py-2 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                              isSelected
                                ? "border-secondary/65 bg-secondary/15 text-secondary"
                                : "border-border/75 bg-card text-muted-foreground hover:border-border hover:text-foreground",
                            )}
                          >
                            {setting.levels[level]}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Estratégias Rápidas D-Pad PES 6 (○, ×, △, □) + CB Overlap + Auto/Manual */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/65 px-5 py-4">
            <div className="flex items-center gap-2">
              <Gamepad2 className="size-4 text-primary" aria-hidden="true" />
              <div>
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Estratégias Rápidas PES 6 (Botões ○ × △ □)
                </h2>
                <p className="font-sans text-[11px] text-muted-foreground">
                  Configuração do clube gravada nos offsets `+102..+107` da
                  `.opt` (válida nos 3 planos).
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Modo de acionamento das estratégias"
              className="inline-flex rounded-lg border border-border/80 bg-background/80 p-0.5"
            >
              <button
                type="button"
                disabled={controlsDisabled}
                aria-pressed={!squadState.strategyAuto}
                onClick={() => onUpdateStrategyAuto(false)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                  !squadState.strategyAuto
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Manual
              </button>
              <button
                type="button"
                disabled={controlsDisabled}
                aria-pressed={squadState.strategyAuto}
                onClick={() => onUpdateStrategyAuto(true)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                  squadState.strategyAuto
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Automático
              </button>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PES6_QUICK_STRATEGY_BUTTONS.map((btn) => {
                const currentCode = squadState.quickStrategies[btn.index];
                const meta = PES6_QUICK_STRATEGY_OPTIONS.find(
                  (o) => o.code === currentCode,
                );
                return (
                  <div
                    key={btn.index}
                    className="space-y-2 rounded-xl border border-border/75 bg-background/65 p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-full border border-primary/50 bg-primary/12 font-mono text-xs font-black text-primary">
                        {btn.symbol}
                      </span>
                      <span className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                        {btn.label}
                      </span>
                    </div>

                    <Select
                      value={String(currentCode)}
                      disabled={controlsDisabled}
                      onValueChange={(val) =>
                        onUpdateQuickStrategy(btn.index, Number(val))
                      }
                    >
                      <SelectTrigger
                        aria-label={`Estratégia do ${btn.label}`}
                        className="h-9 border-border/80 bg-card text-xs font-semibold"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                        {PES6_QUICK_STRATEGY_OPTIONS.map((opt) => (
                          <SelectItem key={opt.code} value={String(opt.code)}>
                            {opt.code} · {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {meta && (
                      <p className="font-sans text-[11px] leading-snug text-muted-foreground">
                        {meta.description}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Seletor de Zagueiro Surpresa (CB Overlap) */}
            <div className="flex flex-col gap-2.5 rounded-xl border border-border/75 bg-background/65 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <h3 className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                  Zagueiro Surpresa (CB Overlap)
                </h3>
                <p className="font-sans text-[11px] text-muted-foreground">
                  Vinculado aos zagueiros (CB/SW) do{" "}
                  <strong className="text-foreground">Plano A (Normal)</strong>{" "}
                  quando a estratégia código 6 está atribuída a um botão rápido.
                </p>
                {!cbOverlapStrategyActive && (
                  <p className="font-sans text-[11px] font-medium text-quaternary">
                    Atribua o código 6 (CB Overlap) em ○, ×, △ ou □ acima para
                    habilitar esta seleção.
                  </p>
                )}
              </div>
              <Select
                value={String(
                  cbOverlapStrategyActive
                    ? squadState.cbOverlapStarterIndex
                    : 0,
                )}
                disabled={controlsDisabled || !cbOverlapStrategyActive}
                onValueChange={(val) => onUpdateCbOverlap(Number(val))}
              >
                <SelectTrigger
                  aria-label="Selecionar zagueiro para CB Overlap"
                  className="h-9 min-w-[220px] border-border/80 bg-card text-xs font-semibold"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                  <SelectItem value="0">Desativado (Nenhum)</SelectItem>
                  {cbEligibleSlots.map((slot) => {
                    const p = slot.playerId
                      ? playerMap.get(slot.playerId)
                      : null;
                    return (
                      <SelectItem
                        key={slot.slotIndex}
                        value={String(slot.slotIndex)}
                      >
                        #{p?.shirtNumber ?? slot.slotIndex}{" "}
                        {p?.name ?? `Slot ${slot.slotIndex}`} ({slot.role})
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>
        </section>

        {/* 3. Capitão & Cobradores de Bola Parada (nível clube — offsets +111..+116) */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/65 px-5 py-4">
            <div className="flex items-center gap-2">
              <Crown className="size-4 text-quaternary" aria-hidden="true" />
              <div>
                <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  Capitão &amp; Bolas Paradas do Clube
                </h2>
                <p className="font-sans text-[11px] text-muted-foreground">
                  Compartilhado entre os 3 planos (como no bloco de 364B do PES
                  6). Escolha entre os 11 titulares.
                </p>
              </div>
            </div>

            {canManage && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={onAutoAssignSetPieces}
                className="h-8 cursor-pointer gap-1.5 border-primary/50 bg-primary/10 px-3 font-heading text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/20 hover:text-primary"
              >
                <Wand2 className="size-3.5" aria-hidden="true" />
                <span>Auto-Definir Cobradores</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
            {SET_PIECE_KEYS.map((roleKey) => {
              const meta = SET_PIECE_ROLE_LABELS[roleKey];
              const assignedId = squadState.setPieces[roleKey] ?? "";
              const assignedPlayer = assignedId
                ? (playerMap.get(assignedId) ?? null)
                : null;

              return (
                <div
                  key={roleKey}
                  className="flex flex-col gap-2.5 rounded-xl border border-border/75 bg-background/65 p-3.5"
                >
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

                  <Select
                    value={assignedId}
                    disabled={controlsDisabled || starters.length === 0}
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
                          #{player.shirtNumber} {player.name} ({player.position}
                          ) — {getSetPieceRoleTopStatHint(player, roleKey)}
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
      </div>

      {/* Coluna Lateral: Planos A/B/C + Profundidade por Setor + Log Real */}
      <div className="space-y-5 xl:col-span-4">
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
              const isPrimaryPlan = meta.id === "plan_a";
              const planKpi = computeSquadKpiSummary({
                ...squadState,
                activePlanId: meta.id,
              });
              const displayOverall = isPrimaryPlan
                ? planKpi.startingOverall
                : planKpi.startingEffectiveOverall;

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
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                          {plan.name}
                        </p>
                        {isPrimaryPlan && (
                          <span className="rounded-sm border border-primary/50 bg-primary/14 px-1.5 py-0.5 font-heading text-[8px] font-black uppercase tracking-wider text-primary">
                            Principal (.opt)
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {plan.formationId === "custom"
                          ? "Personalizada"
                          : plan.formationId}{" "}
                        • Lin:{plan.teamSettings.backLine} · Pre:
                        {plan.teamSettings.pressure} · Imp:
                        {plan.teamSettings.offsideTrap} · CA:
                        {plan.teamSettings.counterAttack}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end tabular-nums">
                      <span
                        className={cn(
                          "font-heading text-xl font-black leading-none",
                          getRatingTextColor(displayOverall),
                        )}
                      >
                        {formatOverallDecimal(displayOverall)}
                      </span>
                      <span className="font-mono text-[9px] uppercase text-muted-foreground">
                        {isPrimaryPlan ? "XI Nat." : "Tát."}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/55 pt-2">
                    <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                      ATA {planKpi.attackRating} • MEI {planKpi.midfieldRating}{" "}
                      • DEF {planKpi.defenseRating}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {!isPrimaryPlan && canManage && (
                        <button
                          type="button"
                          disabled={isSaving}
                          aria-label={`Tornar ${plan.shortLabel} o Plano Principal (trocar com Plano A)`}
                          onClick={() =>
                            onPromotePlanToPrimary(
                              meta.id as "plan_b" | "plan_c",
                            )
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-secondary/50 bg-secondary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary hover:bg-secondary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-45"
                        >
                          <ArrowLeftRight
                            className="size-2.5"
                            aria-hidden="true"
                          />
                          <span>Tornar Principal</span>
                        </button>
                      )}
                      {!isSelected ? (
                        <button
                          type="button"
                          disabled={isSaving}
                          aria-label={`${canManage ? "Editar" : "Visualizar"} ${plan.shortLabel}`}
                          onClick={() => onSwitchPlan(meta.id)}
                          className="cursor-pointer rounded-md border border-border/80 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-primary/55 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {canManage ? "Editar" : "Visualizar"}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-heading text-[10px] font-black uppercase tracking-wider text-primary">
                          <Sparkles className="size-3" aria-hidden="true" />
                          <span>Em edição</span>
                        </span>
                      )}
                    </div>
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
            <Shield
              className="size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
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
                      <span className="inline-flex items-center gap-0.5 rounded-sm border border-tertiary/50 bg-tertiary/12 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-tertiary">
                        <AlertTriangle
                          className="size-2.5"
                          aria-hidden="true"
                        />
                        <span>Carência</span>
                      </span>
                    )}
                    <span
                      className={cn(
                        "font-heading text-sm font-black tabular-nums",
                        sector.count > 0
                          ? getRatingTextColor(sector.averageOverall)
                          : "text-muted-foreground",
                      )}
                    >
                      {sector.count > 0
                        ? formatOverallDecimal(sector.averageOverall)
                        : "—"}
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

        {/* Histórico Real Auditável */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/65 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <History
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Auditoria Recente
              </h2>
            </div>
            <span className="font-mono text-[9px] text-muted-foreground">
              {federationTimezone}
            </span>
          </div>

          {squadState.auditLog.length === 0 ? (
            <p className="p-4 font-sans text-xs text-muted-foreground">
              Nenhuma alteração tática ou de camisa registrada ainda nesta
              temporada.
            </p>
          ) : (
            <ul className="divide-y divide-border/55 px-4 py-2">
              {squadState.auditLog.slice(0, 8).map((entry) => (
                <li key={entry.id} className="space-y-0.5 py-2.5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                    <span className="truncate font-bold text-foreground/85">
                      {entry.actorName}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatAuditTimestampInTimezone(
                        entry.timestampIso,
                        federationTimezone,
                      )}
                    </span>
                  </div>
                  <p className="font-sans text-[11px] leading-snug text-muted-foreground">
                    {entry.summary}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
