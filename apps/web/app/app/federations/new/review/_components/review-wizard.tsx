"use client";

import type { OptionFileCatalogResponse } from "../../../../../../lib/option-file.api";
import { WizardOptCatalogBanner } from "../../_shared/wizard-opt-catalog-banner";
import { DeployConfirmDialog } from "./deploy-confirm-dialog";
import { ReviewClubAssignmentSection } from "./review-club-assignment-section";
import { ReviewDeploySuccess } from "./review-deploy-success";
import { ReviewDossierAccordion } from "./review-dossier-accordion";
import { ReviewIdentitySection } from "./review-identity-section";
import { ReviewManifestSection } from "./review-manifest-section";
import { ReviewReadinessBar } from "./review-readiness-bar";
import { ReviewSignoffSection } from "./review-signoff-section";
import { ReviewSummarySidebar } from "./review-summary-sidebar";
import { scrollToReviewSection, useReviewWizard } from "./use-review-wizard";

interface ReviewWizardProps {
  initialCatalog?: OptionFileCatalogResponse;
}

export function ReviewWizard({ initialCatalog }: ReviewWizardProps) {
  const {
    catalog,
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    snapshot,
    identity,
    simulation,
    audit,
    manifest,
    isConfirmDialogOpen,
    isDeploying,
    deployedReceipt,
    copiedField,
    submitError,
    updateIdentity,
    setFederationName,
    setSlug,
    syncSlugFromName,
    setVisibility,
    setLaunchMode,
    updateClubAssignment,
    openConfirmDeploy,
    setConfirmDialogOpen,
    executeDeploy,
    copyManifestJson,
    copyInviteCode,
    downloadManifestJson,
    startFreshFederation,
    reopenReviewFromReceipt,
  } = useReviewWizard(initialCatalog);

  if (deployedReceipt) {
    return (
      <ReviewDeploySuccess
        receipt={deployedReceipt}
        isInviteCopied={copiedField === "invite"}
        submitError={submitError}
        onCopyInviteCode={copyInviteCode}
        onDownloadManifest={downloadManifestJson}
        onCreateAnother={startFreshFederation}
        onReopenReview={reopenReviewFromReceipt}
      />
    );
  }

  return (
    <>
      <div className="mt-2 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          <WizardOptCatalogBanner
            isLoading={isLoadingSnapshot}
            error={snapshotLoadError}
            fallbackNotice={snapshotFallbackNotice}
            onRetry={retryCatalog}
          />

          <ReviewReadinessBar
            stepStatuses={audit.stepStatuses}
            readinessPct={audit.readinessPct}
          />

          <ReviewIdentitySection
            identity={identity}
            optFileName={snapshot.step1.optFileName}
            onNameChange={setFederationName}
            onSlugChange={setSlug}
            onSyncSlug={syncSlugFromName}
            onUpdateIdentity={updateIdentity}
            onVisibilityChange={setVisibility}
            onLaunchModeChange={setLaunchMode}
          />

          <ReviewClubAssignmentSection
            policy={identity.clubAssignment}
            leagues={snapshot.step2.leagues}
            draftMode={snapshot.step5.draftMode}
            executionTiming={snapshot.step5.executionTiming}
            onUpdatePolicy={updateClubAssignment}
          />

          <ReviewDossierAccordion
            snapshot={snapshot}
            audit={audit}
            simulation={simulation}
            catalogClubs={catalog.clubs}
          />

          <ReviewManifestSection
            manifest={manifest}
            isCopied={copiedField === "manifest"}
            onCopyJson={copyManifestJson}
            onDownloadJson={downloadManifestJson}
          />

          <ReviewSignoffSection
            identity={identity}
            onUpdateIdentity={updateIdentity}
          />
        </div>

        <div className="min-w-0">
          <ReviewSummarySidebar
            identity={identity}
            audit={audit}
            manifest={manifest}
            currencySymbol={snapshot.step3.currencySymbol}
            isDeploying={isDeploying}
            isLoadingSnapshot={isLoadingSnapshot}
            snapshotLoadError={snapshotLoadError}
            submitError={submitError}
            onJumpToSection={scrollToReviewSection}
            onDeployClick={openConfirmDeploy}
          />
        </div>
      </div>

      <DeployConfirmDialog
        open={isConfirmDialogOpen}
        isDeploying={isDeploying}
        manifest={manifest}
        totalInjectedBudget={audit.step3Validation.budgetMetrics.totalInjected}
        warningCount={audit.allWarningCount}
        onOpenChange={setConfirmDialogOpen}
        onConfirm={executeDeploy}
      />
    </>
  );
}
