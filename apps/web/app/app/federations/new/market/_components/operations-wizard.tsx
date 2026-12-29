"use client";

import { AuctionsDefaultsSection } from "./auctions-defaults-section";
import { DeadlinesWoSection } from "./deadlines-wo-section";
import { DisciplineSection } from "./discipline-section";
import { LoansSection } from "./loans-section";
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
    timezone,
    competitions,
    finances,
    config,
    autoPromotedDetailNote,
    canUndoAutoPromotedDetail,
    autoExpireAdjustedNote,
    draftSaved,
    submitError,
    validation,
    updateConfig,
    toggleYellowSuspension,
    toggleRedSuspension,
    undoAutoPromotedDetail,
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
          timezone={timezone}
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
          autoExpireAdjustedNote={autoExpireAdjustedNote}
          onUpdateConfig={updateConfig}
          onDismissAutoExpireNote={dismissAutoExpireNote}
        />

        <DisciplineSection
          config={config}
          validation={validation}
          autoPromotedDetailNote={autoPromotedDetailNote}
          canUndoAutoPromotedDetail={canUndoAutoPromotedDetail}
          onUpdateConfig={updateConfig}
          onToggleYellowSuspension={toggleYellowSuspension}
          onToggleRedSuspension={toggleRedSuspension}
          onApplyQuickFix={applyQuickFix}
          onUndoAutoPromotedDetail={undoAutoPromotedDetail}
          onDismissAutoDetailNote={dismissAutoDetailNote}
        />

        <TrainingSection config={config} onUpdateConfig={updateConfig} />

        <ProposalsListingSection
          config={config}
          finances={finances}
          validation={validation}
          onUpdateConfig={updateConfig}
          onApplyQuickFix={applyQuickFix}
        />

        <TransferWindowsSection
          config={config}
          timezone={timezone}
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

        <LoansSection
          config={config}
          validation={validation}
          onUpdateConfig={updateConfig}
          onApplyQuickFix={applyQuickFix}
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
