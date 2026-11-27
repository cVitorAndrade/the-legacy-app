"use client";

import { useMemo } from "react";
import { AVAILABLE_CLUBS } from "./draft-setup-types";
import { ALL_OPT_PLAYERS } from "./player-selection-table/player-selection-table";
import { useDraftSetupWizard } from "./use-draft-setup-wizard";
import { FederationOptUpload } from "./federation-opt-upload";
import { SquadStructure } from "./squad-structure";
import { FederationClubSelector } from "./federation-club-selector";
import { OverallDistributionManager } from "./overal-ditribution-manager";
import { PreAllocatedPlayers } from "./pre-allocated-players";
import { FederationPlayerSelector } from "./federation-player-selector";
import { RealTimeValidation } from "./real-time-validation";

export function DraftSetupWizard() {
  const {
    state,
    validation,
    filterResetNonce,
    setOptStatus,
    incrementPosition,
    decrementPosition,
    applySquadPreset,
    setSelectedClubIds,
    setSelectedPlayerIds,
    addOverallRule,
    updateOverallRule,
    removeOverallRule,
    addPreAllocations,
    updatePreAllocation,
    removePreAllocation,
    setPositionCategoryFilter,
    setOverallRangeFilter,
    jumpToPlayersWithPosition,
    jumpToPlayersWithOverallRange,
    continueToNextStep,
  } = useDraftSetupWizard(ALL_OPT_PLAYERS);

  const selectedPlayers = useMemo(() => {
    const selectedSet = new Set(state.selectedPlayerIds);
    return ALL_OPT_PLAYERS.filter((player) => selectedSet.has(player.id));
  }, [state.selectedPlayerIds]);

  const selectedClubs = useMemo(() => {
    const selectedSet = new Set(state.selectedClubIds);
    return AVAILABLE_CLUBS.filter((club) => selectedSet.has(club.id));
  }, [state.selectedClubIds]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px] gap-6 mt-2">
      <div className="min-w-0 flex flex-col gap-6">
        <div id="step1-opt-upload" className="scroll-mt-4">
          <FederationOptUpload
            persistedStatus={state.optStatus}
            persistedFileName={state.optFileName}
            catalogClubsCount={AVAILABLE_CLUBS.length}
            catalogPlayersCount={ALL_OPT_PLAYERS.length}
            onStatusChange={setOptStatus}
          />
        </div>

        <div id="step1-squad-structure" className="scroll-mt-4">
          <SquadStructure
            positionCounts={state.positionCounts}
            clubsCount={validation.clubsCount}
            onIncrement={incrementPosition}
            onDecrement={decrementPosition}
            onApplyPreset={applySquadPreset}
          />
        </div>

        <div id="step1-club-selector" className="scroll-mt-4">
          <FederationClubSelector
            clubs={AVAILABLE_CLUBS}
            selectedClubIds={state.selectedClubIds}
            onSelectedClubIdsChange={setSelectedClubIds}
          />
        </div>

        <div id="step1-overall-rules" className="scroll-mt-4">
          <OverallDistributionManager
            overallRows={validation.overallRows}
            clubsCount={validation.clubsCount}
            totalPlayersPerClub={validation.totalPlayersPerClub}
            totalOverallSlotsPerClub={validation.totalOverallSlotsPerClub}
            selectedPlayers={selectedPlayers}
            onAddRule={addOverallRule}
            onUpdateRule={updateOverallRule}
            onRemoveRule={removeOverallRule}
          />
        </div>

        <div id="step1-pre-allocations" className="scroll-mt-4">
          <PreAllocatedPlayers
            allocations={state.preAllocatedPlayers}
            selectedClubs={selectedClubs}
            selectedPlayers={selectedPlayers}
            positionCounts={state.positionCounts}
            overallRules={state.overallRules}
            onAddAllocations={addPreAllocations}
            onUpdateAllocation={updatePreAllocation}
            onRemoveAllocation={removePreAllocation}
          />
        </div>

        <div id="step1-player-selector" className="scroll-mt-4">
          <FederationPlayerSelector
            players={ALL_OPT_PLAYERS}
            selectedPlayerIds={state.selectedPlayerIds}
            requiredTotalForDraft={validation.requiredTotalForDraft}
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
          activePositionFilter={state.playerPositionCategoryFilter}
          activeOverallRangeFilter={state.playerOverallFilter}
          onFilterByPosition={jumpToPlayersWithPosition}
          onFilterByOverallRange={jumpToPlayersWithOverallRange}
          onContinue={continueToNextStep}
        />
      </div>
    </div>
  );
}
