"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { MatchFixtureCard } from "./match-fixture-card";
import type { MatchActionActor, MatchFixture } from "./matches-engine";

interface MatchesApprovalsViewProps {
  matches: readonly MatchFixture[];
  userClubId: string | null;
  actor: MatchActionActor;
  canResolveConflicts: boolean;
  onInspect: (matchId: string) => void;
  onOpenReport: (matchId: string, mode?: "report" | "contest") => void;
  onConfirmPending: (matchId: string) => void;
  onOpenSchedule: (matchId: string) => void;
  onOpenWalkover: (matchId: string) => void;
  onJumpToConflicts: () => void;
}

export function MatchesApprovalsView({
  matches,
  userClubId,
  actor,
  canResolveConflicts,
  onInspect,
  onOpenReport,
  onConfirmPending,
  onOpenSchedule,
  onOpenWalkover,
  onJumpToConflicts,
}: MatchesApprovalsViewProps) {
  const pendingApprovalMatches = matches.filter(
    (m) => m.status === "pending_approval",
  );
  const urgentScheduledMatches = matches.filter(
    (m) =>
      m.status === "scheduled" && (m.isDeadlineExpired || m.isDeadlineUrgent),
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Seção 1: Súmulas Aguardando Aprovação */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="size-4 text-quaternary"
              aria-hidden="true"
            />
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Súmulas Aguardando Confirmação ({pendingApprovalMatches.length})
            </h2>
          </div>
          <span className="font-sans text-[11px] text-muted-foreground">
            Quando o prazo de auto-aprovação encerra sem divergência, o placar é
            homologado automaticamente.
          </span>
        </div>

        {pendingApprovalMatches.length > 0 ? (
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
            {pendingApprovalMatches.map((match) => (
              <MatchFixtureCard
                key={match.id}
                match={match}
                userClubId={userClubId}
                actor={actor}
                canResolveConflicts={canResolveConflicts}
                onInspect={onInspect}
                onOpenReport={onOpenReport}
                onConfirmPending={onConfirmPending}
                onOpenSchedule={onOpenSchedule}
                onOpenWalkover={onOpenWalkover}
                onJumpToConflicts={onJumpToConflicts}
              />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-bento-card p-5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/12 text-primary">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                Fila de Aprovações Zerada
              </p>
              <p className="font-sans text-xs text-muted-foreground">
                Todas as súmulas enviadas até o momento já foram confirmadas ou
                encaminhadas à arbitragem.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Seção 2: Jogos com Prazo Crítico / Expirado (W.O.) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Prazos Críticos &amp; Elegíveis para W.O. (
              {urgentScheduledMatches.length})
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-muted-foreground">
            <AlertTriangle
              className="size-3 text-tertiary"
              aria-hidden="true"
            />
            <span>Ação recomendada antes do fechamento da rodada</span>
          </span>
        </div>

        {urgentScheduledMatches.length > 0 ? (
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
            {urgentScheduledMatches.map((match) => (
              <MatchFixtureCard
                key={match.id}
                match={match}
                userClubId={userClubId}
                actor={actor}
                canResolveConflicts={canResolveConflicts}
                onInspect={onInspect}
                onOpenReport={onOpenReport}
                onConfirmPending={onConfirmPending}
                onOpenSchedule={onOpenSchedule}
                onOpenWalkover={onOpenWalkover}
                onJumpToConflicts={onJumpToConflicts}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-bento-card p-6 text-center font-sans text-xs text-muted-foreground">
            Nenhum confronto agendado com prazo crítico neste recorte.
          </div>
        )}
      </section>
    </div>
  );
}
