"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Award,
  Swords,
  Users,
} from "lucide-react";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/ui/accordion";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/ui/tabs";
import { cn } from "@repo/ui/lib/utils";
import type { CompetitionTabKey } from "./competition-validation";
import {
  getDivisionStyle,
  type CompetitionReference,
  type CupConfig,
  type LeagueConfig,
} from "./types";
import { CompetitionRegistrationTab } from "./tabs/competition-registration-tab";
import { CompetitionScheduleTab } from "./tabs/competition-schedule-tab";
import { LeagueGeneralTab } from "./tabs/league-general-tab";
import { LeagueZonesTab } from "./tabs/league-zones-tab";

interface LeagueAccordionItemProps {
  league: LeagueConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  otherCompetitions: CompetitionReference[];
  canRemove: boolean;
  activeTab: LeagueTabValue;
  onTabChange: (tab: LeagueTabValue) => void;
  onUpdate: (patch: Partial<LeagueConfig>) => void;
  onRemove: () => void;
  onSelectCompetition: (
    competitionId: string,
    tab?: CompetitionTabKey,
  ) => void;
}

const LEAGUE_TAB_ITEMS = [
  { value: "general", label: "Geral & Formato" },
  { value: "zones", label: "Desempate & Zonas" },
  { value: "schedule", label: "Calendário & Prazos" },
  { value: "registration", label: "Registro & Aprovação" },
] as const;

export type LeagueTabValue = (typeof LEAGUE_TAB_ITEMS)[number]["value"];

export function LeagueAccordionItem({
  league,
  allLeagues,
  allCups,
  otherCompetitions,
  canRemove,
  activeTab,
  onTabChange,
  onUpdate,
  onRemove,
  onSelectCompetition,
}: LeagueAccordionItemProps) {
  const shouldReduceMotion = useReducedMotion();

  const divisionStyle = getDivisionStyle(league.divisionLevel);
  const isTopDivision = league.divisionLevel === 1;
  const formatLabel =
    league.format === "round_trip" ? "Ida e Volta" : "Turno Único";
  const displayName = league.name.trim() || "Liga sem nome";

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

      <AccordionTrigger
        data-competition-trigger="true"
        className="hover:bg-card/50 px-5 sm:px-6 py-4 transition-colors hover:no-underline w-full border-b border-border/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="flex items-center justify-between gap-4 w-full pr-2 sm:pr-4 min-w-0">
          <span className="flex items-center gap-3 sm:gap-4 text-left min-w-0">
            <span className="flex items-center gap-2.5 min-w-0">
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
              className="w-px h-4 bg-border/60 hidden xl:block shrink-0"
            />

            <span className="hidden xl:flex items-center gap-3 text-[13px] font-medium text-muted-foreground shrink-0 tabular-nums">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                {league.clubsCount} Times
              </span>
              <span aria-hidden="true" className="text-muted-foreground/50">
                •
              </span>
              <span className="flex items-center gap-1.5">
                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                {formatLabel}
              </span>
              {league.leagueFormat === "points_knockout" && (
                <>
                  <span aria-hidden="true" className="text-muted-foreground/50">
                    •
                  </span>
                  <span className="flex items-center gap-1 text-secondary">
                    <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                    Top {league.playoffQualifiers}
                  </span>
                </>
              )}
              {!isTopDivision && league.promotionSlots > 0 && (
                <>
                  <span aria-hidden="true" className="text-muted-foreground/50">
                    •
                  </span>
                  <span className="flex items-center gap-1 text-primary">
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    {league.promotionSlots} Sobem
                  </span>
                </>
              )}
              {league.relegationSlots > 0 && (
                <>
                  <span aria-hidden="true" className="text-muted-foreground/50">
                    •
                  </span>
                  <span className="flex items-center gap-1 text-destructive">
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    {league.relegationSlots} Caem
                  </span>
                </>
              )}
            </span>
          </span>

          <span
            className={cn(
              "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 text-xs sm:text-sm font-semibold border shadow rounded-none font-heading shrink-0",
              divisionStyle.badgeClass,
            )}
          >
            <Award className="size-3.5 sm:size-4" aria-hidden="true" />
            {divisionStyle.label}
          </span>
        </span>
      </AccordionTrigger>

      <AccordionContent className="pt-0 pb-0">
        <Tabs
          value={activeTab}
          onValueChange={(value) => onTabChange(value as LeagueTabValue)}
          className="flex flex-col w-full"
        >
          <div className="border-b border-border bg-bento-card/20 relative">
            <TabsList className="relative flex justify-start h-auto p-0 px-4 sm:px-5 overflow-x-auto bg-transparent border-none rounded-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {LEAGUE_TAB_ITEMS.map((tab) => {
                const isActive = activeTab === tab.value;

                return (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="relative z-10 px-4 py-4 text-xs font-bold uppercase tracking-wider transition-colors border-0 rounded-none whitespace-nowrap text-muted-foreground hover:text-foreground bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    {tab.label}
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
                canRemove={canRemove}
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
                otherCompetitions={otherCompetitions}
                accent="primary"
                unitLabel="rodada"
                onUpdate={onUpdate}
              />
            </TabsContent>

            <TabsContent
              value="registration"
              className="mt-0 ring-offset-background focus-visible:outline-none"
            >
              <CompetitionRegistrationTab
                competitionId={league.id}
                settings={league}
                accent="primary"
                onUpdate={onUpdate}
              />
            </TabsContent>
          </div>
        </Tabs>
      </AccordionContent>
    </AccordionItem>
  );
}
