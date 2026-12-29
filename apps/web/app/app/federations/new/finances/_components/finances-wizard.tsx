"use client";

import type { OptionFileCatalogResponse } from "../../../../../../lib/option-file.api";
import { WizardOptCatalogBanner } from "../../_shared/wizard-opt-catalog-banner";
import { BudgetSection } from "./budget-section";
import { ControlSection } from "./control-section";
import { ExtraEconomySection } from "./extra-economy-section";
import { FinancesContextBar } from "./finances-context-bar";
import { FinancesSummarySidebar } from "./finances-summary-sidebar";
import { MatchBonusesSection } from "./match-bonuses-section";
import { SalariesSection } from "./salaries-section";
import { SeasonPrizesSection } from "./season-prizes-section";
import { SpendingBalanceSection } from "./spending-balance-section";
import {
  scrollToFinanceSection,
  useFinancesWizard,
} from "./use-finances-wizard";

interface FinancesWizardProps {
  initialCatalog?: OptionFileCatalogResponse;
}

export function FinancesWizard({ initialCatalog }: FinancesWizardProps) {
  const {
    isHydrated,
    isCatalogReady,
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    loansEnabled,
    marketWindowRegime,
    divisions,
    cups,
    clubs,
    poolCount,
    config,
    draftSaved,
    submitError,
    validation,
    setLoansEnabled,
    updateConfig,
    selectCurrencyPreset,
    setCurrencySymbol,
    setDivisionBudget,
    setClubBudget,
    applyBudgetToAllClubs,
    addOvrTier,
    updateOvrTier,
    removeOvrTier,
    resetOvrTiers,
    setCompetitionMatchBonusMode,
    updateCompetitionMatchBonus,
    copyGlobalToCompetitionMatchBonus,
    setCompetitionIndividualPrizeMode,
    updateCompetitionIndividualPrize,
    copyGlobalToCompetitionIndividualPrize,
    addPositionPrizeRow,
    updatePositionPrizeRow,
    removePositionPrizeRow,
    resetDivisionPositionPrizes,
    clampDivisionPositionPrizes,
    updateCupPrize,
    resetCupPrize,
    addOvrReferenceTier,
    updateOvrReferenceTier,
    removeOvrReferenceTier,
    resetOvrReferenceTiers,
    saveDraft,
  } = useFinancesWizard(initialCatalog);

  const isCatalogBusy = !isCatalogReady || !isHydrated;
  const isCatalogPending = !snapshotLoadError && isCatalogBusy;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px] gap-6 mt-2">
      <div className="min-w-0 flex flex-col gap-6">
        <WizardOptCatalogBanner
          isLoading={isLoadingSnapshot}
          error={snapshotLoadError}
          fallbackNotice={snapshotFallbackNotice}
          onRetry={retryCatalog}
        />

        <FinancesContextBar
          loansEnabled={loansEnabled}
          marketWindowRegime={marketWindowRegime}
          clubsCount={clubs.length}
          divisionsCount={divisions.length}
          cupsCount={cups.length}
          poolCount={poolCount}
          disabled={isCatalogBusy}
          onLoansEnabledChange={setLoansEnabled}
        />

        <fieldset
          disabled={isCatalogBusy}
          className="min-w-0 flex flex-col gap-6 border-0 p-0 m-0 disabled:opacity-60"
        >
          <BudgetSection
            config={config}
            divisions={divisions}
            clubs={clubs}
            validation={validation}
            onUpdateConfig={updateConfig}
            onSelectCurrencyPreset={selectCurrencyPreset}
            onCurrencySymbolChange={setCurrencySymbol}
            onDivisionBudgetChange={setDivisionBudget}
            onClubBudgetChange={setClubBudget}
            onApplyBudgetToAllClubs={applyBudgetToAllClubs}
          />

          <SpendingBalanceSection
            config={config}
            onUpdateConfig={updateConfig}
          />

          <SalariesSection
            config={config}
            loansEnabled={loansEnabled}
            validation={validation}
            onUpdateConfig={updateConfig}
            onAddOvrTier={addOvrTier}
            onUpdateOvrTier={updateOvrTier}
            onRemoveOvrTier={removeOvrTier}
            onResetOvrTiers={resetOvrTiers}
          />

          <MatchBonusesSection
            config={config}
            divisions={divisions}
            cups={cups}
            validation={validation}
            onUpdateConfig={updateConfig}
            onSetCompetitionMode={setCompetitionMatchBonusMode}
            onUpdateCompetitionValues={updateCompetitionMatchBonus}
            onCopyGlobalToCompetition={copyGlobalToCompetitionMatchBonus}
          />

          <SeasonPrizesSection
            config={config}
            divisions={divisions}
            cups={cups}
            validation={validation}
            onUpdateConfig={updateConfig}
            onAddPositionPrizeRow={addPositionPrizeRow}
            onUpdatePositionPrizeRow={updatePositionPrizeRow}
            onRemovePositionPrizeRow={removePositionPrizeRow}
            onResetDivisionPositionPrizes={resetDivisionPositionPrizes}
            onClampDivisionPositionPrizes={clampDivisionPositionPrizes}
            onUpdateCupPrize={updateCupPrize}
            onResetCupPrize={resetCupPrize}
            onSetIndividualPrizeMode={setCompetitionIndividualPrizeMode}
            onUpdateIndividualPrizeValues={updateCompetitionIndividualPrize}
            onCopyGlobalToIndividualPrize={
              copyGlobalToCompetitionIndividualPrize
            }
          />

          <ControlSection config={config} onUpdateConfig={updateConfig} />

          <ExtraEconomySection
            config={config}
            validation={validation}
            onUpdateConfig={updateConfig}
            onAddOvrReferenceTier={addOvrReferenceTier}
            onUpdateOvrReferenceTier={updateOvrReferenceTier}
            onRemoveOvrReferenceTier={removeOvrReferenceTier}
            onResetOvrReferenceTiers={resetOvrReferenceTiers}
          />
        </fieldset>
      </div>

      <div className="min-w-0">
        <FinancesSummarySidebar
          config={config}
          loansEnabled={loansEnabled}
          isLoadingSnapshot={isCatalogPending}
          snapshotLoadError={snapshotLoadError}
          isCatalogBusy={isCatalogBusy}
          validation={validation}
          draftSaved={draftSaved}
          submitError={submitError}
          onJumpToSection={scrollToFinanceSection}
          onClampDivisionPositionPrizes={clampDivisionPositionPrizes}
          onSave={saveDraft}
        />
      </div>
    </div>
  );
}
