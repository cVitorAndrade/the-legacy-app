"use client";

import { useMemo } from "react";
import { Layers, PlusCircle, Trophy } from "lucide-react";
import { Accordion } from "@repo/ui/components/ui/accordion";
import { Button } from "@repo/ui/components/ui/button";
import type { OptionFileCatalogResponse } from "../../../../../../lib/option-file.api";
import { WizardOptCatalogBanner } from "../../_shared/wizard-opt-catalog-banner";
import {
  buildCompetitionReferences,
  getCompetitionErrorCount,
  getCompetitionTabErrorCounts,
} from "./competition-validation";
import { CompetitionsContextBar } from "./competitions-context-bar";
import { CompetitionsSummarySidebar } from "./competitions-summary-sidebar";
import { CupAccordionItem, type CupTabValue } from "./cup-accordion-item";
import { DivisionsDistributionSection } from "./divisions-distribution-section";
import {
  LeagueAccordionItem,
  type LeagueTabValue,
} from "./league-accordion-item";
import { useCompetitionsWizard } from "./use-competitions-wizard";

interface CompetitionsWizardProps {
  initialCatalog?: OptionFileCatalogResponse;
}

export function CompetitionsWizard({
  initialCatalog,
}: CompetitionsWizardProps) {
  const {
    catalog,
    isLoadingSnapshot,
    snapshotLoadError,
    snapshotFallbackNotice,
    retryCatalog,
    timezone,
    effectiveTotalClubs,
    leagues,
    cups,
    openCompetitionIds,
    activeTabs,
    submitError,
    validation,
    editableDivisionClubBounds,
    canAddLeague,
    canRemoveLeague,
    canAddCup,
    maxDivisions,
    maxCups,
    setTimezone,
    resetDivisionsToStep1,
    updateLeague,
    addLeague,
    removeLeague,
    reorderLeague,
    moveClubBetweenDivisions,
    shuffleDivisionClubs,
    updateCup,
    addCup,
    removeCup,
    addCupRule,
    updateCupRule,
    changeCupRuleSourceType,
    removeCupRule,
    setOpenCompetitionIds,
    setActiveTab,
    focusCompetition,
    continueToNextStep,
  } = useCompetitionsWizard(initialCatalog);

  const allCompetitionRefs = useMemo(
    () => buildCompetitionReferences(leagues, cups),
    [leagues, cups],
  );

  const openLeagueIds = useMemo(
    () =>
      openCompetitionIds.filter((id) =>
        leagues.some((league) => league.id === id),
      ),
    [openCompetitionIds, leagues],
  );

  const openCupIds = useMemo(
    () => openCompetitionIds.filter((id) => cups.some((cup) => cup.id === id)),
    [openCompetitionIds, cups],
  );

  return (
    <div className="flex flex-col gap-5 mt-2">
      <WizardOptCatalogBanner
        isLoading={isLoadingSnapshot}
        error={snapshotLoadError}
        fallbackNotice={snapshotFallbackNotice}
        onRetry={retryCatalog}
      />

      <CompetitionsContextBar
        step1ClubsCount={validation.step1ClubsCount}
        distributedClubsCount={validation.totalClubs}
        clubsMatchStep1={validation.clubsMatchStep1}
        leaguesCount={validation.totalLeagues}
        maxDivisions={maxDivisions}
        cupsCount={validation.totalCups}
        maxCups={maxCups}
        timezone={timezone}
        onTimezoneChange={setTimezone}
        onSyncWithStep1={resetDivisionsToStep1}
      />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px] gap-6">
        <div className="min-w-0 flex flex-col gap-8">
          <section className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/40">
              <div className="flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-md bg-primary/10 border border-primary/25 flex items-center justify-center shrink-0"
                >
                  <Layers className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h2 className="font-heading font-bold text-sm uppercase tracking-wider text-foreground">
                    Ligas &amp; Divisões
                  </h2>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {validation.totalLeagues} de {maxDivisions} ligas criadas •{" "}
                    {validation.totalClubs} clubes distribuídos
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={addLeague}
                disabled={!canAddLeague}
                className="font-heading font-bold text-xs uppercase tracking-wider cursor-pointer shrink-0"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                {canAddLeague
                  ? `Adicionar ${leagues.length + 1}ª Divisão`
                  : `Limite de ${maxDivisions} ${maxDivisions === 1 ? "divisão" : "divisões"}`}
              </Button>
            </div>

            <Accordion
              type="multiple"
              value={openLeagueIds}
              onValueChange={(nextLeagueIds) =>
                setOpenCompetitionIds([...nextLeagueIds, ...openCupIds])
              }
              className="flex flex-col gap-4"
            >
              {leagues.map((league, index) => {
                const rawTab = activeTabs[league.id];
                const leagueTab: LeagueTabValue =
                  rawTab === "zones" || rawTab === "schedule"
                    ? rawTab
                    : "general";

                return (
                  <LeagueAccordionItem
                    key={league.id}
                    league={league}
                    allLeagues={leagues}
                    allCups={cups}
                    otherCompetitions={allCompetitionRefs.filter(
                      (ref) => ref.id !== league.id,
                    )}
                    timezone={timezone}
                    editableClubBounds={editableDivisionClubBounds}
                    canRemove={canRemoveLeague}
                    canMoveUp={index > 0}
                    canMoveDown={index < leagues.length - 1}
                    tabErrorCounts={getCompetitionTabErrorCounts(
                      validation,
                      league.id,
                    )}
                    activeTab={leagueTab}
                    onTabChange={(tab) => setActiveTab(league.id, tab)}
                    onUpdate={(patch) => updateLeague(league.id, patch)}
                    onRemove={() => removeLeague(league.id)}
                    onReorder={(direction) =>
                      reorderLeague(league.id, direction)
                    }
                    onSelectCompetition={focusCompetition}
                  />
                );
              })}
            </Accordion>

            <DivisionsDistributionSection
              leagues={leagues}
              catalogClubs={catalog.clubs}
              isLoadingCatalog={isLoadingSnapshot}
              onMoveClub={moveClubBetweenDivisions}
              onShuffleClubs={shuffleDivisionClubs}
            />
          </section>

          <section className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/40">
              <div className="flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 rounded-md bg-secondary/10 border border-secondary/25 flex items-center justify-center shrink-0"
                >
                  <Trophy className="w-4 h-4 text-secondary" />
                </div>
                <div>
                  <h2 className="font-heading font-bold text-sm uppercase tracking-wider text-foreground">
                    Copas &amp; Torneios
                  </h2>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {validation.totalCups} de {maxCups} copas configuradas •
                    classificatórias vinculadas às competições
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={addCup}
                disabled={!canAddCup}
                className="font-heading font-bold text-xs uppercase tracking-wider cursor-pointer shrink-0"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                {canAddCup ? "Adicionar Copa" : `Limite de ${maxCups} copas`}
              </Button>
            </div>

            {cups.length === 0 ? (
              <div className="border border-dashed border-secondary/30 bg-bento-card/30 p-8 flex flex-col items-center justify-center text-center gap-3">
                <div
                  aria-hidden="true"
                  className="w-11 h-11 rounded-md bg-secondary/10 border border-secondary/25 flex items-center justify-center"
                >
                  <Trophy className="w-5 h-5 text-secondary" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h3 className="font-heading font-bold text-sm uppercase tracking-wide text-foreground">
                    Nenhuma Copa Criada
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Crie copas nacionais, continentais ou supercopas em
                    mata-mata direto, grupos + mata-mata ou pontos corridos +
                    mata-mata.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addCup}
                  className="font-heading font-bold text-xs uppercase tracking-wider cursor-pointer mt-1"
                >
                  <PlusCircle className="w-4 h-4" aria-hidden="true" />
                  Criar primeira copa
                </Button>
              </div>
            ) : (
              <Accordion
                type="multiple"
                value={openCupIds}
                onValueChange={(nextCupIds) =>
                  setOpenCompetitionIds([...openLeagueIds, ...nextCupIds])
                }
                className="flex flex-col gap-4"
              >
                {cups.map((cup) => {
                  const rawTab = activeTabs[cup.id];
                  const cupTab: CupTabValue =
                    rawTab === "qualification" || rawTab === "schedule"
                      ? rawTab
                      : "general";

                  return (
                    <CupAccordionItem
                      key={cup.id}
                      cup={cup}
                      allLeagues={leagues}
                      allCups={cups}
                      otherCompetitions={allCompetitionRefs.filter(
                        (ref) => ref.id !== cup.id,
                      )}
                      timezone={timezone}
                      totalFederationClubs={effectiveTotalClubs}
                      competitionErrorCount={getCompetitionErrorCount(
                        validation,
                        cup.id,
                      )}
                      tabErrorCounts={getCompetitionTabErrorCounts(
                        validation,
                        cup.id,
                      )}
                      activeTab={cupTab}
                      onTabChange={(tab) => setActiveTab(cup.id, tab)}
                      onUpdate={(patch) => updateCup(cup.id, patch)}
                      onRemove={() => removeCup(cup.id)}
                      onAddRule={() => addCupRule(cup.id)}
                      onUpdateRule={(ruleId, patch) =>
                        updateCupRule(cup.id, ruleId, patch)
                      }
                      onChangeRuleSourceType={(ruleId, sourceType) =>
                        changeCupRuleSourceType(cup.id, ruleId, sourceType)
                      }
                      onRemoveRule={(ruleId) => removeCupRule(cup.id, ruleId)}
                    />
                  );
                })}
              </Accordion>
            )}
          </section>
        </div>

        <CompetitionsSummarySidebar
          leagues={leagues}
          cups={cups}
          totalFederationClubs={effectiveTotalClubs}
          validation={validation}
          isLoadingSnapshot={isLoadingSnapshot}
          snapshotLoadError={snapshotLoadError}
          submitError={submitError}
          onSelectCompetition={focusCompetition}
          onContinue={continueToNextStep}
        />
      </div>
    </div>
  );
}
