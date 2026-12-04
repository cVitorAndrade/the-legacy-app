"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Dices,
  Lock,
  Shield,
  Trophy,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import { TrainingBoardView } from "./training-board-view";
import { TrainingDeployDialog } from "./training-deploy-dialog";
import { TrainingHeader } from "./training-header";
import { TrainingPitchCanvas } from "./training-pitch-canvas";
import { TrainingSessionSheet } from "./training-session-sheet";
import { TrainingSquadSidebar } from "./training-squad-sidebar";
import { useFederationTraining } from "./use-federation-training";

interface TrainingStateNoticeProps {
  tone: "primary" | "secondary" | "tertiary";
  eyebrow: string;
  title: string;
  description: ReactNode;
  icon: ReactNode;
  actions: ReactNode;
}

function TrainingStateNotice({
  tone,
  eyebrow,
  title,
  description,
  icon,
  actions,
}: TrainingStateNoticeProps) {
  const borderTone =
    tone === "secondary"
      ? "border-secondary/45"
      : tone === "tertiary"
        ? "border-tertiary/45"
        : "border-border/85";
  const iconTone =
    tone === "secondary"
      ? "border-secondary/45 bg-secondary/12 text-secondary"
      : tone === "tertiary"
        ? "border-tertiary/45 bg-tertiary/12 text-tertiary"
        : "border-primary/45 bg-primary/12 text-primary";
  const eyebrowTone =
    tone === "secondary"
      ? "text-secondary"
      : tone === "tertiary"
        ? "text-tertiary"
        : "text-primary";

  return (
    <section className={cn("rounded-2xl border bg-bento-card p-6 sm:p-8", borderTone)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div
            className={cn(
              "flex size-12 shrink-0 items-center justify-center rounded-xl border",
              iconTone,
            )}
          >
            {icon}
          </div>
          <div className="space-y-1.5">
            <span
              className={cn(
                "font-heading text-[10px] font-bold uppercase tracking-widest",
                eyebrowTone,
              )}
            >
              {eyebrow}
            </span>
            <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              {title}
            </h2>
            <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      </div>
    </section>
  );
}

interface TrainingPageShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}

export function TrainingPageShell({
  federationId,
  initialScenario,
  initialTab = null,
}: TrainingPageShellProps) {
  const {
    isHydrated,
    scenario,
    policy,
    activeClub,
    canManageTraining,
    isMemberOfFederation,
    isDraftLocked,
    trainingState,
    activeSessions,
    kpiSummary,
    activeTab,
    setActiveTab,
    armedPlayerId,
    armedPlayer,
    toggleArmPlayer,
    clearArmedPlayer,
    draggingPlayerId,
    setDraggingPlayerId,
    searchQuery,
    setSearchQuery,
    positionFilter,
    setPositionFilter,
    availabilityFilter,
    setAvailabilityFilter,
    filteredRosterPlayers,
    deployModal,
    openDeployModal,
    closeDeployModal,
    inspectedSession,
    inspectedPlayer,
    openSessionInspector,
    closeSessionInspector,
    feedback,
    dismissFeedback,
    handleStartSession,
    handleAccelerateSession,
    handleCancelSession,
    handleCompleteSession,
    handleAdvanceCycle,
    handleAutoAssign,
  } = useFederationTraining({
    federationId,
    initialScenario,
    initialTab,
  });

  if (!scenario && !isHydrated) {
    return (
      <div
        aria-busy="true"
        aria-label="Carregando Centro de Treinos"
        className="flex flex-col gap-5 pb-10 pt-4"
      >
        <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="h-[920px] flex-1 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-[640px] w-full shrink-0 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse lg:w-72 xl:w-88 2xl:w-92" />
        </div>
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
          Não localizamos o Centro de Treinos desta federação nesta sessão.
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
      <TrainingHeader
        scenario={scenario}
        activeClub={activeClub}
        policy={policy}
        kpiSummary={kpiSummary}
        currentCycleNumber={trainingState?.currentCycleNumber ?? null}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isMemberOfFederation={isMemberOfFederation}
        isDraftLocked={isDraftLocked}
        canManageTraining={canManageTraining}
        onAdvanceCycle={handleAdvanceCycle}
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
                  : feedback.tone === "quaternary"
                    ? "border-quaternary/45 bg-quaternary/12 text-foreground"
                    : "border-tertiary/50 bg-tertiary/12 text-foreground",
            )}
          >
            <div className="flex items-center gap-2.5">
              {feedback.tone === "tertiary" ? (
                <AlertTriangle
                  className="size-4 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className={cn(
                    "size-4 shrink-0",
                    feedback.tone === "primary"
                      ? "text-primary"
                      : feedback.tone === "secondary"
                        ? "text-secondary"
                        : "text-quaternary",
                  )}
                  aria-hidden="true"
                />
              )}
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

      {/* Estado 1: Draft Pendente */}
      {isDraftLocked ? (
        <TrainingStateNotice
          tone="secondary"
          eyebrow="Pré-Temporada • Aguardando Sala de Draft"
          title="Centro de Treinos Liberado Após o Draft"
          icon={<Dices className="size-6" aria-hidden="true" />}
          description={
            <>
              Assim que a distribuição de clubes e atletas de{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              for finalizada, o gramado do CT abrirá com todas as estações
              disponíveis para evolução do seu elenco.
            </>
          }
          actions={
            <>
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
                  <span>Classificação</span>
                </Link>
              </Button>
            </>
          }
        />
      ) : !policy.trainingEnabled ? (
        /* Estado 2: Treinos Desativados pelo Regulamento (ex.: PES 6 Vanilla) */
        <TrainingStateNotice
          tone="tertiary"
          eyebrow="Regulamento Oficial da Federação"
          title="Treinos Desativados Nesta Temporada"
          icon={<Lock className="size-6" aria-hidden="true" />}
          description={
            policy.disabledReason ??
            "A comissão organizadora manteve os atributos originais dos elencos sem evolução por treino nesta temporada."
          }
          actions={
            <>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/matches`}>
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  <span>Central de Jogos</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
              >
                <Link href={`/app/federations/${federationId}/standings`}>
                  <Trophy className="size-3.5" aria-hidden="true" />
                  <span>Classificação</span>
                </Link>
              </Button>
            </>
          }
        />
      ) : !activeClub || !trainingState || !kpiSummary ? (
        /* Estado 3: Usuário sem clube vinculado nesta federação */
        <TrainingStateNotice
          tone="primary"
          eyebrow="Vínculo Necessário"
          title="Assuma um Clube para Comandar o CT"
          icon={<UserCheck className="size-6" aria-hidden="true" />}
          description={
            <>
              O Centro de Treinos é exclusivo para técnicos com clube vinculado
              em{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>
              . Conclua seu vínculo no lobby para escalar jogadores nas estações
              do gramado.
            </>
          }
          actions={
            <Button
              asChild
              className="h-10 gap-2 bg-primary px-5 font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href={`/app/federations/${federationId}/onboarding`}>
                <UserCheck className="size-4" aria-hidden="true" />
                <span>Ir para Vínculo &amp; Clube</span>
              </Link>
            </Button>
          }
        />
      ) : (
        /* Estado 4: Centro de Treinamento Ativo */
        <div
          id={`training-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`training-tab-${activeTab}`}
        >
          {activeTab === "pitch" ? (
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
              <div className="min-w-0 flex-1">
                <TrainingPitchCanvas
                  trainingState={trainingState}
                  policy={policy}
                  kpiSummary={kpiSummary}
                  canManage={canManageTraining}
                  armedPlayer={armedPlayer}
                  draggingPlayerId={draggingPlayerId}
                  onClearArmedPlayer={clearArmedPlayer}
                  onOpenDeployModal={openDeployModal}
                  onInspectSession={openSessionInspector}
                  onCompleteSession={handleCompleteSession}
                  onAutoAssign={handleAutoAssign}
                  onEndDrag={() => setDraggingPlayerId(null)}
                />
              </div>

              <div className="w-full shrink-0 lg:sticky lg:top-4 lg:w-72 xl:w-88 2xl:w-92">
                <TrainingSquadSidebar
                  trainingState={trainingState}
                  filteredPlayers={filteredRosterPlayers}
                  kpiSummary={kpiSummary}
                  canManage={canManageTraining}
                  armedPlayerId={armedPlayerId}
                  draggingPlayerId={draggingPlayerId}
                  searchQuery={searchQuery}
                  positionFilter={positionFilter}
                  availabilityFilter={availabilityFilter}
                  onSearchChange={setSearchQuery}
                  onPositionFilterChange={setPositionFilter}
                  onAvailabilityFilterChange={setAvailabilityFilter}
                  onToggleArmPlayer={toggleArmPlayer}
                  onDragStartPlayer={setDraggingPlayerId}
                  onDragEndPlayer={() => setDraggingPlayerId(null)}
                  onQuickDeployPlayer={openDeployModal}
                  onInspectSession={openSessionInspector}
                />
              </div>
            </div>
          ) : (
            <TrainingBoardView
              trainingState={trainingState}
              activeSessions={activeSessions}
              policy={policy}
              canManage={canManageTraining}
              onInspectSession={openSessionInspector}
              onCompleteSession={handleCompleteSession}
              onJumpToPitch={() => setActiveTab("pitch")}
            />
          )}
        </div>
      )}

      {/* Modal de Alocação em Estação no Gramado */}
      <TrainingDeployDialog
        deployModal={deployModal}
        trainingState={trainingState}
        policy={policy}
        onClose={closeDeployModal}
        onConfirmDeploy={handleStartSession}
      />

      {/* Drawer Lateral de Ficha PES 6 & Gerenciamento da Sessão */}
      <TrainingSessionSheet
        session={inspectedSession}
        player={inspectedPlayer}
        policy={policy}
        canManage={canManageTraining}
        onClose={closeSessionInspector}
        onAccelerate={handleAccelerateSession}
        onCancel={handleCancelSession}
        onComplete={handleCompleteSession}
      />
    </div>
  );
}
