"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Dices,
  Shield,
  Trophy,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import { MatchDetailSheet } from "./match-detail-sheet";
import { MatchReportDialog } from "./match-report-dialog";
import { MatchScheduleDialog } from "./match-schedule-dialog";
import { MatchWoDialog } from "./match-wo-dialog";
import { MatchesApprovalsView } from "./matches-approvals-view";
import { MatchesCalendarView } from "./matches-calendar-view";
import { MatchesConflictsView } from "./matches-conflicts-view";
import { MatchesHeader } from "./matches-header";
import { MatchesKpiStrip } from "./matches-kpi-strip";
import { MatchesMyAgendaView } from "./matches-my-agenda-view";
import { useFederationMatches } from "./use-federation-matches";

interface MatchesPageShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialCompetitionId?: string | null;
  initialTab?: string | null;
}

export function MatchesPageShell({
  federationId,
  initialScenario,
  initialCompetitionId = null,
  initialTab = null,
}: MatchesPageShellProps) {
  const {
    isHydrated,
    scenario,
    competitions,
    selectedCompetitionId,
    activeCompetition,
    setSelectedCompetitionId,
    activeTab,
    setActiveTab,
    competitionMatches,
    availableRounds,
    selectedRoundId,
    setSelectedRoundId,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    onlyMyClub,
    setOnlyMyClub,
    filteredCalendarMatches,
    policy,
    isDraftLocked,
    kpiSummary,
    userClubId,
    actor,
    canResolveConflicts,
    isMemberOfFederation,
    feedback,
    dismissFeedback,
    inspectedMatch,
    openMatchDetail,
    closeMatchDetail,
    reportDialog,
    openReportDialog,
    closeReportDialog,
    scheduleMatch,
    openScheduleDialog,
    closeScheduleDialog,
    walkoverMatch,
    openWalkoverDialog,
    closeWalkoverDialog,
    handleSubmitReport,
    handleConfirmPendingReport,
    handleResolveConflict,
    handleWalkover,
    handleUpdateSchedule,
  } = useFederationMatches({
    federationId,
    initialScenario,
    initialCompetitionId,
    initialTab,
  });

  if (!scenario && !isHydrated) {
    return (
      <div
        aria-busy="true"
        aria-label="Carregando Central de Jogos da federação"
        className="flex flex-col gap-5 pb-10 pt-4"
      >
        <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-24 rounded-xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        </div>
        <div className="h-80 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      </div>
    );
  }

  if (!scenario) {
    return (
      <div className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-14 text-center">
        <Shield
          className="mb-3 size-10 text-muted-foreground/70"
          aria-hidden="true"
        />
        <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
          Federação Não Encontrada
        </h1>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
          Não localizamos o calendário de partidas desta federação nesta sessão.
          Volte ao catálogo ou escolha uma federação ativa na sidebar.
        </p>
        <Button
          asChild
          variant="default"
          className="mt-5 h-10 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          <Link href="/app/federations">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Voltar para Federações</span>
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <MatchesHeader
        scenario={scenario}
        competitions={competitions}
        selectedCompetitionId={selectedCompetitionId}
        activeCompetition={activeCompetition}
        onSelectCompetition={setSelectedCompetitionId}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        policy={policy}
        kpiSummary={kpiSummary}
        isMemberOfFederation={isMemberOfFederation}
        isDraftLocked={isDraftLocked}
      />

      {/* Feedback reativo de ações (aria-live) */}
      <div role="status" aria-live="polite" aria-atomic="true">
        {feedback && (
          <div
            className={cn(
              "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs",
              feedback.tone === "primary"
                ? "border-primary/45 bg-primary/12 text-foreground"
                : feedback.tone === "secondary"
                  ? "border-secondary/45 bg-secondary/12 text-foreground"
                  : "border-tertiary/50 bg-tertiary/12 text-foreground",
            )}
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2
                className={cn(
                  "size-4 shrink-0",
                  feedback.tone === "primary"
                    ? "text-primary"
                    : feedback.tone === "secondary"
                      ? "text-secondary"
                      : "text-tertiary",
                )}
                aria-hidden="true"
              />
              <p className="font-sans font-medium">{feedback.message}</p>
            </div>
            <button
              type="button"
              aria-label="Fechar aviso"
              onClick={dismissFeedback}
              className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {isDraftLocked ? (
        <section className="rounded-2xl border border-secondary/45 bg-bento-card p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-secondary/45 bg-secondary/12 text-secondary">
                <Dices className="size-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                  Pré-Temporada • Aguardando Sala de Draft
                </span>
                <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
                  Calendário Oficial Será Gerado Após o Draft
                </h2>
                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
                  Assim que a distribuição de clubes e jogadores de{" "}
                  <strong className="text-foreground">
                    {scenario.federationName}
                  </strong>{" "}
                  for concluída, todas as rodadas das divisões e chaves de copa
                  aparecerão liberadas aqui para agendamento e súmulas.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                asChild
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href={`/app/federations/${federationId}/onboarding`}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Ir para Vínculo &amp; Lobby</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/standings`}>
                  <Trophy className="size-3.5" aria-hidden="true" />
                  <span>Ver Classificação</span>
                </Link>
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <>
          <MatchesKpiStrip summary={kpiSummary} onJumpToTab={setActiveTab} />

          <div
            id={`matches-tabpanel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`matches-tab-${activeTab}`}
          >
            {activeTab === "my_agenda" && (
              <MatchesMyAgendaView
                federationId={federationId}
                matches={competitionMatches}
                userClubId={userClubId}
                actor={actor}
                canResolveConflicts={canResolveConflicts}
                onInspect={openMatchDetail}
                onOpenReport={openReportDialog}
                onConfirmPending={handleConfirmPendingReport}
                onOpenSchedule={openScheduleDialog}
                onOpenWalkover={openWalkoverDialog}
                onJumpToTab={setActiveTab}
              />
            )}

            {activeTab === "calendar" && (
              <MatchesCalendarView
                availableRounds={availableRounds}
                selectedRoundId={selectedRoundId}
                onSelectRound={setSelectedRoundId}
                statusFilter={statusFilter}
                onChangeStatusFilter={setStatusFilter}
                searchQuery={searchQuery}
                onChangeSearchQuery={setSearchQuery}
                onlyMyClub={onlyMyClub}
                onToggleOnlyMyClub={setOnlyMyClub}
                matches={filteredCalendarMatches}
                userClubId={userClubId}
                actor={actor}
                canResolveConflicts={canResolveConflicts}
                onInspect={openMatchDetail}
                onOpenReport={openReportDialog}
                onConfirmPending={handleConfirmPendingReport}
                onOpenSchedule={openScheduleDialog}
                onOpenWalkover={openWalkoverDialog}
                onJumpToConflicts={() => setActiveTab("conflicts")}
              />
            )}

            {activeTab === "approvals" && (
              <MatchesApprovalsView
                matches={competitionMatches}
                userClubId={userClubId}
                actor={actor}
                canResolveConflicts={canResolveConflicts}
                onInspect={openMatchDetail}
                onOpenReport={openReportDialog}
                onConfirmPending={handleConfirmPendingReport}
                onOpenSchedule={openScheduleDialog}
                onOpenWalkover={openWalkoverDialog}
                onJumpToConflicts={() => setActiveTab("conflicts")}
              />
            )}

            {activeTab === "conflicts" && (
              <MatchesConflictsView
                matches={competitionMatches}
                policy={policy}
                canResolveConflicts={canResolveConflicts}
                onInspect={openMatchDetail}
                onResolveConflict={handleResolveConflict}
              />
            )}
          </div>
        </>
      )}

      {/* Drawer Lateral de Súmula & Auditoria */}
      <MatchDetailSheet
        match={inspectedMatch}
        federationId={federationId}
        actor={actor}
        canResolveConflicts={canResolveConflicts}
        onClose={closeMatchDetail}
        onOpenReport={openReportDialog}
        onConfirmPending={handleConfirmPendingReport}
        onOpenSchedule={openScheduleDialog}
        onOpenWalkover={openWalkoverDialog}
        onJumpToConflicts={() => setActiveTab("conflicts")}
      />

      {/* Modal de Registro / Contestação de Súmula */}
      <MatchReportDialog
        reportDialog={reportDialog}
        federationId={federationId}
        policy={policy}
        actor={actor}
        onClose={closeReportDialog}
        onSubmit={handleSubmitReport}
      />

      {/* Modal de Agendamento de Horário & Sala */}
      <MatchScheduleDialog
        match={scheduleMatch}
        actor={actor}
        onClose={closeScheduleDialog}
        onSaveSchedule={handleUpdateSchedule}
      />

      {/* Modal de Solicitação / Aplicação de W.O. */}
      <MatchWoDialog
        match={walkoverMatch}
        policy={policy}
        actor={actor}
        onClose={closeWalkoverDialog}
        onConfirmWalkover={handleWalkover}
      />
    </div>
  );
}
