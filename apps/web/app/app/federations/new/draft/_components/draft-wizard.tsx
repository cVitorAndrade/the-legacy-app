"use client";

import type { OptionFileCatalogResponse } from "../../../../../../lib/option-file.api";
import { WizardOptCatalogBanner } from "../../_shared/wizard-opt-catalog-banner";
import { DraftContextBar } from "./draft-context-bar";
import { DraftModeSection } from "./draft-mode-section";
import { DraftOrderBalanceSection } from "./draft-order-balance-section";
import { DraftSimulatorSection } from "./draft-simulator-section";
import { DraftSummarySidebar } from "./draft-summary-sidebar";
import { DraftTurnRulesSection } from "./draft-turn-rules-section";
import {
  scrollToDraftStepSection,
  useDraftWizard,
} from "./use-draft-wizard";

interface DraftWizardProps {
  initialCatalog?: OptionFileCatalogResponse;
}

export function DraftWizard({ initialCatalog }: DraftWizardProps) {
  const {
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    setup,
    finances,
    config,
    simulation,
    validation,
    isDrawLocked,
    autoUnlockedNote,
    history,
    draftSaved,
    submitError,
    updateConfig,
    setManualClubOrder,
    resetManualClubOrder,
    setPendingSeedDraft,
    runDrawWithSeed,
    rerollDraw,
    toggleDrawLock,
    dismissAutoUnlockNote,
    applyQuickFix,
    saveDraft,
  } = useDraftWizard(initialCatalog);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px] gap-6 mt-2">
      <div className="min-w-0 flex flex-col gap-6">
        <WizardOptCatalogBanner
          isLoading={isLoadingSnapshot}
          error={snapshotLoadError}
          fallbackNotice={snapshotFallbackNotice}
          onRetry={retryCatalog}
        />

        <DraftContextBar setup={setup} validation={validation} />

        <DraftModeSection config={config} onUpdateConfig={updateConfig} />

        <DraftOrderBalanceSection
          config={config}
          setup={setup}
          isDrawLocked={isDrawLocked}
          surplusCount={
            simulation
              ? simulation.metrics.surplusCount
              : validation.surplusPlayersCount
          }
          onUpdateConfig={updateConfig}
          onSetManualClubOrder={setManualClubOrder}
          onResetManualClubOrder={resetManualClubOrder}
        />

        <DraftTurnRulesSection
          config={config}
          finances={finances}
          onUpdateConfig={updateConfig}
        />

        <DraftSimulatorSection
          config={config}
          setup={setup}
          simulation={simulation}
          isDrawLocked={isDrawLocked}
          autoUnlockedNote={autoUnlockedNote}
          history={history}
          onRunDraw={runDrawWithSeed}
          onRerollDraw={rerollDraw}
          onToggleLock={toggleDrawLock}
          onDismissAutoUnlockNote={dismissAutoUnlockNote}
          onPendingSeedChange={setPendingSeedDraft}
        />
      </div>

      <div className="min-w-0">
        <DraftSummarySidebar
          config={config}
          currencySymbol={finances.currencySymbol}
          simulation={simulation}
          validation={validation}
          isDrawLocked={isDrawLocked}
          isLoadingSnapshot={isLoadingSnapshot}
          snapshotLoadError={snapshotLoadError}
          draftSaved={draftSaved}
          submitError={submitError}
          onJumpToSection={scrollToDraftStepSection}
          onApplyQuickFix={applyQuickFix}
          onRunDraw={() => runDrawWithSeed()}
          onSave={saveDraft}
        />
      </div>
    </div>
  );
}
