"use client";

import { useMemo } from "react";
import { Layers, PlusCircle, Trophy } from "lucide-react";
import { Accordion } from "@repo/ui/components/ui/accordion";
import { Button } from "@repo/ui/components/ui/button";
import { buildCompetitionReferences } from "./competition-validation";
import { CompetitionsSummarySidebar } from "./competitions-summary-sidebar";
import { CupAccordionItem, type CupTabValue } from "./cup-accordion-item";
import {
  LeagueAccordionItem,
  type LeagueTabValue,
} from "./league-accordion-item";
import { useCompetitionsWizard } from "./use-competitions-wizard";

export function CompetitionsWizard() {
  const {
    leagues,
    cups,
    openCompetitionIds,
    activeTabs,
    draftSaved,
    submitError,
    validation,
    canAddLeague,
    canRemoveLeague,
    canAddCup,
    maxDivisions,
    maxCups,
    updateLeague,
    addLeague,
    removeLeague,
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
  } = useCompetitionsWizard();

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
    <div className="grid grid-cols-1 lg:grid-cols-6 gap-6 mt-2">
      <div className="lg:col-span-4 flex flex-col gap-8">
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
                : `Limite de ${maxDivisions} divisões`}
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
            {leagues.map((league) => {
              const rawTab = activeTabs[league.id];
              const leagueTab: LeagueTabValue =
                rawTab === "zones" ||
                rawTab === "schedule" ||
                rawTab === "registration"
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
                  canRemove={canRemoveLeague}
                  activeTab={leagueTab}
                  onTabChange={(tab) => setActiveTab(league.id, tab)}
                  onUpdate={(patch) => updateLeague(league.id, patch)}
                  onRemove={() => removeLeague(league.id)}
                  onSelectCompetition={focusCompetition}
                />
              );
            })}
          </Accordion>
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
                  Crie copas nacionais, continentais ou supercopas em mata-mata
                  direto, grupos + mata-mata ou pontos corridos + mata-mata.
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
                  rawTab === "qualification" ||
                  rawTab === "schedule" ||
                  rawTab === "registration"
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

      <div className="lg:col-span-2">
        <CompetitionsSummarySidebar
          leagues={leagues}
          cups={cups}
          validation={validation}
          draftSaved={draftSaved}
          submitError={submitError}
          onSelectCompetition={focusCompetition}
          onContinue={continueToNextStep}
        />
      </div>
    </div>
  );
}
