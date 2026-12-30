"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Dices,
  EyeOff,
  FileSpreadsheet,
  RefreshCw,
  Shield,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import FederationSquadLoading from "../loading";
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
    <section
      className={cn(
        "rounded-2xl border bg-bento-card p-6 sm:p-8",
        borderTone,
      )}
    >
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
}

export function SquadPageShell({ federationId }: SquadPageShellProps) {
  const {
    isLoading,
    isSaving,
    loadError,
    hasCustomQueryParams,
    resetQueryParams,
    apiData,
    squadState,
    rosterPlayers,
    activePlan,
    starterSlotByPlayerId,
    kpiSummary,
    sectorDepth,
    canManageSquad,
    isDraftLocked,
    isRosterMasked,
    activeTab,
    setActiveTab,
    selectClub,
    selectSeason,
    reloadSquad,
    pitchMode,
    setPitchMode,
    selectedTacticalSlotIndex,
    setSelectedTacticalSlotIndex,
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
    handlePromotePlanToPrimary,
    handleChangeFormation,
    handleAssignOrSwapToSlot,
    handleSwapPlayers,
    handleRepositionSlot,
    handleResetPositions,
    handleApplyBestLineup,
    handleApplyBestFormation,
    handleToggleSlotAttackArrow,
    handleUpdateSlotDefenseMentality,
    handleUpdateTeamSettings,
    handleUpdateSetPiece,
    handleAutoAssignSetPieces,
    handleUpdateQuickStrategySlot,
    handleUpdateCbOverlap,
    handleUpdateStrategyAuto,
    handleUpdateShirtNumber,
    handleUpdateTransferListing,
  } = useFederationSquad({ federationId });

  if (isLoading && !apiData) {
    return <FederationSquadLoading />;
  }

  if (loadError || !apiData) {
    const isFederationMissing = loadError?.code === "FEDERATION_NOT_FOUND";
    const isScopedNotFound =
      hasCustomQueryParams &&
      (loadError?.code === "SQUAD_CLUB_NOT_FOUND" ||
        loadError?.code === "SQUAD_SEASON_NOT_FOUND" ||
        loadError?.code === "RESOURCE_NOT_FOUND");

    return (
      <div
        role="alert"
        className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-tertiary/55 bg-bento-card px-6 py-14 text-center"
      >
        <Shield
          className="mb-3 size-10 text-tertiary/80"
          aria-hidden="true"
        />
        <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
          {isFederationMissing
            ? "Federação Não Encontrada"
            : "Não Foi Possível Carregar o Elenco"}
        </h1>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
          {loadError?.message ??
            "Não localizamos a Central de Elenco desta federação."}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {isScopedNotFound && (
            <Button
              type="button"
              onClick={resetQueryParams}
              className="h-10 cursor-pointer gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Shield className="size-4" aria-hidden="true" />
              <span>Voltar ao Elenco Padrão</span>
            </Button>
          )}
          {!isFederationMissing && !isScopedNotFound && (
            <Button
              type="button"
              onClick={() => void reloadSquad()}
              className="h-10 cursor-pointer gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Tentar Novamente</span>
            </Button>
          )}
          <Button
            asChild
            variant="outline"
            className="h-10 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
          >
            <Link href="/app/my-federations">
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Voltar para Minhas Federações</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const inspectedStarterSlot = inspectedPlayer
    ? (starterSlotByPlayerId.get(inspectedPlayer.id) ?? null)
    : null;
  const isSheetOpen = Boolean(inspectedPlayer);
  const hasRosterAvailable =
    !isDraftLocked && !isRosterMasked && rosterPlayers.length > 0;
  const hasTacticsAvailable = Boolean(squadState && activePlan);
  const showActiveTabs = Boolean(hasRosterAvailable && kpiSummary);
  const primaryPlanFormationId =
    squadState?.plans.plan_a.formationId ?? null;

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <SquadHeader
        apiData={apiData}
        activePlan={activePlan}
        primaryPlanFormationId={primaryPlanFormationId}
        kpiSummary={kpiSummary}
        activeTab={activeTab}
        showTabs={showActiveTabs}
        onSelectTab={setActiveTab}
        onSelectClub={selectClub}
        onSelectSeason={selectSeason}
        canManageSquad={canManageSquad}
        isSaving={isSaving}
        isLoading={isLoading}
      />

      {/* Regiões live estáveis (suprimidas enquanto o Sheet estiver aberto) */}
      {!isSheetOpen && (
        <>
          <div role="status" aria-live="polite" aria-atomic="true">
            {feedback && feedback.tone !== "tertiary" && (
              <div
                key={feedback.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs",
                  feedback.tone === "primary"
                    ? "border-primary/45 bg-primary/12 text-foreground"
                    : feedback.tone === "secondary"
                      ? "border-secondary/45 bg-secondary/12 text-foreground"
                      : "border-quaternary/45 bg-quaternary/12 text-foreground",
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
                          : "text-quaternary",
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
          <div role="alert" aria-live="assertive" aria-atomic="true">
            {feedback && feedback.tone === "tertiary" && (
              <div
                key={feedback.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tertiary/50 bg-tertiary/12 px-4 py-3 text-xs text-foreground"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle
                    className="size-4 shrink-0 text-tertiary"
                    aria-hidden="true"
                  />
                  <p className="font-sans font-medium">{feedback.message}</p>
                </div>

                <div className="flex items-center gap-2">
                  {feedback.isVersionConflict && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        dismissFeedback();
                        void reloadSquad();
                      }}
                      className="h-7 cursor-pointer gap-1.5 border-tertiary/60 bg-tertiary/15 px-2.5 font-heading text-[10px] font-black uppercase tracking-wider text-tertiary hover:bg-tertiary/25"
                    >
                      <RefreshCw className="size-3" aria-hidden="true" />
                      <span>Recarregar Prancheta</span>
                    </Button>
                  )}
                  <button
                    type="button"
                    aria-label="Fechar aviso"
                    onClick={dismissFeedback}
                    className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Estado 1: Draft Pendente */}
      {isDraftLocked ? (
        <SquadStateNotice
          tone="secondary"
          eyebrow="Pré-Temporada • Aguardando Sala de Draft"
          title="Central de Elenco Liberada Após o Draft"
          icon={<Dices className="size-6" aria-hidden="true" />}
          description={
            <>
              Assim que o draft ao vivo de{" "}
              <strong className="text-foreground">
                {apiData.federation.name}
              </strong>{" "}
              for concluído, a prancheta PES 6 (364B) será liberada com os
              atletas sorteados para escalar seus 11 titulares.
            </>
          }
          actions={
            <>
              <Button
                asChild
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href={`/app/federations/${federationId}/draft`}>
                  <Dices className="size-3.5" aria-hidden="true" />
                  <span>Abrir Sala de Draft</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href={`/app/federations/${federationId}/onboarding`}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Vínculo &amp; Lobby</span>
                </Link>
              </Button>
            </>
          }
        />
      ) : isRosterMasked ? (
        /* Estado 2: Elenco mascarado (FED-MEM-02: clubes vagos pré-sorteados em self_pick cego) */
        <SquadStateNotice
          tone="tertiary"
          eyebrow="Sigilo de Pré-Sorteio (FED-MEM-02)"
          title="Elenco de Clube Vago em Sigilo"
          icon={<EyeOff className="size-6" aria-hidden="true" />}
          description={
            <>
              A política desta federação oculta os elencos pré-sorteados de{" "}
              <strong className="text-foreground">clubes vagos</strong> no modo
              de escolha livre (self-pick). Assim que um técnico assume o clube,
              o elenco é revelado automaticamente.{" "}
              {apiData.viewer.clubId
                ? "Selecione seu próprio clube no menu acima para editar sua prancheta."
                : "Assuma um clube no lobby para revelar e gerenciar seu elenco."}
            </>
          }
          actions={
            apiData.viewer.clubId ? (
              <Button
                type="button"
                onClick={() => selectClub(apiData.viewer.clubId!)}
                className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Shield className="size-3.5" aria-hidden="true" />
                <span>Abrir Meu Clube</span>
              </Button>
            ) : (
              <Button
                asChild
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href={`/app/federations/${federationId}/onboarding`}>
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>Assumir Clube no Lobby</span>
                </Link>
              </Button>
            )
          }
        />
      ) : !hasRosterAvailable || !kpiSummary ? (
        /* Estado 3: Clube sem nenhum atleta (0 jogadores) */
        <SquadStateNotice
          tone="primary"
          eyebrow="Elenco Vazio"
          title="Nenhum Atleta Provisionado Neste Clube"
          icon={<UserCheck className="size-6" aria-hidden="true" />}
          description={
            <>
              O clube{" "}
              <strong className="text-foreground">{apiData.club.name}</strong>{" "}
              ainda não possui atletas registrados nesta temporada. O PES 6
              exige pelo menos 11 jogadores para ativar a prancheta tática.
            </>
          }
          actions={
            <Button
              asChild
              variant="outline"
              className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
            >
              <Link href={`/app/federations/${federationId}/onboarding`}>
                <UserCheck className="size-3.5" aria-hidden="true" />
                <span>Voltar ao Lobby</span>
              </Link>
            </Button>
          }
        />
      ) : (
        /* Estado 4: Central de Elenco Ativa (1..10 libera aba Contratos; >= 11 libera todas) */
        <div
          id={`squad-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`squad-tab-${activeTab}`}
        >
          {activeTab === "roster" ? (
            <SquadContractsView
              key={`${apiData.club.id}:${apiData.season.id}`}
              players={rosterPlayers}
              currencySymbol={apiData.federation.currencySymbol}
              salariesEnabled={apiData.season.salariesEnabled}
              ovrReferenceValueEnabled={apiData.season.ovrReferenceValueEnabled}
              loansEnabled={apiData.season.loansEnabled}
              windowRegime={apiData.season.windowRegime}
              hasOpenEmergencyWindow={apiData.season.hasOpenEmergencyWindow}
              canListForSale={apiData.season.canListForSale}
              canListForLoan={apiData.season.canListForLoan}
              clubIsEconomyFrozen={apiData.club.isEconomyFrozen}
              maxRosterSize={apiData.summary.maxRosterSize}
              kpiSummary={kpiSummary}
              starterSlotByPlayerId={starterSlotByPlayerId}
              canManage={canManageSquad}
              isSaving={isSaving}
              onInspectPlayer={openPlayerInspector}
              onUpdateTransferListing={(pid, listing) =>
                void handleUpdateTransferListing(pid, listing)
              }
            />
          ) : !hasTacticsAvailable || !squadState || !activePlan ? (
            /* Regra: D5 (A16-13) — bloqueio < 11 atletas restrito às abas táticas */
            <SquadStateNotice
              tone="primary"
              eyebrow="Prancheta Bloqueada • Menos de 11 Atletas"
              title="Aguardando Provisionamento de 11 Atletas"
              icon={<UserCheck className="size-6" aria-hidden="true" />}
              description={
                <>
                  O clube{" "}
                  <strong className="text-foreground">
                    {apiData.club.name}
                  </strong>{" "}
                  possui atualmente {rosterPlayers.length} atleta(s). O PES 6
                  exige pelo menos 11 jogadores registrados para montar a
                  prancheta tática, mas você já pode consultar contratos e
                  fichas na aba <strong>Elenco &amp; Contratos</strong>.
                </>
              }
              actions={
                <>
                  <Button
                    type="button"
                    onClick={() => setActiveTab("roster")}
                    className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  >
                    <FileSpreadsheet
                      className="size-3.5"
                      aria-hidden="true"
                    />
                    <span>Abrir Elenco &amp; Contratos</span>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
                  >
                    <Link href={`/app/federations/${federationId}/onboarding`}>
                      <UserCheck className="size-3.5" aria-hidden="true" />
                      <span>Voltar ao Lobby</span>
                    </Link>
                  </Button>
                </>
              }
            />
          ) : activeTab === "tactics" ? (
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:group-data-[state=expanded]/sidebar-wrapper:flex-col xl:group-data-[state=expanded]/sidebar-wrapper:flex-row">
              <div className="min-w-0 flex-1">
                <SquadPitchCanvas
                  activePlan={activePlan}
                  setPieces={squadState.setPieces}
                  quickStrategies={squadState.quickStrategies}
                  cbOverlapStarterIndex={squadState.cbOverlapStarterIndex}
                  players={squadState.players}
                  kpiSummary={kpiSummary}
                  canManage={canManageSquad}
                  isSaving={isSaving}
                  pitchMode={pitchMode}
                  onPitchModeChange={setPitchMode}
                  selectedTacticalSlotIndex={selectedTacticalSlotIndex}
                  onSelectTacticalSlot={setSelectedTacticalSlotIndex}
                  armedPlayer={armedPlayer}
                  draggingPlayerId={draggingPlayerId}
                  onClearArmedPlayer={clearArmedPlayer}
                  onToggleArmPlayer={toggleArmPlayer}
                  onDragStartPlayer={setDraggingPlayerId}
                  onDragEndPlayer={() => setDraggingPlayerId(null)}
                  onSwitchPlan={handleSwitchPlan}
                  onPromotePlanToPrimary={(src) =>
                    void handlePromotePlanToPrimary(src)
                  }
                  onChangeFormation={(f) => void handleChangeFormation(f)}
                  onAssignOrSwapToSlot={(pid, idx) =>
                    void handleAssignOrSwapToSlot(pid, idx)
                  }
                  onRepositionSlot={(idx, x, y) =>
                    void handleRepositionSlot(idx, x, y)
                  }
                  onResetPositions={() => void handleResetPositions()}
                  onApplyBestLineup={() => void handleApplyBestLineup()}
                  onApplyBestFormation={() => void handleApplyBestFormation()}
                  onToggleAttackArrow={(idx, mask) =>
                    void handleToggleSlotAttackArrow(idx, mask)
                  }
                  onUpdateDefenseMentality={(idx, ment) =>
                    void handleUpdateSlotDefenseMentality(idx, ment)
                  }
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
                  isSaving={isSaving}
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
                  onSwapPlayers={(a, b) => void handleSwapPlayers(a, b)}
                  onDragStartPlayer={setDraggingPlayerId}
                  onDragEndPlayer={() => setDraggingPlayerId(null)}
                  onInspectPlayer={openPlayerInspector}
                />
              </div>
            </div>
          ) : (
            <SquadStrategyView
              federationId={apiData.federation.id}
              federationTimezone={apiData.federation.timezone}
              squadState={squadState}
              activePlan={activePlan}
              sectorDepth={sectorDepth}
              canManage={canManageSquad}
              isSaving={isSaving}
              onSwitchPlan={handleSwitchPlan}
              onPromotePlanToPrimary={(src) =>
                void handlePromotePlanToPrimary(src)
              }
              onUpdateSetPiece={(role, pid) =>
                void handleUpdateSetPiece(role, pid)
              }
              onAutoAssignSetPieces={() => void handleAutoAssignSetPieces()}
              onUpdateTeamSettings={(patch) =>
                void handleUpdateTeamSettings(patch)
              }
              onUpdateQuickStrategy={(btnIdx, code) =>
                void handleUpdateQuickStrategySlot(btnIdx, code)
              }
              onUpdateCbOverlap={(idx) => void handleUpdateCbOverlap(idx)}
              onUpdateStrategyAuto={(auto) =>
                void handleUpdateStrategyAuto(auto)
              }
              onJumpToPitch={() => setActiveTab("tactics")}
            />
          )}
        </div>
      )}

      {/* Drawer Lateral de Raio-X PES 6 & Gestão do Atleta (funciona inclusive com 1..10 atletas) */}
      <SquadPlayerSheet
        federationId={apiData.federation.id}
        currencySymbol={apiData.federation.currencySymbol}
        salariesEnabled={apiData.season.salariesEnabled}
        ovrReferenceValueEnabled={apiData.season.ovrReferenceValueEnabled}
        loansEnabled={apiData.season.loansEnabled}
        windowRegime={apiData.season.windowRegime}
        hasOpenEmergencyWindow={apiData.season.hasOpenEmergencyWindow}
        canListForSale={apiData.season.canListForSale}
        canListForLoan={apiData.season.canListForLoan}
        clubIsEconomyFrozen={apiData.club.isEconomyFrozen}
        trainingEnabled={apiData.season.trainingEnabled}
        trainingAllowPositions={apiData.season.trainingAllowPositions}
        player={inspectedPlayer}
        squadState={squadState}
        activePlan={activePlan}
        starterSlot={inspectedStarterSlot}
        canManage={canManageSquad}
        isSaving={isSaving}
        feedback={feedback}
        onDismissFeedback={dismissFeedback}
        onReload={() => {
          dismissFeedback();
          void reloadSquad();
        }}
        onClose={closePlayerInspector}
        onUpdateShirtNumber={(pid, num) =>
          void handleUpdateShirtNumber(pid, num)
        }
        onUpdateTransferListing={(pid, listing) =>
          void handleUpdateTransferListing(pid, listing)
        }
        onUpdateSetPiece={(role, pid) => void handleUpdateSetPiece(role, pid)}
        onToggleAttackArrow={(idx, mask) =>
          void handleToggleSlotAttackArrow(idx, mask)
        }
        onUpdateDefenseMentality={(idx, ment) =>
          void handleUpdateSlotDefenseMentality(idx, ment)
        }
      />
    </div>
  );
}
