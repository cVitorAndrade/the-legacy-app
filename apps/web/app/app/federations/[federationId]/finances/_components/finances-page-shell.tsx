"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Dices,
  Landmark,
  Shield,
  Trophy,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { FederationOnboardingScenario } from "../../onboarding/_components/onboarding-mock-data";
import { FinanceEntrySheet } from "./finance-entry-sheet";
import {
  FinanceAdjustmentDialog,
  FinanceSettlementDialog,
} from "./finance-treasury-dialogs";
import { FinancesHeader } from "./finances-header";
import { FinancesLeagueView } from "./finances-league-view";
import { FinancesLedgerView } from "./finances-ledger-view";
import { FinancesOverviewView } from "./finances-overview-view";
import { FinancesPayrollView } from "./finances-payroll-view";
import { FinancesSimulatorView } from "./finances-simulator-view";
import { useFederationFinances } from "./use-federation-finances";

interface FinanceStateNoticeProps {
  tone: "primary" | "secondary" | "tertiary";
  eyebrow: string;
  title: string;
  description: ReactNode;
  icon: ReactNode;
  actions: ReactNode;
}

function FinanceStateNotice({
  tone,
  eyebrow,
  title,
  description,
  icon,
  actions,
}: FinanceStateNoticeProps) {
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

interface FinancesPageShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
  initialTab?: string | null;
}

export function FinancesPageShell({
  federationId,
  initialScenario,
  initialTab = null,
}: FinancesPageShellProps) {
  const {
    isHydrated,
    scenario,
    activeClub,
    liveClubs,
    policy,
    isMemberOfFederation,
    isDraftLocked,
    isStaffOrAdmin,
    isEconomyFrozen,
    financeState,
    balances,
    payroll,
    cashflowTimeline,
    categoryBreakdown,
    healthAlerts,
    leagueFinanceRows,
    activeTab,
    setActiveTab,
    ledgerSearch,
    setLedgerSearch,
    ledgerDirectionFilter,
    setLedgerDirectionFilter,
    ledgerGroupFilter,
    setLedgerGroupFilter,
    ledgerRoundFilter,
    setLedgerRoundFilter,
    availableLedgerRounds,
    filteredLedgerEntries,
    inspectedEntry,
    openEntryInspector,
    closeEntryInspector,
    projectionScenario,
    setProjectionScenario,
    projectedFinalPosition,
    setProjectedFinalPosition,
    projectedCupStage,
    setProjectedCupStage,
    seasonProjection,
    simPurchasePrice,
    setSimPurchasePrice,
    simTargetOverall,
    setSimTargetOverall,
    simAcquisitionType,
    setSimAcquisitionType,
    simDepartingIds,
    simDepartureActionById,
    simCustomSalePriceById,
    toggleSimDepartingPlayer,
    setSimDepartureAction,
    setSimCustomSalePrice,
    resetTransferSimulator,
    transferSimulation,
    isAdjustmentDialogOpen,
    setAdjustmentDialogOpen,
    isSettlementDialogOpen,
    setSettlementDialogOpen,
    getRoundSettlementPreview,
    handlePostAdminAdjustment,
    handleReverseEntry,
    handleSettleNextRound,
    handleExportCsv,
    feedback,
    dismissFeedback,
  } = useFederationFinances({
    federationId,
    initialScenario,
    initialTab,
  });

  if (!isHydrated) {
    return (
      <div
        aria-busy="true"
        aria-label="Carregando Gestão Financeira"
        className="flex flex-col gap-5 pb-10 pt-4"
      >
        <div className="h-44 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-2xl border border-border/60 bg-bento-card/80 motion-safe:animate-pulse" />
      </div>
    );
  }

  if (!scenario || !policy) {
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
          Não localizamos o módulo financeiro desta federação nesta sessão.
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

  const defaultOpponentName =
    liveClubs.find(
      (club) =>
        club.id !== activeClub?.id &&
        club.divisionId === activeClub?.divisionId,
    )?.name ??
    liveClubs.find((club) => club.id !== activeClub?.id)?.name ??
    "Clube Adversário";

  return (
    <div className="flex flex-col gap-5 pb-12 pt-4">
      <FinancesHeader
        scenario={scenario}
        activeClub={activeClub}
        policy={policy}
        financeState={financeState}
        balances={balances}
        payroll={payroll}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isMemberOfFederation={isMemberOfFederation}
        isDraftLocked={isDraftLocked}
        isStaffOrAdmin={isStaffOrAdmin}
        isEconomyFrozen={isEconomyFrozen}
        onOpenAdjustmentDialog={() => setAdjustmentDialogOpen(true)}
        onOpenSettlementDialog={() => setSettlementDialogOpen(true)}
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

      {/* Estado 1: Federação sem Economia */}
      {!policy.economyEnabled ? (
        <FinanceStateNotice
          tone="secondary"
          eyebrow="Modo Competitivo Sem Economia"
          title="Módulo Financeiro Desativado Nesta Federação"
          icon={<Landmark className="size-6" aria-hidden="true" />}
          description={
            policy.disabledReason ??
            `A federação ${scenario.federationName} foi configurada sem caixa, salários ou premiações em moeda virtual.`
          }
          actions={
            <>
              <Button
                asChild
                className="h-9 gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Link href={`/app/federations/${federationId}/standings`}>
                  <Trophy className="size-3.5" aria-hidden="true" />
                  <span>Ver Classificação</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-9 gap-1.5 border-border/80 bg-card px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
              >
                <Link href="/app">
                  <span>Painel da Federação</span>
                </Link>
              </Button>
            </>
          }
        />
      ) : isDraftLocked ? (
        /* Estado 2: Pré-Temporada / Draft Pendente */
        <div className="flex flex-col gap-5">
          <FinanceStateNotice
            tone="secondary"
            eyebrow="Pré-Temporada • Aguardando Sala de Draft"
            title="Tesouraria Completa Liberada Após o Draft"
            icon={<Dices className="size-6" aria-hidden="true" />}
            description={
              <>
                O orçamento inicial e o regulamento econômico de{" "}
                <strong className="text-foreground">
                  {scenario.federationName}
                </strong>{" "}
                já estão configurados. Folha salarial, livro-razão e simulador
                de transferências serão abertos assim que os elencos forem
                definidos no Draft.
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

          <FinancesLeagueView
            divisions={scenario.divisions}
            leagueRows={leagueFinanceRows}
            policy={policy}
            financeState={financeState}
            isStaffOrAdmin={isStaffOrAdmin}
            isEconomyFrozen={isEconomyFrozen}
            onOpenAdjustmentDialog={() => setAdjustmentDialogOpen(true)}
            onOpenSettlementDialog={() => setSettlementDialogOpen(true)}
          />
        </div>
      ) : !activeClub || !financeState || !balances || !payroll ? (
        /* Estado 3: Usuário sem clube vinculado */
        <div className="flex flex-col gap-5">
          <FinanceStateNotice
            tone="primary"
            eyebrow={
              isStaffOrAdmin
                ? "Modo Staff / Comissão sem Clube"
                : "Vínculo Necessário"
            }
            title={
              isStaffOrAdmin
                ? "Visualizando Panorama Financeiro da Federação"
                : "Assuma um Clube para Acessar Sua Tesouraria"
            }
            icon={<UserCheck className="size-6" aria-hidden="true" />}
            description={
              isStaffOrAdmin ? (
                <>
                  Você atua como staff sem clube em{" "}
                  <strong className="text-foreground">
                    {scenario.federationName}
                  </strong>
                  . Acompanhe abaixo o ranking financeiro de todos os clubes e o
                  regulamento econômico ativo.
                </>
              ) : (
                <>
                  O livro-razão individual, folha salarial e simulador de
                  mercado ficam disponíveis assim que você assumir um clube em{" "}
                  <strong className="text-foreground">
                    {scenario.federationName}
                  </strong>
                  .
                </>
              )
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

          <FinancesLeagueView
            divisions={scenario.divisions}
            leagueRows={leagueFinanceRows}
            policy={policy}
            financeState={financeState}
            isStaffOrAdmin={isStaffOrAdmin}
            isEconomyFrozen={isEconomyFrozen}
            onOpenAdjustmentDialog={() => setAdjustmentDialogOpen(true)}
            onOpenSettlementDialog={() => setSettlementDialogOpen(true)}
          />
        </div>
      ) : (
        /* Estado 4: Gestão Financeira Completa do Clube */
        <div
          id={`finances-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`finances-tab-${activeTab}`}
        >
          {activeTab === "overview" && (
            <FinancesOverviewView
              financeState={financeState}
              policy={policy}
              balances={balances}
              payroll={payroll}
              cashflowTimeline={cashflowTimeline}
              categoryBreakdown={categoryBreakdown}
              healthAlerts={healthAlerts}
              seasonProjection={seasonProjection}
              onSelectTab={setActiveTab}
              onInspectEntry={openEntryInspector}
            />
          )}

          {activeTab === "ledger" && (
            <FinancesLedgerView
              policy={policy}
              balances={balances}
              entries={filteredLedgerEntries}
              search={ledgerSearch}
              onSearchChange={setLedgerSearch}
              directionFilter={ledgerDirectionFilter}
              onDirectionFilterChange={setLedgerDirectionFilter}
              groupFilter={ledgerGroupFilter}
              onGroupFilterChange={setLedgerGroupFilter}
              roundFilter={ledgerRoundFilter}
              onRoundFilterChange={setLedgerRoundFilter}
              availableRounds={availableLedgerRounds}
              onInspectEntry={openEntryInspector}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeTab === "payroll" && (
            <FinancesPayrollView
              federationId={scenario.federationId}
              policy={policy}
              payroll={payroll}
              currentRoundNumber={financeState.currentRoundNumber}
            />
          )}

          {activeTab === "simulator" &&
            seasonProjection &&
            transferSimulation && (
              <FinancesSimulatorView
                policy={policy}
                balances={balances}
                payroll={payroll}
                projectionScenario={projectionScenario}
                onProjectionScenarioChange={setProjectionScenario}
                projectedFinalPosition={projectedFinalPosition}
                onProjectedFinalPositionChange={setProjectedFinalPosition}
                projectedCupStage={projectedCupStage}
                onProjectedCupStageChange={setProjectedCupStage}
                seasonProjection={seasonProjection}
                simPurchasePrice={simPurchasePrice}
                onSimPurchasePriceChange={setSimPurchasePrice}
                simTargetOverall={simTargetOverall}
                onSimTargetOverallChange={setSimTargetOverall}
                simAcquisitionType={simAcquisitionType}
                onSimAcquisitionTypeChange={setSimAcquisitionType}
                simDepartingIds={simDepartingIds}
                simDepartureActionById={simDepartureActionById}
                simCustomSalePriceById={simCustomSalePriceById}
                onToggleSimDepartingPlayer={toggleSimDepartingPlayer}
                onSetSimDepartureAction={setSimDepartureAction}
                onSetSimCustomSalePrice={setSimCustomSalePrice}
                onResetSimulator={resetTransferSimulator}
                transferSimulation={transferSimulation}
              />
            )}

          {activeTab === "league" && (
            <FinancesLeagueView
              divisions={scenario.divisions}
              leagueRows={leagueFinanceRows}
              policy={policy}
              financeState={financeState}
              isStaffOrAdmin={isStaffOrAdmin}
              isEconomyFrozen={isEconomyFrozen}
              onOpenAdjustmentDialog={() => setAdjustmentDialogOpen(true)}
              onOpenSettlementDialog={() => setSettlementDialogOpen(true)}
            />
          )}
        </div>
      )}

      {/* Drawer de Recibo & Estorno Auditável */}
      <FinanceEntrySheet
        entry={inspectedEntry}
        policy={policy}
        balances={balances}
        canReverse={isStaffOrAdmin && policy.economyEnabled && !isEconomyFrozen}
        onClose={closeEntryInspector}
        onReverseEntry={handleReverseEntry}
      />

      {/* Modais de Tesouraria Staff */}
      {activeClub && financeState && (
        <>
          <FinanceAdjustmentDialog
            open={isAdjustmentDialogOpen}
            onOpenChange={setAdjustmentDialogOpen}
            clubName={activeClub.name}
            policy={policy}
            onSubmitAdjustment={handlePostAdminAdjustment}
          />
          <FinanceSettlementDialog
            open={isSettlementDialogOpen}
            onOpenChange={setSettlementDialogOpen}
            clubName={activeClub.name}
            defaultOpponentName={defaultOpponentName}
            policy={policy}
            getPreview={getRoundSettlementPreview}
            onConfirmSettlement={handleSettleNextRound}
          />
        </>
      )}
    </div>
  );
}
