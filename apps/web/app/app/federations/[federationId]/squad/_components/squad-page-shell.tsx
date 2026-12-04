"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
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
import { SquadContractsView } from "./squad-contracts-view";
import { SquadHeader } from "./squad-header";
import { SquadPitchCanvas } from "./squad-pitch-canvas";
import { SquadPlayerSheet } from "./squad-player-sheet";
import { SquadRosterSidebar } from "./squad-roster-sidebar";
import { SquadStrategyView } from "./squad-strategy-view";
import { useFederationSquad } from "./use-federation-squad";

interface SquadStateNoticeProps {
  tone: "primary" | "secondary" | "tertiary";
  eyebrow: string;
  title: string;
  description: ReactNode;
  icon: ReactNode;
  actions: ReactNode;
}

function SquadStateNotice({
  tone,
  eyebrow,
  title,
  description,
  icon,
  actions,
}: SquadStateNoticeProps) {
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

interface SquadPageShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}

export function SquadPageShell({
  federationId,
  initialScenario,
  initialTab = null,
}: SquadPageShellProps) {
  const {
    isHydrated,
    scenario,
    activeClub,
    rules,
    canManageSquad,
    isMemberOfFederation,
    isDraftLocked,
    squadState,
    activePlan,
    starterSlotByPlayerId,
    kpiSummary,
    sectorDepth,
    activeTab,
    setActiveTab,
    pitchMode,
    setPitchMode,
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
    lineupFilter,
    setLineupFilter,
    sortKey,
    setSortKey,
    filteredSidebarPlayers,
    inspectedPlayer,
    openPlayerInspector,
    closePlayerInspector,
    feedback,
    dismissFeedback,
    handleSwitchPlan,
    handleChangeFormation,
    handleAssignOrSwapToSlot,
    handleSwapPlayers,
    handleRepositionSlot,
    handleResetPositions,
    handleApplyBestLineup,
    handleApplyBestFormation,
    handleUpdateSetPiece,
    handleAutoAssignSetPieces,
    handleUpdateInstructions,
    handleUpdateShirtNumber,
    handleUpdateTransferListing,
  } = useFederationSquad({
    federationId,
    initialScenario,
    initialTab,
  });

  if (!isHydrated) {
    return (
      <div
        aria-busy="true"
        aria-label="Carregando Central de Elenco"
        className="flex flex-col gap-5 pb-10 pt-4"
      >
        <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:group-data-[state=expanded]/sidebar-wrapper:flex-col xl:group-data-[state=expanded]/sidebar-wrapper:flex-row">
          <div className="h-[780px] flex-1 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
          <div className="h-[580px] w-full shrink-0 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse lg:w-72 lg:group-data-[state=expanded]/sidebar-wrapper:w-full xl:w-88 xl:group-data-[state=expanded]/sidebar-wrapper:w-84 2xl:w-92" />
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
          Não localizamos a Central de Elenco desta federação nesta sessão.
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

  const inspectedStarterSlot = inspectedPlayer
    ? (starterSlotByPlayerId.get(inspectedPlayer.id) ?? null)
    : null;

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <SquadHeader
        scenario={scenario}
        activeClub={activeClub}
        rules={rules}
        activePlan={activePlan}
        kpiSummary={kpiSummary}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isMemberOfFederation={isMemberOfFederation}
        isDraftLocked={isDraftLocked}
      />

      {/* Feedback reativo de ações (aria-live) */}
      <div role="status" aria-live="polite" aria-atomic="true">
        {feedback && (
          <div
            key={feedback.id}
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
        <SquadStateNotice
          tone="secondary"
          eyebrow="Pré-Temporada • Aguardando Sala de Draft"
          title="Central de Elenco Liberada Após o Draft"
          icon={<Dices className="size-6" aria-hidden="true" />}
          description={
            <>
              Assim que a distribuição de clubes e atletas de{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>{" "}
              for concluída, a prancheta tática abrirá com seu elenco completo
              para escalar os 11 titulares e definir os planos de jogo.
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
      ) : !activeClub || !squadState || !activePlan || !kpiSummary || !rules ? (
        /* Estado 2: Usuário sem clube vinculado */
        <SquadStateNotice
          tone="primary"
          eyebrow="Vínculo Necessário"
          title="Assuma um Clube para Montar Sua Escalação"
          icon={<UserCheck className="size-6" aria-hidden="true" />}
          description={
            <>
              A Central de Elenco é exclusiva para técnicos com clube vinculado
              em{" "}
              <strong className="text-foreground">
                {scenario.federationName}
              </strong>
              . Conclua seu vínculo no lobby para acessar o gramado tático e
              gerenciar contratos.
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
        /* Estado 3: Central de Elenco Ativa */
        <div
          id={`squad-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`squad-tab-${activeTab}`}
        >
          {activeTab === "tactics" ? (
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:group-data-[state=expanded]/sidebar-wrapper:flex-col xl:group-data-[state=expanded]/sidebar-wrapper:flex-row">
              <div className="min-w-0 flex-1">
                <SquadPitchCanvas
                  activePlan={activePlan}
                  players={squadState.players}
                  kpiSummary={kpiSummary}
                  canManage={canManageSquad}
                  pitchMode={pitchMode}
                  onPitchModeChange={setPitchMode}
                  armedPlayer={armedPlayer}
                  draggingPlayerId={draggingPlayerId}
                  onClearArmedPlayer={clearArmedPlayer}
                  onToggleArmPlayer={toggleArmPlayer}
                  onDragStartPlayer={setDraggingPlayerId}
                  onDragEndPlayer={() => setDraggingPlayerId(null)}
                  onSwitchPlan={handleSwitchPlan}
                  onChangeFormation={handleChangeFormation}
                  onAssignOrSwapToSlot={handleAssignOrSwapToSlot}
                  onRepositionSlot={handleRepositionSlot}
                  onResetPositions={handleResetPositions}
                  onApplyBestLineup={handleApplyBestLineup}
                  onApplyBestFormation={handleApplyBestFormation}
                  onInspectPlayer={openPlayerInspector}
                />
              </div>

              <div className="w-full shrink-0 lg:sticky lg:top-4 lg:w-72 lg:group-data-[state=expanded]/sidebar-wrapper:static lg:group-data-[state=expanded]/sidebar-wrapper:w-full xl:w-88 xl:group-data-[state=expanded]/sidebar-wrapper:sticky xl:group-data-[state=expanded]/sidebar-wrapper:top-4 xl:group-data-[state=expanded]/sidebar-wrapper:w-84 2xl:w-92">
                <SquadRosterSidebar
                  activePlan={activePlan}
                  filteredPlayers={filteredSidebarPlayers}
                  starterSlotByPlayerId={starterSlotByPlayerId}
                  kpiSummary={kpiSummary}
                  canManage={canManageSquad}
                  pitchMode={pitchMode}
                  armedPlayerId={armedPlayerId}
                  draggingPlayerId={draggingPlayerId}
                  searchQuery={searchQuery}
                  positionFilter={positionFilter}
                  lineupFilter={lineupFilter}
                  sortKey={sortKey}
                  onSearchChange={setSearchQuery}
                  onPositionFilterChange={setPositionFilter}
                  onLineupFilterChange={setLineupFilter}
                  onSortChange={setSortKey}
                  onToggleArmPlayer={toggleArmPlayer}
                  onSwapPlayers={handleSwapPlayers}
                  onDragStartPlayer={setDraggingPlayerId}
                  onDragEndPlayer={() => setDraggingPlayerId(null)}
                  onInspectPlayer={openPlayerInspector}
                />
              </div>
            </div>
          ) : activeTab === "roster" ? (
            <SquadContractsView
              squadState={squadState}
              rules={rules}
              kpiSummary={kpiSummary}
              starterSlotByPlayerId={starterSlotByPlayerId}
              canManage={canManageSquad}
              onInspectPlayer={openPlayerInspector}
              onUpdateTransferListing={handleUpdateTransferListing}
            />
          ) : (
            <SquadStrategyView
              federationId={scenario.federationId}
              squadState={squadState}
              activePlan={activePlan}
              rules={rules}
              sectorDepth={sectorDepth}
              canManage={canManageSquad}
              onSwitchPlan={handleSwitchPlan}
              onUpdateSetPiece={handleUpdateSetPiece}
              onAutoAssignSetPieces={handleAutoAssignSetPieces}
              onUpdateInstructions={handleUpdateInstructions}
              onJumpToPitch={() => setActiveTab("tactics")}
            />
          )}
        </div>
      )}

      {/* Drawer Lateral de Raio-X PES 6 & Gestão do Atleta */}
      <SquadPlayerSheet
        federationId={scenario.federationId}
        player={inspectedPlayer}
        activePlan={activePlan}
        starterSlot={inspectedStarterSlot}
        rules={rules}
        canManage={canManageSquad}
        feedback={feedback}
        onDismissFeedback={dismissFeedback}
        onClose={closePlayerInspector}
        onUpdateShirtNumber={handleUpdateShirtNumber}
        onUpdateTransferListing={handleUpdateTransferListing}
        onUpdateSetPiece={handleUpdateSetPiece}
      />
    </div>
  );
}
