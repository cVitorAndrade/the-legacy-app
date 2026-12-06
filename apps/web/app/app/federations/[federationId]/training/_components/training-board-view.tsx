"use client";

import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCode2,
  History,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { getPlayerPositionStyle } from "../../../../../../lib/utils";
import {
  getCycleUnitLabel,
  TRAINING_STATION_MAP,
  type ClubTrainingState,
  type FederationTrainingPolicy,
  type TrainingSession,
} from "./training-engine";

interface TrainingBoardViewProps {
  trainingState: ClubTrainingState;
  activeSessions: TrainingSession[];
  policy: FederationTrainingPolicy;
  canManage: boolean;
  onInspectSession: (sessionId: string) => void;
  onCompleteSession: (sessionId: string) => void;
  onJumpToPitch: () => void;
}

function formatAuditDatePtBr(isoString: string): string {
  const datePart = isoString.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return datePart;
}

export function TrainingBoardView({
  trainingState,
  activeSessions,
  policy,
  canManage,
  onInspectSession,
  onCompleteSession,
  onJumpToPitch,
}: TrainingBoardViewProps) {
  const cyclePrefix =
    policy.progressBy === "calendar_week" ? "Semana" : "Rodada";

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Coluna Principal: Sessões em Campo + Evoluções Concluídas */}
      <div className="space-y-5 xl:col-span-8">
        {/* Sessões Ativas */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
            <div className="flex items-center gap-2">
              <ClipboardList
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Sessões Ativas no Gramado ({activeSessions.length})
              </h2>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onJumpToPitch}
              className="h-8 cursor-pointer border-border/80 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
            >
              Voltar ao Campo
            </Button>
          </div>

          <div className="p-4 sm:p-5">
            {activeSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/80 bg-background/50 p-6 text-center">
                <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                  Nenhuma Sessão em Campo
                </p>
                <p className="mt-1 font-sans text-xs text-muted-foreground">
                  Acesse o Campo do CT para escalar jogadores nas 6 estações de
                  treino.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {activeSessions.map((session) => {
                  const station = TRAINING_STATION_MAP[session.stationId];
                  const posStyle = getPlayerPositionStyle(
                    session.playerPosition,
                  );
                  const isReady = session.status === "ready_to_claim";
                  const progressPct = Math.min(
                    100,
                    Math.round(
                      (session.cyclesCompleted / session.cyclesRequired) * 100,
                    ),
                  );
                  const unit = getCycleUnitLabel(
                    policy.progressBy,
                    session.cyclesRequired,
                  );

                  return (
                    <li
                      key={session.id}
                      className={cn(
                        "flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between",
                        isReady
                          ? "border-primary/60 bg-primary/10"
                          : "border-border/75 bg-background/70",
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                              posStyle.bg,
                              posStyle.border,
                              posStyle.text,
                            )}
                          >
                            {session.playerPosition}
                          </span>
                          <p className="font-heading text-sm font-black uppercase tracking-tight text-foreground">
                            {session.playerName}
                          </p>
                          <span className="rounded-sm border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-muted-foreground">
                            {station.shortName}
                          </span>
                          {session.accelerated && (
                            <span className="inline-flex items-center gap-0.5 rounded-sm border border-quaternary/45 bg-quaternary/14 px-1.5 py-0.5 font-mono text-[10px] font-bold text-quaternary">
                              <Zap className="size-2.5" aria-hidden="true" />
                              <span>Intensivo</span>
                            </span>
                          )}
                        </div>

                        <p className="font-sans text-xs text-muted-foreground">
                          {session.drillName} •{" "}
                          <span className="font-mono font-bold text-foreground tabular-nums">
                            {session.cyclesCompleted}/{session.cyclesRequired}{" "}
                            {unit} ({progressPct}%)
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isReady && canManage && (
                          <Button
                            type="button"
                            size="sm"
                            aria-label={`Aplicar evolução de ${session.playerName}`}
                            onClick={() => onCompleteSession(session.id)}
                            className="h-8 cursor-pointer gap-1.5 bg-primary px-3 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                          >
                            <CheckCircle2
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            <span>Aplicar</span>
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Abrir ficha PES 6 de ${session.playerName}`}
                          onClick={() => onInspectSession(session.id)}
                          className="h-8 cursor-pointer border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
                        >
                          Ficha PES 6
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Evoluções Concluídas na Temporada */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
            <div className="flex items-center gap-2">
              <Sparkles
                className="size-4 text-quaternary"
                aria-hidden="true"
              />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Evoluções Homologadas na Temporada (
                {trainingState.completedHistory.length})
              </h2>
            </div>

            <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/40 bg-secondary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-secondary">
              <FileCode2 className="size-3" aria-hidden="true" />
              <span>Pronto p/ Option File (.opt)</span>
            </span>
          </div>

          <div className="p-4 sm:p-5">
            {trainingState.completedHistory.length === 0 ? (
              <p className="font-sans text-xs text-muted-foreground">
                Nenhuma evolução homologada ainda nesta temporada.
              </p>
            ) : (
              <ul className="space-y-3">
                {trainingState.completedHistory.map((record) => {
                  const posStyle = getPlayerPositionStyle(
                    record.playerPosition,
                  );
                  return (
                    <li
                      key={record.id}
                      className="rounded-xl border border-border/75 bg-background/70 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                              posStyle.bg,
                              posStyle.border,
                              posStyle.text,
                            )}
                          >
                            {record.playerPosition}
                          </span>
                          <p className="font-heading text-sm font-black uppercase text-foreground">
                            {record.playerName}
                          </p>
                          <span className="font-sans text-xs text-muted-foreground">
                            • {record.drillName}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground tabular-nums">
                          {record.overallAfter > record.overallBefore && (
                            <span className="rounded-sm border border-quaternary/45 bg-quaternary/14 px-1.5 py-0.5 font-bold text-quaternary">
                              OVR {record.overallBefore} → {record.overallAfter}
                            </span>
                          )}
                          <span>
                            {cyclePrefix} {record.cycleNumber}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {record.unlockedSkillLabel && (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/45 bg-quaternary/15 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary">
                            <Star
                              className="size-3 fill-current"
                              aria-hidden="true"
                            />
                            <span>{record.unlockedSkillLabel}</span>
                          </span>
                        )}

                        {record.appliedDeltas.map((delta) => (
                          <span
                            key={`${record.id}-${delta.key}`}
                            className="inline-flex items-center gap-1 rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-mono text-[10px] tabular-nums"
                          >
                            <span className="text-muted-foreground">
                              {delta.label}:
                            </span>
                            <span className="text-foreground">
                              {delta.before}
                            </span>
                            <ArrowRight
                              className="size-2.5 text-primary"
                              aria-hidden="true"
                            />
                            <span className="font-black text-primary">
                              {delta.after}
                            </span>
                          </span>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Coluna Lateral: Log Auditável do CT */}
      <aside
        aria-label="Log auditável do Centro de Treinos"
        className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card xl:col-span-4"
      >
        <div className="flex items-center gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
          <History className="size-4 text-secondary" aria-hidden="true" />
          <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
            Log Auditável do CT
          </h2>
        </div>

        <ol className="scrollbar-thin max-h-[600px] space-y-3 overflow-y-auto p-4 sm:p-5">
          {trainingState.auditLog.map((entry) => (
            <li
              key={entry.id}
              className="relative border-l-2 border-border/80 pl-3.5"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute -left-[5px] top-1.5 size-2 rounded-full",
                  entry.action === "evolution_applied"
                    ? "bg-primary"
                    : entry.action === "session_accelerated"
                      ? "bg-quaternary"
                      : entry.action === "session_cancelled"
                        ? "bg-tertiary"
                        : "bg-secondary",
                )}
              />
              <p className="font-sans text-xs leading-relaxed text-foreground/95">
                {entry.summary}
              </p>
              <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                <span>{entry.actorName}</span>
                <span aria-hidden="true">•</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="size-2.5" aria-hidden="true" />
                  <span>{formatAuditDatePtBr(entry.timestampIso)}</span>
                </span>
              </div>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
