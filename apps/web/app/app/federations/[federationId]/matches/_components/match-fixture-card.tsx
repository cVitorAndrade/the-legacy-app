"use client";

import {
  AlertTriangle,
  CalendarClock,
  Camera,
  Check,
  ClipboardEdit,
  Eye,
  Flag,
  Scale,
  Swords,
  Trophy,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  MATCH_OUTCOME_LABELS,
  MATCH_STATUS_LABELS,
  canActorConfirmPendingReport,
  canActorContestPendingReport,
  canActorManageMatch,
  isPendingReportSentByActorClub,
  type MatchActionActor,
  type MatchFixture,
  type MatchStatus,
} from "./matches-engine";

const STATUS_STYLE: Record<
  MatchStatus,
  { bar: string; badge: string; dot: string }
> = {
  scheduled: {
    bar: "bg-secondary",
    badge: "border-secondary/45 bg-secondary/12 text-secondary",
    dot: "bg-secondary",
  },
  pending_approval: {
    bar: "bg-quaternary",
    badge: "border-quaternary/50 bg-quaternary/12 text-quaternary",
    dot: "bg-quaternary motion-safe:animate-pulse",
  },
  confirmed: {
    bar: "bg-primary",
    badge: "border-primary/40 bg-primary/12 text-primary",
    dot: "bg-primary",
  },
  conflict: {
    bar: "bg-tertiary",
    badge: "border-tertiary/55 bg-tertiary/15 text-tertiary",
    dot: "bg-tertiary motion-safe:animate-pulse",
  },
};

interface MatchFixtureCardProps {
  match: MatchFixture;
  userClubId: string | null;
  actor: MatchActionActor;
  canResolveConflicts: boolean;
  onInspect: (matchId: string) => void;
  onOpenReport: (matchId: string, mode?: "report" | "contest") => void;
  onConfirmPending: (matchId: string) => void;
  onOpenSchedule: (matchId: string) => void;
  onOpenWalkover: (matchId: string) => void;
  onJumpToConflicts?: () => void;
  compact?: boolean;
}

export function MatchFixtureCard({
  match,
  userClubId,
  actor,
  canResolveConflicts,
  onInspect,
  onOpenReport,
  onConfirmPending,
  onOpenSchedule,
  onOpenWalkover,
  onJumpToConflicts,
  compact = false,
}: MatchFixtureCardProps) {
  const statusVisual = STATUS_STYLE[match.status];
  const isHomeUser = userClubId !== null && match.homeClub.id === userClubId;
  const isAwayUser = userClubId !== null && match.awayClub.id === userClubId;
  const involvesUser = isHomeUser || isAwayUser;

  const homeLogo = getSafeImageUrl(match.homeClub.logoUrl);
  const awayLogo = getSafeImageUrl(match.awayClub.logoUrl);

  const canManage = canActorManageMatch(match, actor);
  const canConfirm = canActorConfirmPendingReport(match, actor);
  const canContest = canActorContestPendingReport(match, actor);
  const sentByOwnClub = isPendingReportSentByActorClub(match, actor);
  const isWalkover =
    match.outcomeKind === "wo_home" ||
    match.outcomeKind === "wo_away" ||
    match.outcomeKind === "wo_double";

  const homeGoals = match.events.filter(
    (ev) =>
      (ev.type === "goal" && ev.clubId === match.homeClub.id) ||
      (ev.type === "own_goal" && ev.clubId === match.awayClub.id),
  );
  const awayGoals = match.events.filter(
    (ev) =>
      (ev.type === "goal" && ev.clubId === match.awayClub.id) ||
      (ev.type === "own_goal" && ev.clubId === match.homeClub.id),
  );

  const hasScore = match.homeScore !== null && match.awayScore !== null;
  const hasPenalties =
    match.penaltiesHome !== null && match.penaltiesAway !== null;
  const homeWon =
    hasScore &&
    (hasPenalties
      ? (match.penaltiesHome ?? 0) > (match.penaltiesAway ?? 0)
      : (match.homeScore ?? 0) > (match.awayScore ?? 0));
  const awayWon =
    hasScore &&
    (hasPenalties
      ? (match.penaltiesAway ?? 0) > (match.penaltiesHome ?? 0)
      : (match.awayScore ?? 0) > (match.homeScore ?? 0));

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-bento-card transition-colors",
        match.status === "conflict"
          ? "border-tertiary/50"
          : involvesUser
            ? "border-primary/45 shadow-[0_0_24px_color-mix(in_srgb,var(--primary)_8%,transparent)]"
            : "border-border/80 hover:border-border",
      )}
    >
      {/* Faixa lateral de status */}
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0 w-1", statusVisual.bar)}
      />

      {/* Cabeçalho do card */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/65 bg-card/45 py-2.5 pl-4 pr-3.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-heading text-[9px] font-black uppercase tracking-widest",
              match.competitionKind === "cup"
                ? "border-secondary/40 bg-secondary/12 text-secondary"
                : "border-border/80 bg-background/75 text-foreground",
            )}
          >
            {match.competitionKind === "cup" ? (
              <Swords className="size-2.5" aria-hidden="true" />
            ) : (
              <Trophy className="size-2.5 text-primary" aria-hidden="true" />
            )}
            <span>{match.competitionAcronym}</span>
          </span>

          <span className="truncate font-mono text-[10px] font-bold uppercase text-muted-foreground">
            {match.stageLabel}
          </span>

          {involvesUser && (
            <span className="rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-black uppercase tracking-widest text-primary">
              Seu Jogo
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {match.primaryReport?.evidence.screenshotName && (
            <span
              title={`Print anexado: ${match.primaryReport.evidence.screenshotName}`}
              className="inline-flex items-center gap-1 rounded-sm border border-border/75 bg-background/70 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-muted-foreground"
            >
              <Camera className="size-2.5 text-secondary" aria-hidden="true" />
              <span className="hidden sm:inline">Print</span>
            </span>
          )}

          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[9px] font-black uppercase tracking-widest",
              statusVisual.badge,
            )}
          >
            <span
              aria-hidden="true"
              className={cn("size-1.5 rounded-full", statusVisual.dot)}
            />
            <span>
              {isWalkover
                ? MATCH_OUTCOME_LABELS[match.outcomeKind]
                : MATCH_STATUS_LABELS[match.status]}
            </span>
          </span>
        </div>
      </div>

      {/* Placar central */}
      <div className={cn("pl-4 pr-3.5", compact ? "py-3.5" : "py-4")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4 tabular-nums">
          {/* Mandante */}
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar
              className={cn(
                "size-10 shrink-0 rounded-xl border bg-background sm:size-11",
                isHomeUser ? "border-primary/60" : "border-border/80",
              )}
            >
              {homeLogo && (
                <AvatarImage
                  src={homeLogo}
                  alt={`Escudo de ${match.homeClub.name}`}
                  className="object-contain p-1"
                />
              )}
              <AvatarFallback
                className={cn(
                  "rounded-xl font-heading text-[11px] font-black",
                  isHomeUser
                    ? "bg-primary/15 text-primary"
                    : "bg-card text-muted-foreground",
                )}
              >
                {match.homeClub.abbreviation}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0">
              <p
                className={cn(
                  "truncate font-heading text-xs font-black uppercase tracking-tight sm:text-sm",
                  homeWon ? "text-primary" : "text-foreground",
                )}
              >
                {match.homeClub.name}
              </p>
              <p className="truncate font-sans text-[10px] text-muted-foreground">
                {isHomeUser
                  ? "Você • Mandante"
                  : (match.homeClub.managerName ?? "Clube vago")}
              </p>
            </div>
          </div>

          {/* Miolo do Placar / VS */}
          <div className="flex flex-col items-center justify-center text-center">
            {match.status === "conflict" && match.conflict ? (
              <div className="flex flex-col items-center rounded-xl border border-tertiary/45 bg-tertiary/10 px-3 py-1.5">
                <span className="font-heading text-xs font-black uppercase tracking-wider text-tertiary">
                  {match.conflict.homeReport.homeScore}×
                  {match.conflict.homeReport.awayScore} vs{" "}
                  {match.conflict.awayReport.homeScore}×
                  {match.conflict.awayReport.awayScore}
                </span>
                <span className="font-mono text-[9px] uppercase text-tertiary/90">
                  Divergência
                </span>
              </div>
            ) : hasScore ? (
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    "flex items-center gap-1.5 rounded-xl border px-3 py-1 font-heading text-xl font-black sm:text-2xl",
                    match.status === "pending_approval"
                      ? "border-quaternary/45 bg-quaternary/10 text-quaternary"
                      : "border-border/80 bg-background/80 text-foreground",
                  )}
                >
                  <span className={cn(homeWon && "text-primary")}>
                    {match.homeScore}
                  </span>
                  <span className="text-sm text-muted-foreground">×</span>
                  <span className={cn(awayWon && "text-primary")}>
                    {match.awayScore}
                  </span>
                </div>
                {match.penaltiesHome !== null &&
                  match.penaltiesAway !== null && (
                    <span className="mt-1 rounded-xs border border-quaternary/45 bg-quaternary/12 px-1.5 py-0.25 font-mono text-[9px] font-bold text-quaternary">
                      Pên. {match.penaltiesHome}–{match.penaltiesAway}
                    </span>
                  )}
              </div>
            ) : (
              <div className="flex flex-col items-center rounded-xl border border-border/75 bg-background/70 px-3 py-1.5">
                <span className="font-heading text-sm font-black uppercase tracking-widest text-primary">
                  VS
                </span>
                <span className="max-w-28 truncate font-mono text-[10px] text-muted-foreground">
                  {match.kickoffLabel}
                </span>
              </div>
            )}
          </div>

          {/* Visitante */}
          <div className="flex min-w-0 flex-row-reverse items-center gap-2.5 text-right">
            <Avatar
              className={cn(
                "size-10 shrink-0 rounded-xl border bg-background sm:size-11",
                isAwayUser ? "border-primary/60" : "border-border/80",
              )}
            >
              {awayLogo && (
                <AvatarImage
                  src={awayLogo}
                  alt={`Escudo de ${match.awayClub.name}`}
                  className="object-contain p-1"
                />
              )}
              <AvatarFallback
                className={cn(
                  "rounded-xl font-heading text-[11px] font-black",
                  isAwayUser
                    ? "bg-primary/15 text-primary"
                    : "bg-card text-muted-foreground",
                )}
              >
                {match.awayClub.abbreviation}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0">
              <p
                className={cn(
                  "truncate font-heading text-xs font-black uppercase tracking-tight sm:text-sm",
                  awayWon ? "text-primary" : "text-foreground",
                )}
              >
                {match.awayClub.name}
              </p>
              <p className="truncate font-sans text-[10px] text-muted-foreground">
                {isAwayUser
                  ? "Você • Visitante"
                  : (match.awayClub.managerName ?? "Clube vago")}
              </p>
            </div>
          </div>
        </div>

        {/* Resumo compacto de marcadores em jogos confirmados / pendentes */}
        {!compact && (homeGoals.length > 0 || awayGoals.length > 0) && (
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border/50 pt-2.5 text-[11px] text-muted-foreground tabular-nums">
            <p className="truncate font-sans">
              {homeGoals
                .slice(0, 3)
                .map(
                  (ev) =>
                    `${ev.playerName} ${ev.minute}'${ev.type === "own_goal" ? " (GC)" : ev.goalStyle === "penalty" ? " (P)" : ""}`,
                )
                .join(", ")}
              {homeGoals.length > 3 && ` +${homeGoals.length - 3}`}
            </p>
            <p className="truncate text-right font-sans">
              {awayGoals
                .slice(0, 3)
                .map(
                  (ev) =>
                    `${ev.playerName} ${ev.minute}'${ev.type === "own_goal" ? " (GC)" : ev.goalStyle === "penalty" ? " (P)" : ""}`,
                )
                .join(", ")}
              {awayGoals.length > 3 && ` +${awayGoals.length - 3}`}
            </p>
          </div>
        )}
      </div>

      {/* Rodapé de metadados + Ações contextuais */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-background/45 py-2.5 pl-4 pr-3.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px]">
          <span
            className={cn(
              "inline-flex items-center gap-1 font-mono text-[10px] font-semibold tabular-nums",
              match.isDeadlineExpired || match.status === "conflict"
                ? "text-tertiary"
                : match.isDeadlineUrgent
                  ? "text-quaternary"
                  : "text-muted-foreground",
            )}
          >
            {match.isDeadlineExpired ? (
              <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
            ) : (
              <CalendarClock className="size-3 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {match.autoApprovalLabel ?? match.deadlineLabel}
            </span>
          </span>

          {match.status === "scheduled" &&
            match.schedule.status !== "unscheduled" &&
            match.schedule.serverRoom && (
              <span className="hidden truncate font-sans text-[10px] text-muted-foreground sm:inline">
                • {match.schedule.serverRoom}
              </span>
            )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {match.status === "scheduled" && canManage && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenReport(match.id, "report")}
                className="h-7 cursor-pointer gap-1 bg-primary px-2.5 font-heading text-[10px] font-black uppercase tracking-wider text-primary-foreground hover:bg-primary/90"
              >
                <ClipboardEdit className="size-3" aria-hidden="true" />
                <span>Registrar</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenSchedule(match.id)}
                className="h-7 cursor-pointer gap-1 border-border/80 bg-card px-2 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <CalendarClock className="size-3" aria-hidden="true" />
                <span>Agendar</span>
              </Button>
              {(match.isDeadlineExpired ||
                match.isDeadlineUrgent ||
                actor.role !== "member") && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenWalkover(match.id)}
                  className="h-7 cursor-pointer gap-1 border-tertiary/40 bg-tertiary/10 px-2 font-heading text-[10px] font-bold uppercase tracking-wider text-tertiary hover:bg-tertiary/20 hover:text-tertiary"
                >
                  <Flag className="size-3" aria-hidden="true" />
                  <span>W.O.</span>
                </Button>
              )}
            </>
          )}

          {match.status === "pending_approval" && canConfirm && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => onConfirmPending(match.id)}
                className="h-7 cursor-pointer gap-1 bg-primary px-2.5 font-heading text-[10px] font-black uppercase tracking-wider text-primary-foreground hover:bg-primary/90"
              >
                <Check className="size-3" aria-hidden="true" />
                <span>
                  {sentByOwnClub ? "Homologar (Admin)" : "Confirmar"}
                </span>
              </Button>
              {canContest && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenReport(match.id, "contest")}
                  className="h-7 cursor-pointer gap-1 border-tertiary/45 bg-tertiary/10 px-2 font-heading text-[10px] font-bold uppercase tracking-wider text-tertiary hover:bg-tertiary/20 hover:text-tertiary"
                >
                  <AlertTriangle className="size-3" aria-hidden="true" />
                  <span>Contestar</span>
                </Button>
              )}
            </>
          )}

          {match.status === "conflict" &&
            canResolveConflicts &&
            onJumpToConflicts && (
              <Button
                type="button"
                size="sm"
                onClick={onJumpToConflicts}
                className="h-7 cursor-pointer gap-1 bg-tertiary px-2.5 font-heading text-[10px] font-black uppercase tracking-wider text-tertiary-foreground hover:bg-tertiary/90"
              >
                <Scale className="size-3" aria-hidden="true" />
                <span>Julgar</span>
              </Button>
            )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onInspect(match.id)}
            className="h-7 cursor-pointer gap-1 border-border/80 bg-card/80 px-2 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:border-primary/45 hover:text-foreground"
          >
            <Eye className="size-3" aria-hidden="true" />
            <span>Súmula</span>
          </Button>
        </div>
      </div>
    </article>
  );
}
