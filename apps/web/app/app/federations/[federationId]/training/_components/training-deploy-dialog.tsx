"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  Dumbbell,
  Lock,
  SlidersHorizontal,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { Switch } from "@repo/ui/components/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  computeEffectiveDrillCycles,
  evaluateDrillEligibilityForPlayer,
  getCycleUnitLabel,
  getDrillsForStation,
  getPlayerActiveSession,
  getSessionAtStation,
  isIdealStationForPlayer,
  PES6_SPECIAL_SKILLS_CATALOG,
  TRAINING_DRILLS_CATALOG,
  TRAINING_STATION_MAP,
  TRAINING_STATIONS,
  type ClubTrainingState,
  type FederationTrainingPolicy,
  type TrainingDrillCategory,
  type TrainingStationId,
} from "./training-engine";
import type { DeployModalState } from "./use-federation-training";

interface TrainingDeployDialogProps {
  deployModal: DeployModalState | null;
  trainingState: ClubTrainingState | null;
  policy: FederationTrainingPolicy;
  onClose: () => void;
  onConfirmDeploy: (input: {
    playerId: string;
    stationId: TrainingStationId;
    drillId: string;
    accelerated: boolean;
  }) => void;
}

export function TrainingDeployDialog({
  deployModal,
  trainingState,
  policy,
  onClose,
  onConfirmDeploy,
}: TrainingDeployDialogProps) {
  const modalKey = deployModal
    ? `${deployModal.stationId}:${deployModal.playerId ?? "none"}`
    : "closed";

  return (
    <Dialog
      open={Boolean(deployModal && trainingState)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {deployModal && trainingState && (
        <TrainingDeployDialogBody
          key={modalKey}
          deployModal={deployModal}
          trainingState={trainingState}
          policy={policy}
          onClose={onClose}
          onConfirmDeploy={onConfirmDeploy}
        />
      )}
    </Dialog>
  );
}

interface TrainingDeployDialogBodyProps {
  deployModal: DeployModalState;
  trainingState: ClubTrainingState;
  policy: FederationTrainingPolicy;
  onClose: () => void;
  onConfirmDeploy: (input: {
    playerId: string;
    stationId: TrainingStationId;
    drillId: string;
    accelerated: boolean;
  }) => void;
}

function TrainingDeployDialogBody({
  deployModal,
  trainingState,
  policy,
  onClose,
  onConfirmDeploy,
}: TrainingDeployDialogBodyProps) {
  const [stationId, setStationId] = useState<TrainingStationId>(
    deployModal.stationId,
  );

  const availablePlayers = useMemo(() => {
    const free = trainingState.players.filter(
      (player) => !getPlayerActiveSession(trainingState, player.id),
    );
    return [...free].sort((a, b) => {
      const aFit = isIdealStationForPlayer(stationId, a) ? 1 : 0;
      const bFit = isIdealStationForPlayer(stationId, b) ? 1 : 0;
      return bFit - aFit || b.overall - a.overall;
    });
  }, [trainingState, stationId]);

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(() => {
    if (
      deployModal.playerId &&
      availablePlayers.some((p) => p.id === deployModal.playerId)
    ) {
      return deployModal.playerId;
    }
    return availablePlayers[0]?.id ?? "";
  });

  const effectivePlayer = useMemo(
    () =>
      availablePlayers.find((p) => p.id === selectedPlayerId) ??
      availablePlayers[0] ??
      null,
    [availablePlayers, selectedPlayerId],
  );

  const [categoryTab, setCategoryTab] = useState<TrainingDrillCategory>(() =>
    policy.allowStats ? "stats" : "special_skill",
  );
  const [showAllSpecialStars, setShowAllSpecialStars] = useState(false);

  const stationDrills = useMemo(
    () => getDrillsForStation(stationId, policy),
    [stationId, policy],
  );

  const stationSpecialStarsCount = useMemo(
    () => stationDrills.filter((d) => d.category === "special_skill").length,
    [stationDrills],
  );

  const drillsInCategory = useMemo(() => {
    if (categoryTab === "special_skill" && showAllSpecialStars && policy.allowSpecialSkills) {
      return TRAINING_DRILLS_CATALOG.filter(
        (drill) => drill.category === "special_skill",
      );
    }
    return stationDrills.filter((drill) => drill.category === categoryTab);
  }, [stationDrills, categoryTab, showAllSpecialStars, policy.allowSpecialSkills]);

  const [selectedDrillId, setSelectedDrillId] = useState<string>("");
  const [accelerated, setAccelerated] = useState(false);

  const evaluatedDrills = useMemo(() => {
    if (!effectivePlayer) return [];
    return drillsInCategory.map((drill) => {
      const baseEval = evaluateDrillEligibilityForPlayer({
        player: effectivePlayer,
        drill,
        policy,
      });
      const drillStationOccupied = Boolean(
        getSessionAtStation(trainingState, drill.stationId),
      );
      if (baseEval.eligible && drillStationOccupied) {
        return {
          drill,
          evaluation: {
            ...baseEval,
            eligible: false,
            reason: `Estação ${TRAINING_STATION_MAP[drill.stationId].shortName} já está ocupada no campo.`,
          },
        };
      }
      return { drill, evaluation: baseEval };
    });
  }, [drillsInCategory, effectivePlayer, policy, trainingState]);

  const activeDrillEntry = useMemo(() => {
    const matched = evaluatedDrills.find(
      (item) => item.drill.id === selectedDrillId && item.evaluation.eligible,
    );
    if (matched) return matched;
    const sameStation = evaluatedDrills.find(
      (item) =>
        item.drill.stationId === stationId && item.evaluation.eligible,
    );
    if (sameStation) return sameStation;
    return evaluatedDrills.find((item) => item.evaluation.eligible) ?? null;
  }, [evaluatedDrills, selectedDrillId, stationId]);

  const effectiveStationId = activeDrillEntry?.drill.stationId ?? stationId;
  const station = TRAINING_STATION_MAP[effectiveStationId];
  const baseEffectiveCycles = activeDrillEntry
    ? computeEffectiveDrillCycles({
        baseCycles: activeDrillEntry.drill.baseCycles,
        multiplier: policy.durationMultiplier,
        accelerated: false,
      })
    : 0;
  const finalCycles = activeDrillEntry
    ? computeEffectiveDrillCycles({
        baseCycles: activeDrillEntry.drill.baseCycles,
        multiplier: policy.durationMultiplier,
        accelerated,
      })
    : 0;
  const canAccelerateThisDrill = baseEffectiveCycles > 1;
  const cycleUnit = getCycleUnitLabel(policy.progressBy, finalCycles);

  const isPlayerIdealFit = effectivePlayer
    ? isIdealStationForPlayer(effectiveStationId, effectivePlayer)
    : false;

  const handleSubmit = () => {
    if (!effectivePlayer || !activeDrillEntry) return;
    onConfirmDeploy({
      playerId: effectivePlayer.id,
      stationId: activeDrillEntry.drill.stationId,
      drillId: activeDrillEntry.drill.id,
      accelerated: accelerated && canAccelerateThisDrill,
    });
  };

  return (
    <DialogContent className="max-h-[90vh] max-w-2xl gap-0 overflow-x-hidden overflow-y-auto border-border/85 bg-bento-card p-0 text-foreground scrollbar-thin">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-linear-to-r from-primary via-secondary to-quaternary"
      />

      <div className="min-w-0 space-y-5 p-5 sm:p-6">
        <DialogHeader className="space-y-1.5 text-left">
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <span className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/14 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
              <Dumbbell className="size-3" aria-hidden="true" />
              <span>Escalar em Estação</span>
            </span>
            <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-muted-foreground">
              {station.zoneLabel}
            </span>
          </div>
          <DialogTitle className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
            {station.name}
          </DialogTitle>
          <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
            {station.description}
          </DialogDescription>
        </DialogHeader>

        {/* Seletor Rápido de Estação Livre */}
        <div className="min-w-0 space-y-2">
          <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Estação no Gramado
          </p>
          <div
            role="group"
            aria-label="Selecionar estação de treino no gramado"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
          >
            {TRAINING_STATIONS.map((item) => {
              const occupied = Boolean(
                getSessionAtStation(trainingState, item.id),
              );
              const isSelected = item.id === effectiveStationId;
              const isIdeal =
                effectivePlayer &&
                isIdealStationForPlayer(item.id, effectivePlayer);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={occupied}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setStationId(item.id);
                    setSelectedDrillId("");
                    setShowAllSpecialStars(false);
                  }}
                  className={cn(
                    "flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    occupied
                      ? "cursor-not-allowed border-border/50 bg-background/40 opacity-45"
                      : isSelected
                        ? "cursor-pointer border-primary/70 bg-primary/15 text-foreground"
                        : "cursor-pointer border-border/75 bg-background/70 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  <span className="truncate font-heading text-[10px] font-black uppercase tracking-wider">
                    {item.shortName}
                  </span>
                  {occupied ? (
                    <Lock className="size-3 shrink-0" aria-hidden="true" />
                  ) : isIdeal ? (
                    <span className="shrink-0 rounded-sm bg-primary/20 px-1 py-0.5 font-mono text-[10px] font-bold uppercase text-primary">
                      Ideal
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Seletor de Atleta Disponível */}
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Atleta Disponível ({availablePlayers.length})
            </p>
            {effectivePlayer && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                  isPlayerIdealFit
                    ? "border-primary/45 bg-primary/14 text-primary"
                    : "border-border/80 bg-card text-muted-foreground",
                )}
              >
                {isPlayerIdealFit ? (
                  <>
                    <Sparkles className="size-2.5" aria-hidden="true" />
                    <span>Afinidade Ideal ({effectivePlayer.position})</span>
                  </>
                ) : (
                  <span>Treino Complementar ({effectivePlayer.position})</span>
                )}
              </span>
            )}
          </div>

          {availablePlayers.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/80 bg-background/50 p-3 font-sans text-xs text-muted-foreground">
              Todos os atletas do elenco já estão em sessões ativas no campo.
            </p>
          ) : (
            <div
              role="group"
              aria-label="Selecionar atleta disponível para a estação"
              className="scrollbar-thin flex min-w-0 gap-2 overflow-x-auto pb-1.5"
            >
              {availablePlayers.map((player) => {
                const isSelected = effectivePlayer?.id === player.id;
                const posStyle = getPlayerPositionStyle(player.position);
                const ideal = isIdealStationForPlayer(
                  effectiveStationId,
                  player,
                );
                return (
                  <button
                    key={player.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedPlayerId(player.id)}
                    className={cn(
                      "flex min-w-36 shrink-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary bg-primary/14 shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                        : "border-border/75 bg-background/70 hover:border-border hover:bg-card",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span
                          className={cn(
                            "rounded-sm border px-1 py-0.5 font-heading text-[10px] font-bold uppercase leading-none",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        {ideal && (
                          <span className="font-mono text-[10px] font-bold uppercase text-primary">
                            Ideal
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate font-heading text-xs font-black uppercase text-foreground">
                        {player.name}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "font-heading text-base font-black leading-none tabular-nums",
                        getRatingTextColor(player.overall),
                      )}
                    >
                      {player.overall}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Categoria: Stats Numéricos vs Estrelas Especiais */}
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Exercício da Estação
            </p>
            <div
              role="group"
              aria-label="Selecionar categoria de treino"
              className="flex items-center gap-1.5"
            >
              <button
                type="button"
                disabled={!policy.allowStats}
                aria-pressed={categoryTab === "stats"}
                onClick={() => {
                  setCategoryTab("stats");
                  setSelectedDrillId("");
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  !policy.allowStats
                    ? "cursor-not-allowed border-border/50 bg-background/40 text-muted-foreground/50"
                    : categoryTab === "stats"
                      ? "cursor-pointer border-secondary/60 bg-secondary/15 text-secondary"
                      : "cursor-pointer border-border/75 bg-background/70 text-muted-foreground hover:text-foreground",
                )}
              >
                <SlidersHorizontal className="size-3" aria-hidden="true" />
                <span>Atributos PES 6</span>
              </button>

              <button
                type="button"
                disabled={!policy.allowSpecialSkills}
                aria-pressed={categoryTab === "special_skill"}
                onClick={() => {
                  setCategoryTab("special_skill");
                  setSelectedDrillId("");
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  !policy.allowSpecialSkills
                    ? "cursor-not-allowed border-border/50 bg-background/40 text-muted-foreground/50"
                    : categoryTab === "special_skill"
                      ? "cursor-pointer border-quaternary/60 bg-quaternary/15 text-quaternary"
                      : "cursor-pointer border-border/75 bg-background/70 text-muted-foreground hover:text-foreground",
                )}
              >
                <Star className="size-3" aria-hidden="true" />
                <span>
                  Estrelas ({stationSpecialStarsCount}/
                  {PES6_SPECIAL_SKILLS_CATALOG.length})
                </span>
              </button>
            </div>
          </div>

          {categoryTab === "special_skill" && policy.allowSpecialSkills && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-quaternary/30 bg-quaternary/8 px-3 py-2">
              <p className="font-sans text-[11px] text-muted-foreground">
                {showAllSpecialStars
                  ? `Exibindo todas as ${PES6_SPECIAL_SKILLS_CATALOG.length} estrelas especiais do PES 6 (selecionar uma estrela ajusta a estação automaticamente).`
                  : `Mostrando ${stationSpecialStarsCount} de ${PES6_SPECIAL_SKILLS_CATALOG.length} estrelas PES 6 ligadas à estação ${station.shortName}.`}
              </p>
              <button
                type="button"
                aria-pressed={showAllSpecialStars}
                onClick={() => setShowAllSpecialStars((prev) => !prev)}
                className="shrink-0 cursor-pointer rounded-sm border border-quaternary/45 bg-background/80 px-2 py-1 font-heading text-[10px] font-black uppercase tracking-wider text-quaternary transition-colors hover:bg-quaternary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showAllSpecialStars
                  ? "Só desta estação"
                  : `Ver todas (${PES6_SPECIAL_SKILLS_CATALOG.length} ★)`}
              </button>
            </div>
          )}

          <div
            role="group"
            aria-label="Selecionar exercício específico de treino"
            className={cn(
              "grid grid-cols-1 gap-2.5",
              showAllSpecialStars &&
                categoryTab === "special_skill" &&
                "max-h-[340px] overflow-y-auto pr-1 scrollbar-thin",
            )}
          >
            {evaluatedDrills.map(({ drill, evaluation }) => {
              const isSelected = activeDrillEntry?.drill.id === drill.id;
              const cycles = computeEffectiveDrillCycles({
                baseCycles: drill.baseCycles,
                multiplier: policy.durationMultiplier,
                accelerated:
                  accelerated &&
                  computeEffectiveDrillCycles({
                    baseCycles: drill.baseCycles,
                    multiplier: policy.durationMultiplier,
                  }) > 1,
              });
              const unit = getCycleUnitLabel(policy.progressBy, cycles);
              const isStar = drill.category === "special_skill";

              return (
                <button
                  key={drill.id}
                  type="button"
                  disabled={!evaluation.eligible}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedDrillId(drill.id);
                    if (drill.stationId !== stationId) {
                      setStationId(drill.stationId);
                    }
                  }}
                  className={cn(
                    "flex w-full flex-col gap-2.5 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    !evaluation.eligible
                      ? "cursor-not-allowed border-border/55 bg-background/45 opacity-55"
                      : isSelected
                        ? isStar
                          ? "cursor-pointer border-quaternary/80 bg-quaternary/12 shadow-[0_0_20px_color-mix(in_srgb,var(--quaternary)_16%,transparent)]"
                          : "cursor-pointer border-primary/80 bg-primary/12 shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_16%,transparent)]"
                        : "cursor-pointer border-border/80 bg-background/70 hover:border-border hover:bg-card/85",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isStar && (
                          <Star
                            className="size-3.5 shrink-0 fill-current text-quaternary"
                            aria-hidden="true"
                          />
                        )}
                        <p className="font-heading text-sm font-black uppercase tracking-tight text-foreground">
                          {drill.name}
                        </p>
                        {showAllSpecialStars && isStar && (
                          <span className="rounded-sm border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-muted-foreground">
                            {TRAINING_STATION_MAP[drill.stationId].shortName}
                          </span>
                        )}
                      </div>
                      <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
                        {drill.fieldDescription}
                      </p>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-border/80 bg-card px-2 py-0.5 font-mono text-[10px] font-bold text-foreground tabular-nums">
                      <Clock
                        className="size-3 text-secondary"
                        aria-hidden="true"
                      />
                      <span>
                        {cycles} {unit}
                      </span>
                    </span>
                  </div>

                  {/* Projeção Real de Evolução para o Atleta */}
                  {evaluation.eligible ? (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {isStar ? (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/45 bg-quaternary/15 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary">
                          <Sparkles className="size-3" aria-hidden="true" />
                          <span>Desbloqueia {drill.shortLabel}</span>
                        </span>
                      ) : (
                        evaluation.effectiveDeltas.map((delta) => (
                          <span
                            key={delta.key}
                            className="inline-flex items-center gap-1 rounded-sm border border-primary/35 bg-background/80 px-2 py-0.5 font-mono text-[10px] tabular-nums"
                          >
                            <span className="text-muted-foreground">
                              {delta.label}:
                            </span>
                            <span className="font-bold text-foreground">
                              {delta.before}
                            </span>
                            <ArrowRight
                              className="size-2.5 text-primary"
                              aria-hidden="true"
                            />
                            <span className="font-black text-primary">
                              {delta.after}
                            </span>
                            {delta.gain > 0 && (
                              <span className="text-[10px] font-bold text-primary">
                                (+{delta.gain})
                              </span>
                            )}
                          </span>
                        ))
                      )}

                      {effectivePlayer &&
                        evaluation.projectedOverall > effectivePlayer.overall && (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/45 bg-quaternary/14 px-2 py-0.5 font-heading text-[10px] font-black uppercase text-quaternary tabular-nums">
                            OVR {effectivePlayer.overall} →{" "}
                            {evaluation.projectedOverall}
                          </span>
                        )}
                    </div>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 font-sans text-[11px] font-medium text-tertiary">
                      <Lock className="size-3 shrink-0" aria-hidden="true" />
                      <span>{evaluation.reason}</span>
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggle de Regime Intensivo com contraste WCAG >= 3:1 no estado desligado */}
        {activeDrillEntry && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/70 px-4 py-3">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-quaternary/45 bg-quaternary/12 text-quaternary">
                <Zap className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                  Regime Intensivo (Acelerar -1{" "}
                  {getCycleUnitLabel(policy.progressBy, 1)})
                </p>
                <p className="font-sans text-[11px] text-muted-foreground">
                  {canAccelerateThisDrill
                    ? `Reduz a duração de ${baseEffectiveCycles} para ${baseEffectiveCycles - 1} ${getCycleUnitLabel(policy.progressBy, baseEffectiveCycles - 1)}, elevando a intensidade do CT.`
                    : "Este exercício já está na duração mínima de 1 ciclo."}
                </p>
              </div>
            </div>
            <Switch
              aria-label="Ativar regime intensivo de treino"
              checked={accelerated && canAccelerateThisDrill}
              disabled={!canAccelerateThisDrill}
              onCheckedChange={setAccelerated}
              className="border border-border/90 data-[state=unchecked]:bg-muted [&>span]:data-[state=unchecked]:bg-muted-foreground"
            />
          </div>
        )}

        <DialogFooter className="gap-2 border-t border-border/70 pt-4 sm:justify-between">
          <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground tabular-nums">
            {activeDrillEntry && effectivePlayer ? (
              <span>
                {effectivePlayer.name} • {station.shortName} • {finalCycles}{" "}
                {cycleUnit}
              </span>
            ) : (
              <span>Selecione um atleta e exercício elegíveis</span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 cursor-pointer border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={!effectivePlayer || !activeDrillEntry}
              onClick={handleSubmit}
              className="h-9 cursor-pointer gap-1.5 bg-primary px-5 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_20px_color-mix(in_srgb,var(--primary)_28%,transparent)] hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-45"
            >
              <Dumbbell className="size-3.5" aria-hidden="true" />
              <span>Colocar em Campo</span>
            </Button>
          </div>
        </DialogFooter>
      </div>
    </DialogContent>
  );
}
