"use client";

import { AuctionsDefaultsSection } from "./auctions-defaults-section";
import { DeadlinesWoSection } from "./deadlines-wo-section";
import { DisciplineSection } from "./discipline-section";
import { LoansClauseSection } from "./loans-clause-section";
import { MatchRegistrationSection } from "./match-registration-section";
import { OperationsContextBar } from "./operations-context-bar";
import { OperationsSummarySidebar } from "./operations-summary-sidebar";
import { ProposalsListingSection } from "./proposals-listing-section";
import { TrainingSection } from "./training-section";
import { TransferWindowsSection } from "./transfer-windows-section";
import {
  scrollToOperationSection,
  useOperationsWizard,
} from "./use-operations-wizard";

export function OperationsWizard() {
  const {
    competitions,
    finances,
    config,
    autoPromotedDetailNote,
    autoExpireAdjustedNote,
    draftSaved,
    submitError,
    validation,
    updateConfig,
    toggleYellowSuspension,
    toggleRedSuspension,
    addTransferWindow,
    updateTransferWindow,
    removeTransferWindow,
    applyQuickFix,
    dismissAutoDetailNote,
    dismissAutoExpireNote,
    saveDraft,
  } = useOperationsWizard();

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px] gap-6 mt-2">
      <div className="min-w-0 flex flex-col gap-6">
        <OperationsContextBar
          competitions={competitions}
          finances={finances}
          validation={validation}
        />

        <MatchRegistrationSection
          config={config}
          validation={validation}
          autoExpireAdjustedNote={autoExpireAdjustedNote}
          onUpdateConfig={updateConfig}
          onApplyQuickFix={applyQuickFix}
          onDismissAutoExpireNote={dismissAutoExpireNote}
        />

        <DeadlinesWoSection
          config={config}
          competitions={competitions}
          finances={finances}
          validation={validation}
          onUpdateConfig={updateConfig}
        />

        <DisciplineSection
          config={config}
          validation={validation}
          autoPromotedDetailNote={autoPromotedDetailNote}
          onUpdateConfig={updateConfig}
          onToggleYellowSuspension={toggleYellowSuspension}
          onToggleRedSuspension={toggleRedSuspension}
          onDismissAutoDetailNote={dismissAutoDetailNote}
        />

        <TrainingSection config={config} onUpdateConfig={updateConfig} />

        <ProposalsListingSection
          config={config}
          finances={finances}
          validation={validation}
          onUpdateConfig={updateConfig}
        />

        <TransferWindowsSection
          config={config}
          competitions={competitions}
          validation={validation}
          onUpdateConfig={updateConfig}
          onAddWindow={addTransferWindow}
          onUpdateWindow={updateTransferWindow}
          onRemoveWindow={removeTransferWindow}
        />

        <AuctionsDefaultsSection
          config={config}
          finances={finances}
          validation={validation}
          onUpdateConfig={updateConfig}
          onJumpToSection={scrollToOperationSection}
        />

        <LoansClauseSection
          config={config}
          validation={validation}
          onUpdateConfig={updateConfig}
        />
      </div>

      <div className="min-w-0">
        <OperationsSummarySidebar
          config={config}
          finances={finances}
          validation={validation}
          draftSaved={draftSaved}
          submitError={submitError}
          onJumpToSection={scrollToOperationSection}
          onApplyQuickFix={applyQuickFix}
          onSave={saveDraft}
        />
      </div>
    </div>
  );
}
