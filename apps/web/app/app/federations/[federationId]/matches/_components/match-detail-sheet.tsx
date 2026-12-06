"use client";

import {
  AlertTriangle,
  Award,
  CalendarClock,
  Camera,
  Check,
  ClipboardEdit,
  Flag,
  History,
  Scale,
  Server,
  Swords,
  Trophy,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/ui/sheet";
import { cn } from "@repo/ui/lib/utils";
import { formatAuditTimestampBr } from "../../../../_components/active-federation-dashboard-utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  MATCH_OUTCOME_LABELS,
  MATCH_STATUS_LABELS,
  REGISTRATION_METHOD_LABELS,
  canActorConfirmPendingReport,
  canActorContestPendingReport,
  canActorManageMatch,
  getClubMatchRoster,
  isPendingReportSentByActorClub,
  type MatchActionActor,
  type MatchEvent,
  type MatchFixture,
} from "./matches-engine";

interface MatchDetailSheetProps {
  match: MatchFixture | null;
  federationId: string;
  actor: MatchActionActor;
  canResolveConflicts: boolean;
  onClose: () => void;
  onOpenReport: (matchId: string, mode?: "report" | "contest") => void;
  onConfirmPending: (matchId: string) => void;
  onOpenSchedule: (matchId: string) => void;
  onOpenWalkover: (matchId: string) => void;
  onJumpToConflicts: () => void;
}

function EventBadge({ event }: { event: MatchEvent }) {
  if (event.type === "goal" || event.type === "own_goal") {
    return (
      <span
        className={cn(
          "rounded-xs border px-1.5 py-0.25 font-mono text-[9px] font-bold uppercase",
          event.type === "own_goal"
            ? "border-tertiary/50 bg-tertiary/15 text-tertiary"
            : "border-primary/45 bg-primary/15 text-primary",
        )}
      >
        {event.type === "own_goal"
          ? "GC"
          : event.goalStyle === "penalty"
            ? "GOL (P)"
            : event.goalStyle === "free_kick"
              ? "GOL (F)"
              : "GOL"}
      </span>
    );
  }
  if (event.type === "yellow") {
    return (
      <span className="inline-flex items-center gap-1 rounded-xs border border-quaternary/50 bg-quaternary/15 px-1.5 py-0.25 font-mono text-[9px] font-bold uppercase text-quaternary">
        CA
      </span>
    );
  }
  if (event.type === "red") {
    return (
      <span className="inline-flex items-center gap-1 rounded-xs border border-tertiary/55 bg-tertiary/15 px-1.5 py-0.25 font-mono text-[9px] font-bold uppercase text-tertiary">
        CV
      </span>
    );
  }
  return null;
}

function MatchDetailSheetBody({
  match,
  federationId,
  actor,
  canResolveConflicts,
  onClose,
  onOpenReport,
  onConfirmPending,
  onOpenSchedule,
  onOpenWalkover,
  onJumpToConflicts,
}: Omit<MatchDetailSheetProps, "match"> & { match: MatchFixture }) {
  const homeLogo = getSafeImageUrl(match.homeClub.logoUrl);
  const awayLogo = getSafeImageUrl(match.awayClub.logoUrl);
  const canManage = canActorManageMatch(match, actor);
  const canConfirm = canActorConfirmPendingReport(match, actor);
  const canContest = canActorContestPendingReport(match, actor);
  const sentByOwnClub = isPendingReportSentByActorClub(match, actor);
  const hasScore = match.homeScore !== null && match.awayScore !== null;

  const homeDiscipline = getClubMatchRoster(
    match.homeClub,
    federationId,
  ).filter((p) => p.isSuspended || p.isAtCardRisk);
  const awayDiscipline = getClubMatchRoster(
    match.awayClub,
    federationId,
  ).filter((p) => p.isSuspended || p.isAtCardRisk);

  const computeSharePct = (homeVal: number, awayVal: number): number => {
    const total = homeVal + awayVal;
    if (total <= 0) return 50;
    return Math.round((homeVal / total) * 100);
  };

  return (
    <>
        <div
          aria-hidden="true"
          className={cn(
            "h-1.5 w-full shrink-0 bg-linear-to-r",
            match.status === "conflict"
              ? "from-tertiary via-quaternary to-transparent"
              : match.competitionKind === "cup"
                ? "from-secondary via-primary to-quaternary"
                : "from-primary via-secondary to-transparent",
          )}
        />

        <SheetHeader className="border-b border-border/75 bg-card/60 px-5 py-4 text-left">
          <div className="flex flex-wrap items-center gap-2 pr-6">
            {match.competitionKind === "cup" ? (
              <Swords className="size-4 text-secondary" aria-hidden="true" />
            ) : (
              <Trophy className="size-4 text-primary" aria-hidden="true" />
            )}
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
              {match.competitionName} • {match.stageLabel}
            </span>
          </div>

          <SheetTitle className="mt-1 font-heading text-lg font-black uppercase tracking-tight text-foreground">
            {match.homeClub.name} vs {match.awayClub.name}
          </SheetTitle>

          <SheetDescription className="flex flex-wrap items-center gap-2 font-sans text-xs text-muted-foreground">
            <span>{MATCH_STATUS_LABELS[match.status]}</span>
            <span aria-hidden="true">•</span>
            <span>{match.deadlineLabel}</span>
            {match.outcomeKind !== "normal" && (
              <>
                <span aria-hidden="true">•</span>
                <span className="font-semibold text-quaternary">
                  {MATCH_OUTCOME_LABELS[match.outcomeKind]}
                </span>
              </>
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-5 p-5 tabular-nums">
          {/* Placar Broadcast */}
          <div className="rounded-xl border border-border/80 bg-background/75 p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
              <div className="flex min-w-0 flex-col items-center text-center">
                <Avatar className="size-12 rounded-xl border border-border/80 bg-card">
                  {homeLogo && (
                    <AvatarImage
                      src={homeLogo}
                      alt={`Escudo de ${match.homeClub.name}`}
                      className="object-contain p-1"
                    />
                  )}
                  <AvatarFallback className="rounded-xl bg-card font-heading text-xs font-black text-primary">
                    {match.homeClub.abbreviation}
                  </AvatarFallback>
                </Avatar>
                <p className="mt-2 w-full truncate font-heading text-xs font-black uppercase text-foreground">
                  {match.homeClub.name}
                </p>
                <span className="w-full truncate font-sans text-[10px] text-muted-foreground">
                  {match.homeClub.managerName ?? "Clube vago"}
                </span>
              </div>

              <div className="flex flex-col items-center">
                <div className="flex items-center gap-2 font-heading text-3xl font-black text-foreground">
                  <span>{hasScore ? match.homeScore : "—"}</span>
                  <span className="text-lg text-muted-foreground">×</span>
                  <span>{hasScore ? match.awayScore : "—"}</span>
                </div>
                {match.penaltiesHome !== null &&
                  match.penaltiesAway !== null && (
                    <span className="mt-1 rounded-sm border border-quaternary/45 bg-quaternary/12 px-2 py-0.5 font-mono text-[10px] font-bold text-quaternary">
                      Pênaltis: {match.penaltiesHome}–{match.penaltiesAway}
                    </span>
                  )}
                {!hasScore && (
                  <span className="mt-1 font-mono text-[10px] text-secondary">
                    {match.kickoffLabel}
                  </span>
                )}
              </div>

              <div className="flex min-w-0 flex-col items-center text-center">
                <Avatar className="size-12 rounded-xl border border-border/80 bg-card">
                  {awayLogo && (
                    <AvatarImage
                      src={awayLogo}
                      alt={`Escudo de ${match.awayClub.name}`}
                      className="object-contain p-1"
                    />
                  )}
                  <AvatarFallback className="rounded-xl bg-card font-heading text-xs font-black text-primary">
                    {match.awayClub.abbreviation}
                  </AvatarFallback>
                </Avatar>
                <p className="mt-2 w-full truncate font-heading text-xs font-black uppercase text-foreground">
                  {match.awayClub.name}
                </p>
                <span className="w-full truncate font-sans text-[10px] text-muted-foreground">
                  {match.awayClub.managerName ?? "Clube vago"}
                </span>
              </div>
            </div>

            {match.motm && (
              <div className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-quaternary/40 bg-quaternary/10 px-3 py-2 text-xs">
                <Award
                  className="size-3.5 text-quaternary"
                  aria-hidden="true"
                />
                <span className="font-heading text-[10px] font-black uppercase tracking-wider text-quaternary">
                  Melhor em Campo (PES 6): {match.motm.playerName} • Nota{" "}
                  {match.motm.rating.toFixed(1)}
                </span>
              </div>
            )}
          </div>

          {/* Informações de Sala / Agendamento */}
          {match.schedule.status !== "unscheduled" && (
            <div className="rounded-xl border border-border/75 bg-card/55 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                  <Server className="size-3.5" aria-hidden="true" />
                  <span>Agendamento &amp; Sala</span>
                </span>
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  {match.schedule.status === "agreed"
                    ? "Confirmado"
                    : "Proposta pendente"}
                </span>
              </div>
              <p className="mt-1.5 font-heading text-xs font-bold uppercase text-foreground">
                {match.schedule.dateLabel} às {match.schedule.timeLabel} •{" "}
                {match.schedule.serverRoom}
              </p>
              {match.schedule.note && (
                <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                  {match.schedule.note}
                </p>
              )}
            </div>
          )}

          {/* Eventos da Súmula (Timeline) */}
          {match.events.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Linha do Tempo da Súmula ({match.events.length})
              </h3>
              <ul className="space-y-1.5">
                {match.events.map((event) => {
                  const isHome = event.clubId === match.homeClub.id;
                  return (
                    <li
                      key={event.id}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border border-border/65 bg-background/65 px-3 py-2 text-xs",
                        !isHome && "flex-row-reverse text-right",
                      )}
                    >
                      <div
                        className={cn(
                          "flex min-w-0 items-center gap-2",
                          !isHome && "flex-row-reverse",
                        )}
                      >
                        <span className="shrink-0 font-mono text-[11px] font-bold text-primary">
                          {event.minute}&apos;
                        </span>
                        <EventBadge event={event} />
                        <div className="min-w-0">
                          <p className="truncate font-heading text-xs font-bold text-foreground">
                            {event.playerName}
                          </p>
                          {event.relatedPlayerName && (
                            <p className="truncate font-sans text-[10px] text-muted-foreground">
                              Assist.: {event.relatedPlayerName}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] font-semibold uppercase text-muted-foreground">
                        {isHome
                          ? match.homeClub.abbreviation
                          : match.awayClub.abbreviation}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Estatísticas Técnicas (Confirmado) ou Pré-Jogo (Agendado) */}
          {match.stats && match.status !== "scheduled" ? (
            <div className="space-y-2.5 rounded-xl border border-border/75 bg-card/55 p-4">
              <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Telemetria da Partida
              </h3>
              {[
                {
                  label: "Posse de Bola",
                  home: `${match.stats.possessionHome}%`,
                  away: `${100 - match.stats.possessionHome}%`,
                  homePct: match.stats.possessionHome,
                },
                {
                  label: "Finalizações",
                  home: String(match.stats.shotsHome),
                  away: String(match.stats.shotsAway),
                  homePct: computeSharePct(
                    match.stats.shotsHome,
                    match.stats.shotsAway,
                  ),
                },
                {
                  label: "No Alvo",
                  home: String(match.stats.shotsOnTargetHome),
                  away: String(match.stats.shotsOnTargetAway),
                  homePct: computeSharePct(
                    match.stats.shotsOnTargetHome,
                    match.stats.shotsOnTargetAway,
                  ),
                },
                {
                  label: "Faltas",
                  home: String(match.stats.foulsHome),
                  away: String(match.stats.foulsAway),
                  homePct: computeSharePct(
                    match.stats.foulsHome,
                    match.stats.foulsAway,
                  ),
                },
              ].map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-primary">
                      {stat.home}
                    </span>
                    <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {stat.label}
                    </span>
                    <span className="font-mono font-bold text-secondary">
                      {stat.away}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="flex h-1.5 overflow-hidden rounded-full bg-background"
                  >
                    <div
                      className="bg-primary"
                      style={{ width: `${stat.homePct}%` }}
                    />
                    <div
                      className="bg-secondary"
                      style={{ width: `${100 - stat.homePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-border/75 bg-card/55 p-4">
              <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Raio-X Pré-Jogo &amp; Disciplina
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-border/60 bg-background/65 p-2.5">
                  <p className="font-heading text-[10px] font-bold uppercase text-primary">
                    {match.homeClub.abbreviation} • OVR{" "}
                    {match.homeClub.averageOvr?.toFixed(1) ?? "—"}
                  </p>
                  <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                    {homeDiscipline.length > 0
                      ? homeDiscipline
                          .slice(0, 2)
                          .map(
                            (p) =>
                              `${p.name} (${p.isSuspended ? "Susp." : "Pend."})`,
                          )
                          .join(", ")
                      : "Sem atletas suspensos ou pendurados"}
                  </p>
                </div>

                <div className="rounded-lg border border-border/60 bg-background/65 p-2.5 text-right">
                  <p className="font-heading text-[10px] font-bold uppercase text-secondary">
                    {match.awayClub.abbreviation} • OVR{" "}
                    {match.awayClub.averageOvr?.toFixed(1) ?? "—"}
                  </p>
                  <p className="mt-1 font-sans text-[11px] text-muted-foreground">
                    {awayDiscipline.length > 0
                      ? awayDiscipline
                          .slice(0, 2)
                          .map(
                            (p) =>
                              `${p.name} (${p.isSuspended ? "Susp." : "Pend."})`,
                          )
                          .join(", ")
                      : "Sem atletas suspensos ou pendurados"}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Evidência / Print Anexado */}
          {match.primaryReport && (
            <div className="rounded-xl border border-border/75 bg-background/65 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Registro &amp; Comprovante
                </span>
                <span className="font-mono text-[10px] text-secondary">
                  {REGISTRATION_METHOD_LABELS[match.primaryReport.method]}
                </span>
              </div>
              {match.primaryReport.evidence.screenshotName && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-secondary/40 bg-secondary/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-secondary">
                  <Camera className="size-3.5" aria-hidden="true" />
                  <span>{match.primaryReport.evidence.screenshotName}</span>
                </div>
              )}
              {match.primaryReport.evidence.note && (
                <p className="mt-2 font-sans text-xs text-muted-foreground">
                  {match.primaryReport.evidence.note}
                </p>
              )}
            </div>
          )}

          {/* Trilha de Auditoria */}
          <div className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <History className="size-3.5 text-primary" aria-hidden="true" />
              <span>Auditoria da Partida</span>
            </h3>
            <ol className="space-y-2 border-l border-border/80 pl-3.5">
              {match.auditLog.map((entry) => (
                <li key={entry.id} className="relative text-xs">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[18px] top-1.5 size-2 rounded-full border border-primary bg-background"
                  />
                  <p className="font-sans leading-relaxed text-foreground/90">
                    {entry.summary}
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {entry.actorName} •{" "}
                    {formatAuditTimestampBr(entry.timestampIso)}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Ações contextuais no rodapé do sheet */}
          <div className="flex flex-wrap items-center gap-2 border-t border-border/75 pt-4">
            {match.status === "scheduled" && canManage && (
              <>
                <Button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReport(match.id, "report");
                  }}
                  className="h-9 flex-1 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
                >
                  <ClipboardEdit className="size-3.5" aria-hidden="true" />
                  <span>Registrar Placar</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onClose();
                    onOpenSchedule(match.id);
                  }}
                  className="h-9 cursor-pointer gap-1.5 border-border/80 bg-card font-heading text-[11px] font-bold uppercase tracking-wider text-foreground hover:border-secondary/50 hover:text-secondary"
                >
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  <span>Agendar</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onClose();
                    onOpenWalkover(match.id);
                  }}
                  className="h-9 cursor-pointer gap-1.5 border-tertiary/45 bg-tertiary/10 font-heading text-[11px] font-bold uppercase tracking-wider text-tertiary hover:bg-tertiary/20 hover:text-tertiary"
                >
                  <Flag className="size-3.5" aria-hidden="true" />
                  <span>W.O.</span>
                </Button>
              </>
            )}

            {match.status === "pending_approval" && canConfirm && (
              <>
                <Button
                  type="button"
                  onClick={() => {
                    onConfirmPending(match.id);
                    onClose();
                  }}
                  className="h-9 flex-1 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
                >
                  <Check className="size-3.5" aria-hidden="true" />
                  <span>
                    {sentByOwnClub
                      ? "Homologar (Admin)"
                      : "Confirmar Súmula"}
                  </span>
                </Button>
                {canContest && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      onOpenReport(match.id, "contest");
                    }}
                    className="h-9 cursor-pointer gap-1.5 border-tertiary/45 bg-tertiary/10 font-heading text-[11px] font-bold uppercase tracking-wider text-tertiary hover:bg-tertiary/20 hover:text-tertiary"
                  >
                    <AlertTriangle className="size-3.5" aria-hidden="true" />
                    <span>Contestar</span>
                  </Button>
                )}
              </>
            )}

            {match.status === "conflict" && canResolveConflicts && (
              <Button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToConflicts();
                }}
                className="h-9 w-full cursor-pointer gap-1.5 bg-tertiary font-heading text-[11px] font-black uppercase tracking-widest text-tertiary-foreground hover:bg-tertiary/90"
              >
                <Scale className="size-3.5" aria-hidden="true" />
                <span>Abrir na Sala de Arbitragem</span>
              </Button>
            )}
          </div>
        </div>
    </>
  );
}

export function MatchDetailSheet(props: MatchDetailSheetProps) {
  const { match, onClose, ...rest } = props;

  return (
    <Sheet open={Boolean(match)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto border-l border-border bg-bento-card p-0 scrollbar-thin sm:max-w-lg"
      >
        {match ? (
          <MatchDetailSheetBody match={match} onClose={onClose} {...rest} />
        ) : (
          <SheetTitle className="sr-only">Detalhes da Partida</SheetTitle>
        )}
      </SheetContent>
    </Sheet>
  );
}
