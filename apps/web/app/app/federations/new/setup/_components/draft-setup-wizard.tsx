"use client";

import { useMemo } from "react";
import type { OptionFileCatalogResponse } from "../../../../../../lib/option-file.api";
import { useDraftSetupWizard } from "./use-draft-setup-wizard";
import { FederationOptUpload } from "./federation-opt-upload";
import { SquadStructure } from "./squad-structure";
import { FederationClubSelector } from "./federation-club-selector";
import { OverallDistributionManager } from "./overall-distribution-manager";
import { PreAllocatedPlayers } from "./pre-allocated-players";
import { FederationPlayerSelector } from "./federation-player-selector";
import { RealTimeValidation } from "./real-time-validation";

interface DraftSetupWizardProps {
  initialCatalog?: OptionFileCatalogResponse;
}

export function DraftSetupWizard({ initialCatalog }: DraftSetupWizardProps) {
  const {
    catalog,
    defaultCatalog,
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    hasUserCustomizations,
    state,
    validation,
    filterResetNonce,
    setOptStatus,
    applyParsedCatalog,
    resetToDefaultCatalog,
    incrementPosition,
    decrementPosition,
    setPositionCount,
    applySquadPreset,
    setSelectedClubIds,
    reactivateClub,
    setSelectedPlayerIds,
    reincludePlayerInPool,
    addOverallRule,
    updateOverallRule,
    removeOverallRule,
    removeIncompatibleOverallRules,
    addPreAllocations,
    updatePreAllocation,
    removePreAllocation,
    setPositionCategoryFilter,
    setOverallRangeFilter,
    jumpToPlayersWithPosition,
    jumpToPlayersWithOverallRange,
    jumpToPlayersWithFilters,
    continueToNextStep,
  } = useDraftSetupWizard(initialCatalog);

  const selectedPlayers = useMemo(() => {
    const selectedSet = new Set(state.selectedPlayerIds);
    return catalog.players.filter((player) => selectedSet.has(player.id));
  }, [catalog.players, state.selectedPlayerIds]);

  const selectedClubs = useMemo(() => {
    const selectedSet = new Set(state.selectedClubIds);
    return catalog.clubs.filter((club) => selectedSet.has(club.id));
  }, [catalog.clubs, state.selectedClubIds]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px] gap-6 mt-2">
      <div className="min-w-0 flex flex-col gap-6">
        <div id="step1-opt-upload" className="scroll-mt-4">
          <FederationOptUpload
            persistedStatus={state.optStatus}
            persistedFileName={state.optFileName}
            catalogClubsCount={catalog.clubs.length}
            catalogPlayersCount={catalog.players.length}
            hasDefaultTemplate={Boolean(
              defaultCatalog.snapshot ||
                (catalog.snapshot && !catalog.snapshot.isDefaultTemplate),
            )}
            defaultTemplateLabel={defaultCatalog.snapshot?.name ?? null}
            snapshotWarnings={catalog.snapshot?.warnings ?? []}
            isLoadingCatalog={isLoadingSnapshot}
            catalogLoadError={snapshotLoadError}
            catalogFallbackNotice={snapshotFallbackNotice}
            hasUserCustomizations={hasUserCustomizations}
            onRetryCatalog={retryCatalog}
            onStatusChange={setOptStatus}
            onCatalogLoaded={applyParsedCatalog}
            onResetToDefault={resetToDefaultCatalog}
          />
        </div>

        <div id="step1-squad-structure" className="scroll-mt-4">
          <SquadStructure
            positionCounts={state.positionCounts}
            clubsCount={validation.clubsCount}
            onIncrement={incrementPosition}
            onDecrement={decrementPosition}
            onSetPositionCount={setPositionCount}
            onApplyPreset={applySquadPreset}
          />
        </div>

        <div id="step1-club-selector" className="scroll-mt-4">
          <FederationClubSelector
            clubs={catalog.clubs}
            selectedClubIds={state.selectedClubIds}
            isLoading={isLoadingSnapshot}
            onSelectedClubIdsChange={setSelectedClubIds}
          />
        </div>

        <div id="step1-overall-rules" className="scroll-mt-4">
          <OverallDistributionManager
            overallRows={validation.overallRows}
            clubsCount={validation.clubsCount}
            totalPlayersPerClub={validation.totalPlayersPerClub}
            totalOverallSlotsPerClub={validation.totalOverallSlotsPerClub}
            catalogOvrBounds={validation.catalogOvrBounds}
            incompatibleOverallRuleIds={validation.incompatibleOverallRuleIds}
            selectedPlayers={selectedPlayers}
            onAddRule={addOverallRule}
            onUpdateRule={updateOverallRule}
            onRemoveRule={removeOverallRule}
            onRemoveIncompatibleRules={removeIncompatibleOverallRules}
          />
        </div>

        <div id="step1-pre-allocations" className="scroll-mt-4">
          <PreAllocatedPlayers
            allocations={state.preAllocatedPlayers}
            allCatalogClubs={catalog.clubs}
            allCatalogPlayers={catalog.players}
            selectedClubs={selectedClubs}
            selectedPlayers={selectedPlayers}
            positionCounts={state.positionCounts}
            overallRules={state.overallRules}
            onAddAllocations={addPreAllocations}
            onUpdateAllocation={updatePreAllocation}
            onRemoveAllocation={removePreAllocation}
            onReactivateClub={reactivateClub}
            onReincludePlayerInPool={reincludePlayerInPool}
          />
        </div>

        <div id="step1-player-selector" className="scroll-mt-4">
          <FederationPlayerSelector
            players={catalog.players}
            selectedPlayerIds={state.selectedPlayerIds}
            clubsCount={validation.clubsCount}
            requiredTotalForDraft={validation.requiredTotalForDraft}
            isLoading={isLoadingSnapshot}
            positionCategoryFilter={state.playerPositionCategoryFilter}
            overallRangeFilter={state.playerOverallFilter}
            filterResetNonce={filterResetNonce}
            onSelectedPlayerIdsChange={setSelectedPlayerIds}
            onPositionCategoryFilterChange={setPositionCategoryFilter}
            onOverallRangeFilterChange={setOverallRangeFilter}
          />
        </div>
      </div>

      <div className="min-w-0">
        <RealTimeValidation
          validation={validation}
          isLoadingSnapshot={isLoadingSnapshot}
          snapshotLoadError={snapshotLoadError}
          activePositionFilter={state.playerPositionCategoryFilter}
          activeOverallRangeFilter={state.playerOverallFilter}
          onFilterByPosition={jumpToPlayersWithPosition}
          onFilterByOverallRange={jumpToPlayersWithOverallRange}
          onFilterByCombined={jumpToPlayersWithFilters}
          onContinue={continueToNextStep}
        />
      </div>
    </div>
  );
}
