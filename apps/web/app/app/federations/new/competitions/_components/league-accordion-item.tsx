"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Award,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Swords,
  Users,
} from "lucide-react";
import type { EditableDivisionClubBounds } from "@repo/contracts";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/ui/accordion";
import { Button } from "@repo/ui/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/ui/tabs";
import { cn } from "@repo/ui/lib/utils";
import {
  getCompetitionImpactedByRemoval,
  type CompetitionTabKey,
} from "./competition-validation";
import {
  estimateLeagueTotalCycles,
  summarizeScheduleCompact,
} from "./schedule-utils";
import {
  getDivisionStyle,
  type CompetitionReference,
  type CupConfig,
  type LeagueConfig,
} from "./types";
import { CompetitionScheduleTab } from "./tabs/competition-schedule-tab";
import { LeagueGeneralTab } from "./tabs/league-general-tab";
import { LeagueZonesTab } from "./tabs/league-zones-tab";

interface LeagueAccordionItemProps {
  league: LeagueConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  otherCompetitions: CompetitionReference[];
  timezone: string;
  editableClubBounds: EditableDivisionClubBounds;
  canRemove: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  tabErrorCounts: Record<CompetitionTabKey, number>;
  activeTab: LeagueTabValue;
  onTabChange: (tab: LeagueTabValue) => void;
  onUpdate: (patch: Partial<LeagueConfig>) => void;
  onRemove: () => void;
  onReorder: (direction: "up" | "down") => void;
  onSelectCompetition: (
    competitionId: string,
    tab?: CompetitionTabKey,
  ) => void;
}

const LEAGUE_TAB_ITEMS = [
  { value: "general", label: "Geral & Formato" },
  { value: "zones", label: "Desempate & Zonas" },
  { value: "schedule", label: "Calendário" },
] as const;

export type LeagueTabValue = (typeof LEAGUE_TAB_ITEMS)[number]["value"];

function parseLeagueTabValue(value: string): LeagueTabValue {
  if (value === "zones" || value === "schedule") {
    return value;
  }
  return "general";
}

export function LeagueAccordionItem({
  league,
  allLeagues,
  allCups,
  otherCompetitions,
  timezone,
  editableClubBounds,
  canRemove,
  canMoveUp,
  canMoveDown,
  tabErrorCounts,
  activeTab,
  onTabChange,
  onUpdate,
  onRemove,
  onReorder,
  onSelectCompetition,
}: LeagueAccordionItemProps) {
  const shouldReduceMotion = useReducedMotion();

  const divisionStyle = getDivisionStyle(league.divisionLevel);
  const isTopDivision = league.divisionLevel === 1;
  const isBottomDivision = league.divisionLevel === allLeagues.length;
  const formatLabel =
    league.format === "round_trip" ? "Ida e Volta" : "Turno Único";
  const displayName = league.name.trim() || "Liga sem nome";
  const totalCycles = estimateLeagueTotalCycles(league);
  const scheduleSummary = summarizeScheduleCompact(league, totalCycles);
  const totalErrors =
    tabErrorCounts.general + tabErrorCounts.zones + tabErrorCounts.schedule;
  const impactedByRemoval = getCompetitionImpactedByRemoval(
    league.id,
    allLeagues,
    allCups,
  );

  return (
    <AccordionItem
      id={`competition-accordion-${league.id}`}
      value={league.id}
      className="relative rounded-none bg-bento-card/40 overflow-hidden transition-all border border-border/50 shadow scroll-mt-4"
    >
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 w-1 h-full z-10 transition-colors duration-300"
        style={{
          backgroundColor: league.color,
          boxShadow: `0 0 12px ${league.color}`,
        }}
      />

      <div className="flex items-center border-b border-border/40">
        <div className="flex-1 min-w-0">
          <AccordionTrigger
            data-competition-trigger="true"
            className="hover:bg-card/50 px-4 sm:px-5 py-4 transition-colors hover:no-underline w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="flex items-center justify-between gap-3 w-full pr-2 min-w-0">
              <span className="flex flex-col md:flex-row md:items-center gap-1.5 md:gap-3 text-left min-w-0">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="bg-muted text-foreground/80 text-[10px] font-bold px-2 py-1 uppercase tracking-wider shrink-0">
                    LIGA
                  </span>
                  <span className="text-foreground font-heading font-bold text-base tracking-wide truncate">
                    {displayName}
                  </span>
                  {league.acronym.trim() && (
                    <span className="hidden sm:inline-block font-mono text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-card border border-border/60 text-muted-foreground shrink-0">
                      {league.acronym}
                    </span>
                  )}
                </span>

                <span
                  aria-hidden="true"
                  className="w-px h-4 bg-border/60 hidden md:block shrink-0"
                />

                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-muted-foreground tabular-nums">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    {league.clubsCount} Times
                  </span>
                  <span aria-hidden="true" className="text-muted-foreground/50">
                    •
                  </span>
                  <span className="flex items-center gap-1">
                    <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    {formatLabel}
                  </span>
                  {league.leagueFormat === "points_knockout" && (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-muted-foreground/50"
                      >
                        •
                      </span>
                      <span className="flex items-center gap-1 text-secondary">
                        <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                        Top {league.knockoutQualifiers}
                      </span>
                    </>
                  )}
                  {!isTopDivision && league.promotionSlots > 0 && (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-muted-foreground/50"
                      >
                        •
                      </span>
                      <span className="flex items-center gap-1 text-primary">
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        {league.promotionSlots}
                        <span className="sr-only"> sobem</span>
                      </span>
                    </>
                  )}
                  {!isBottomDivision && league.relegationSlots > 0 && (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-muted-foreground/50"
                      >
                        •
                      </span>
                      <span className="flex items-center gap-1 text-destructive">
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        {league.relegationSlots}
                        <span className="sr-only"> rebaixados</span>
                      </span>
                    </>
                  )}
                  <span
                    aria-hidden="true"
                    className="hidden lg:inline text-muted-foreground/50"
                  >
                    •
                  </span>
                  <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <CalendarClock className="w-3 h-3" aria-hidden="true" />
                    {scheduleSummary}
                  </span>
                </span>
              </span>

              <span className="flex items-center gap-2 shrink-0">
                {totalErrors > 0 && (
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-1 border border-destructive/40 bg-destructive/10 text-destructive tabular-nums">
                    {totalErrors} erro{totalErrors > 1 ? "s" : ""}
                  </span>
                )}
                <span
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 text-xs font-semibold border shadow rounded-none font-heading shrink-0",
                    divisionStyle.badgeClass,
                  )}
                >
                  <Award className="size-3.5" aria-hidden="true" />
                  {divisionStyle.label}
                </span>
              </span>
            </span>
          </AccordionTrigger>
        </div>

        {allLeagues.length > 1 && (
          <div className="pr-3 pl-1 flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={!canMoveUp}
              onClick={() => onReorder("up")}
              aria-label={`Subir nível de ${displayName}`}
              title="Mover divisão para cima"
              className="h-7 w-7 text-muted-foreground hover:text-primary cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={!canMoveDown}
              onClick={() => onReorder("down")}
              aria-label={`Descer nível de ${displayName}`}
              title="Mover divisão para baixo"
              className="h-7 w-7 text-muted-foreground hover:text-primary cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      <AccordionContent className="pt-0 pb-0">
        <Tabs
          value={activeTab}
          onValueChange={(value) => onTabChange(parseLeagueTabValue(value))}
          className="flex flex-col w-full"
        >
          <div className="border-b border-border bg-bento-card/20 relative">
            <TabsList className="relative flex justify-start h-auto p-0 px-4 sm:px-5 overflow-x-auto bg-transparent border-none rounded-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {LEAGUE_TAB_ITEMS.map((tab) => {
                const isActive = activeTab === tab.value;
                const tabErrors = tabErrorCounts[tab.value];

                return (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="relative z-10 px-4 py-4 text-xs font-bold uppercase tracking-wider transition-colors border-0 rounded-none whitespace-nowrap text-muted-foreground hover:text-foreground bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring flex items-center gap-2"
                  >
                    <span>{tab.label}</span>
                    {tabErrors > 0 && (
                      <span
                        aria-label={`${tabErrors} erro(s) na aba ${tab.label}`}
                        className="font-mono text-[9px] font-bold px-1.5 py-0.5 rounded-sm bg-destructive/15 text-destructive border border-destructive/30 tabular-nums leading-none"
                      >
                        {tabErrors}
                      </span>
                    )}
                    {isActive && (
                      <motion.div
                        layoutId={`league-tab-underline-${league.id}`}
                        className="absolute bottom-0 left-0 right-0 z-20 h-0.5 bg-primary shadow-[0_-2px_10px_var(--primary)]"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 500, damping: 35 }
                        }
                      />
                    )}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          <div className="p-4 sm:p-5 md:p-6 bg-background/30">
            <TabsContent
              value="general"
              className="mt-0 ring-offset-background focus-visible:outline-none"
            >
              <LeagueGeneralTab
                league={league}
                totalDivisions={allLeagues.length}
                editableClubBounds={editableClubBounds}
                canRemove={canRemove}
                impactedByRemoval={impactedByRemoval}
                onUpdate={onUpdate}
                onRemove={onRemove}
              />
            </TabsContent>

            <TabsContent
              value="zones"
              className="mt-0 ring-offset-background focus-visible:outline-none"
            >
              <LeagueZonesTab
                league={league}
                allLeagues={allLeagues}
                allCups={allCups}
                onUpdate={onUpdate}
                onSelectCompetition={onSelectCompetition}
              />
            </TabsContent>

            <TabsContent
              value="schedule"
              className="mt-0 ring-offset-background focus-visible:outline-none"
            >
              <CompetitionScheduleTab
                competitionId={league.id}
                settings={league}
                timezone={timezone}
                estimatedCycles={totalCycles}
                otherCompetitions={otherCompetitions}
                accent="primary"
                unitLabel="rodada"
                onUpdate={onUpdate}
              />
            </TabsContent>
          </div>
        </Tabs>
      </AccordionContent>
    </AccordionItem>
  );
}
