"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Star,
  Trash2,
  Zap,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/ui/sheet";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  getCycleUnitLabel,
  getPlayerGroupAverage,
  PES6_ATTRIBUTE_GROUPS,
  PES6_ATTRIBUTES_CATALOG,
  PES6_SPECIAL_SKILL_MAP,
  recalculatePlayerOverall,
  TRAINING_STATION_MAP,
  type FederationTrainingPolicy,
  type Pes6AttributeKey,
  type Pes6Attributes,
  type TrainingRosterPlayer,
  type TrainingSession,
} from "./training-engine";

interface TrainingSessionSheetProps {
  session: TrainingSession | null;
  player: TrainingRosterPlayer | null;
  policy: FederationTrainingPolicy;
  canManage: boolean;
  onClose: () => void;
  onAccelerate: (sessionId: string) => void;
  onCancel: (sessionId: string) => void;
  onComplete: (sessionId: string) => void;
}

export function TrainingSessionSheet({
  session,
  player,
  policy,
  canManage,
  onClose,
  onAccelerate,
  onCancel,
  onComplete,
}: TrainingSessionSheetProps) {
  const isOpen = Boolean(session && player);

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {session && player && (
        <SheetContent
          side="right"
          className="w-full overflow-y-auto border-border/85 bg-bento-card p-0 text-foreground scrollbar-thin sm:max-w-lg"
        >
          <TrainingSessionSheetBody
            key={session.id}
            session={session}
            player={player}
            policy={policy}
            canManage={canManage}
            onAccelerate={onAccelerate}
            onCancel={onCancel}
            onComplete={onComplete}
          />
        </SheetContent>
      )}
    </Sheet>
  );
}

interface TrainingSessionSheetBodyProps {
  session: TrainingSession;
  player: TrainingRosterPlayer;
  policy: FederationTrainingPolicy;
  canManage: boolean;
  onAccelerate: (sessionId: string) => void;
  onCancel: (sessionId: string) => void;
  onComplete: (sessionId: string) => void;
}

function TrainingSessionSheetBody({
  session,
  player,
  policy,
  canManage,
  onAccelerate,
  onCancel,
  onComplete,
}: TrainingSessionSheetBodyProps) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const keepButtonRef = useRef<HTMLButtonElement | null>(null);
  const cancelTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (confirmingCancel) {
      keepButtonRef.current?.focus();
    }
  }, [confirmingCancel]);

  const station = TRAINING_STATION_MAP[session.stationId];
  const posStyle = getPlayerPositionStyle(player.position);
  const isReady = session.status === "ready_to_claim";
  const isStarDrill = session.category === "special_skill";
  const canAccelerate =
    canManage &&
    session.status === "in_progress" &&
    !session.accelerated &&
    session.cyclesRequired > 1;

  const deltaByKey = new Map<Pes6AttributeKey, number>(
    session.statDeltas.map((item) => [item.key, item.delta]),
  );

  const projectedAttributes: Pes6Attributes = { ...player.attributes };
  for (const item of session.statDeltas) {
    projectedAttributes[item.key] = Math.min(
      policy.maxAttributeCap,
      player.attributes[item.key] + item.delta,
    );
  }
  const projectedSkills =
    session.unlocksSkillId &&
    !player.specialSkills.includes(session.unlocksSkillId)
      ? [...player.specialSkills, session.unlocksSkillId]
      : player.specialSkills;

  const projectedOverall = Math.max(
    player.overall,
    recalculatePlayerOverall({
      positionCategory: player.positionCategory,
      attributes: projectedAttributes,
      specialSkills: projectedSkills,
      baseOverall: player.baseOverall,
    }),
  );

  const cycleUnit = getCycleUnitLabel(policy.progressBy, session.cyclesRequired);
  const cyclePrefix = policy.progressBy === "calendar_week" ? "S" : "R";

  const handleDismissCancelConfirm = () => {
    setConfirmingCancel(false);
    requestAnimationFrame(() => {
      cancelTriggerRef.current?.focus();
    });
  };

  return (
    <div className="flex flex-col">
      <div
        aria-hidden="true"
        className={cn(
          "h-1 w-full bg-linear-to-r",
          isReady
            ? "from-primary via-quaternary to-primary"
            : isStarDrill
              ? "from-quaternary via-secondary to-transparent"
              : "from-primary via-secondary to-transparent",
        )}
      />

      <div className="space-y-5 p-5 sm:p-6">
        <SheetHeader className="space-y-2 text-left">
          <div className="flex flex-wrap items-center gap-1.5 pr-6">
            <span className="rounded-sm border border-primary/40 bg-primary/14 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
              {station.shortName}
            </span>
            <span
              className={cn(
                "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                posStyle.bg,
                posStyle.border,
                posStyle.text,
              )}
            >
              {player.position}
            </span>
            {session.accelerated && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/45 bg-quaternary/15 px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase text-quaternary">
                <Zap className="size-2.5" aria-hidden="true" />
                <span>Intensivo</span>
              </span>
            )}
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <SheetTitle className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                #{player.shirtNumber} {player.name}
              </SheetTitle>
              <SheetDescription className="mt-0.5 font-sans text-xs text-muted-foreground">
                {session.drillName} • {player.age} anos
              </SheetDescription>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-1.5 tabular-nums">
              <span
                className={cn(
                  "font-heading text-2xl font-black leading-none",
                  getRatingTextColor(player.overall),
                )}
              >
                {player.overall}
              </span>
              {projectedOverall > player.overall && (
                <>
                  <ArrowRight
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span className="font-heading text-2xl font-black leading-none text-primary">
                    {projectedOverall}
                  </span>
                </>
              )}
            </div>
          </div>
        </SheetHeader>

        {/* Progresso por Rodada / Semana */}
        <div className="space-y-3 rounded-xl border border-border/80 bg-background/75 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Evolução do Ciclo ({session.cyclesRequired} {cycleUnit})
            </span>
            <span
              className={cn(
                "font-mono text-xs font-bold tabular-nums",
                isReady ? "text-primary" : "text-secondary",
              )}
            >
              {session.cyclesCompleted}/{session.cyclesRequired} concluídos
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: session.cyclesRequired }).map((_, idx) => {
              const done = idx < session.cyclesCompleted;
              const cycleNum = session.startedCycleNumber + idx;
              return (
                <div
                  key={`${session.id}-step-${idx}`}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-lg border py-2 text-center font-mono text-[10px] font-bold tabular-nums",
                    done
                      ? "border-primary/55 bg-primary/14 text-primary"
                      : "border-border/75 bg-card/70 text-muted-foreground",
                  )}
                >
                  <span>
                    {cyclePrefix}
                    {cycleNum}
                  </span>
                  <span className="mt-0.5 text-[10px]">
                    {done ? "OK" : "Pend."}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Ações da Sessão */}
          {canManage && (
            <div className="flex flex-col gap-2 border-t border-border/70 pt-3">
              {isReady ? (
                <Button
                  type="button"
                  onClick={() => onComplete(session.id)}
                  className="h-10 w-full cursor-pointer gap-2 bg-primary font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_24px_color-mix(in_srgb,var(--primary)_30%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>Homologar &amp; Aplicar Evolução</span>
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {canAccelerate && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onAccelerate(session.id)}
                      className="h-9 flex-1 cursor-pointer gap-1.5 border-quaternary/50 bg-quaternary/12 font-heading text-[10px] font-black uppercase tracking-widest text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                    >
                      <Zap className="size-3.5" aria-hidden="true" />
                      <span>
                        Acelerar (-1 {getCycleUnitLabel(policy.progressBy, 1)})
                      </span>
                    </Button>
                  )}

                  {!confirmingCancel ? (
                    <Button
                      ref={cancelTriggerRef}
                      type="button"
                      variant="outline"
                      onClick={() => setConfirmingCancel(true)}
                      className="h-9 cursor-pointer gap-1.5 border-tertiary/45 bg-tertiary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-tertiary hover:bg-tertiary/20 hover:text-tertiary"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      <span>Cancelar Treino</span>
                    </Button>
                  ) : (
                    <div
                      role="group"
                      aria-label={`Confirmar cancelamento do treino de ${player.name}`}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-tertiary/55 bg-tertiary/12 px-3 py-2"
                    >
                      <span className="inline-flex items-center gap-1.5 font-sans text-[11px] font-medium text-foreground">
                        <AlertTriangle
                          className="size-3.5 shrink-0 text-tertiary"
                          aria-hidden="true"
                        />
                        <span>Retirar atleta e liberar vaga?</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          ref={keepButtonRef}
                          type="button"
                          onClick={handleDismissCancelConfirm}
                          className="cursor-pointer rounded-sm border border-border/80 bg-card px-2.5 py-1 font-heading text-[10px] font-bold uppercase text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Manter
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancel(session.id)}
                          className="cursor-pointer rounded-sm bg-tertiary px-2.5 py-1 font-heading text-[10px] font-black uppercase text-tertiary-foreground hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Confirmar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Estrelas Especiais PES 6 */}
        <div className="space-y-2.5 rounded-xl border border-border/80 bg-card/65 p-4">
          <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Estrelas Especiais PES 6 ({player.specialSkills.length})
          </h3>

          <div className="flex flex-wrap gap-1.5">
            {player.specialSkills.map((skillId) => (
              <span
                key={skillId}
                className="inline-flex items-center gap-1 rounded-md border border-quaternary/45 bg-quaternary/12 px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary"
              >
                <Star className="size-3 fill-current" aria-hidden="true" />
                <span>{PES6_SPECIAL_SKILL_MAP[skillId]?.label ?? skillId}</span>
              </span>
            ))}

            {isStarDrill &&
              session.unlocksSkillId &&
              !player.specialSkills.includes(session.unlocksSkillId) && (
                <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-primary/70 bg-primary/14 px-2 py-1 font-heading text-[10px] font-black uppercase tracking-wider text-primary">
                  <Sparkles className="size-3" aria-hidden="true" />
                  <span>
                    {isReady ? "Desbloqueando:" : "Em Treino:"}{" "}
                    {PES6_SPECIAL_SKILL_MAP[session.unlocksSkillId]?.label ??
                      session.unlocksSkillId}
                  </span>
                </span>
              )}

            {player.specialSkills.length === 0 && !isStarDrill && (
              <p className="font-sans text-xs text-muted-foreground">
                Nenhuma estrela especial desbloqueada ainda.
              </p>
            )}
          </div>
        </div>

        {/* Raio-X Completo de Atributos PES 6 com Destaque do Ganho Projetado */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Projeção de Atributos PES 6
            </h3>
            {session.statDeltas.length > 0 && (
              <span className="font-mono text-[10px] font-bold text-primary">
                {session.statDeltas.length} atributos em evolução
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {PES6_ATTRIBUTE_GROUPS.map((group) => {
              const groupAttrs = PES6_ATTRIBUTES_CATALOG.filter(
                (attr) => attr.group === group.key,
              );
              const hasBoostedAttr = groupAttrs.some((attr) =>
                deltaByKey.has(attr.key),
              );
              const avgBefore = getPlayerGroupAverage(
                player.attributes,
                group.key,
              );
              const avgAfter = getPlayerGroupAverage(
                projectedAttributes,
                group.key,
              );

              return (
                <div
                  key={group.key}
                  className={cn(
                    "rounded-xl border p-3.5 transition-colors",
                    hasBoostedAttr
                      ? "border-primary/45 bg-primary/6"
                      : "border-border/75 bg-background/60",
                  )}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                      {group.label}
                    </span>
                    <div className="flex items-center gap-1.5 font-heading text-sm font-black tabular-nums">
                      <span className={getRatingTextColor(avgBefore)}>
                        {avgBefore}
                      </span>
                      {avgAfter > avgBefore && (
                        <>
                          <ArrowRight
                            className="size-3 text-primary"
                            aria-hidden="true"
                          />
                          <span className="text-primary">{avgAfter}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {groupAttrs.map((attr) => {
                      const before = player.attributes[attr.key];
                      const after = projectedAttributes[attr.key];
                      const gain = after - before;
                      const ratingStyle = getRatingStyle(after);

                      return (
                        <div key={attr.key} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span
                              className={cn(
                                "font-sans",
                                gain > 0
                                  ? "font-bold text-foreground"
                                  : "text-muted-foreground",
                              )}
                            >
                              {attr.label}
                            </span>
                            <div className="flex items-center gap-1.5 font-mono font-bold tabular-nums">
                              <span className={getRatingTextColor(before)}>
                                {before}
                              </span>
                              {gain > 0 && (
                                <>
                                  <ArrowRight
                                    className="size-2.5 text-primary"
                                    aria-hidden="true"
                                  />
                                  <span className="text-primary">{after}</span>
                                  <span className="rounded-sm bg-primary/20 px-1 text-[10px] text-primary">
                                    +{gain}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div
                            aria-hidden="true"
                            className="relative h-1.5 w-full overflow-hidden rounded-full bg-card"
                          >
                            {gain > 0 && (
                              <div
                                className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-primary/70"
                                style={{ transform: `scaleX(${after / 99})` }}
                              />
                            )}
                            <div
                              className={cn(
                                "relative h-full w-full origin-left rounded-full",
                                ratingStyle.bg,
                              )}
                              style={{ transform: `scaleX(${before / 99})` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
