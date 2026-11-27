"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowRightLeft, Trophy, Users } from "lucide-react";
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
import {
  computeCupQualificationSummary,
  getCupCriticalIssues,
} from "./competition-validation";
import {
  CUP_CATEGORY_LABELS,
  CUP_FORMAT_LABELS,
  type CompetitionReference,
  type CupConfig,
  type CupQualificationRule,
  type CupQualificationSourceType,
  type LeagueConfig,
} from "./types";
import { CompetitionRegistrationTab } from "./tabs/competition-registration-tab";
import { CompetitionScheduleTab } from "./tabs/competition-schedule-tab";
import { CupGeneralTab } from "./tabs/cup-general-tab";
import { CupQualificationTab } from "./tabs/cup-qualification-tab";
import { CupRelationsModal } from "./cup-relations-modal";

interface CupAccordionItemProps {
  cup: CupConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  otherCompetitions: CompetitionReference[];
  activeTab: CupTabValue;
  onTabChange: (tab: CupTabValue) => void;
  onUpdate: (patch: Partial<CupConfig>) => void;
  onRemove: () => void;
  onAddRule: () => void;
  onUpdateRule: (ruleId: string, patch: Partial<CupQualificationRule>) => void;
  onChangeRuleSourceType: (
    ruleId: string,
    sourceType: CupQualificationSourceType,
  ) => void;
  onRemoveRule: (ruleId: string) => void;
}

const CUP_TAB_ITEMS = [
  { value: "general", label: "Geral & Formato" },
  { value: "qualification", label: "Classificação & Vagas" },
  { value: "schedule", label: "Calendário & Prazos" },
  { value: "registration", label: "Registro & Aprovação" },
] as const;

export type CupTabValue = (typeof CUP_TAB_ITEMS)[number]["value"];

export function CupAccordionItem({
  cup,
  allLeagues,
  allCups,
  otherCompetitions,
  activeTab,
  onTabChange,
  onUpdate,
  onRemove,
  onAddRule,
  onUpdateRule,
  onChangeRuleSourceType,
  onRemoveRule,
}: CupAccordionItemProps) {
  const shouldReduceMotion = useReducedMotion();

  const summary = computeCupQualificationSummary(cup, allLeagues, allCups);
  const criticalIssues = getCupCriticalIssues(
    cup,
    allLeagues,
    allCups,
    summary,
  );
  const displayName = cup.name.trim() || "Copa sem nome";
  const formatLabel = CUP_FORMAT_LABELS[cup.cupFormat];
  const legsLabel =
    cup.knockoutLegs === "two_legs" ? "Ida e Volta" : "Jogo Único";

  const statusBadge =
    criticalIssues.length > 0
      ? {
          label:
            summary.overflowSlots > 0
              ? `${summary.allocatedSlots}/${cup.totalSlots} Excesso`
              : `${criticalIssues.length} Pendência(s)`,
          className:
            "bg-destructive/10 text-destructive border-destructive/30",
          dotClass: "bg-destructive",
        }
      : summary.isExactMatch
        ? {
            label: "Configurada",
            className: "bg-secondary/10 text-secondary border-secondary/20",
            dotClass: "bg-secondary",
          }
        : {
            label: `${summary.allocatedSlots}/${cup.totalSlots} Vagas`,
            className:
              "bg-quaternary/10 text-quaternary border-quaternary/30",
            dotClass: "bg-quaternary",
          };

  return (
    <AccordionItem
      id={`competition-accordion-${cup.id}`}
      value={cup.id}
      className="relative rounded-none bg-bento-card/40 overflow-hidden transition-all border border-border/50 shadow shadow-secondary/5 scroll-mt-4"
    >
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 w-1 h-full z-10 transition-colors duration-300"
        style={{
          backgroundColor: cup.color,
          boxShadow: `0 0 12px ${cup.color}`,
        }}
      />

      <div className="flex items-center border-b border-border/40">
        <div className="flex-1 min-w-0">
          <AccordionTrigger
            data-competition-trigger="true"
            className="hover:bg-card/50 px-5 sm:px-6 py-4 transition-colors hover:no-underline w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="flex items-center justify-between gap-4 w-full pr-2 sm:pr-4 min-w-0">
              <span className="flex items-center gap-3 sm:gap-4 text-left min-w-0">
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="bg-muted text-foreground/80 text-[10px] font-bold px-2 py-1 uppercase tracking-wider shrink-0">
                    COPA
                  </span>
                  <span className="text-foreground font-heading font-bold text-base tracking-wide truncate">
                    {displayName}
                  </span>
                  <span className="bg-secondary/10 border border-secondary/30 text-secondary text-[9px] font-bold px-1.5 py-0.5 uppercase tracking-widest hidden sm:inline-block shrink-0">
                    {CUP_CATEGORY_LABELS[cup.category]}
                  </span>
                </span>

                <span
                  aria-hidden="true"
                  className="w-px h-4 bg-border/60 hidden xl:block shrink-0"
                />

                <span className="hidden xl:flex items-center gap-3 text-[13px] font-medium text-muted-foreground shrink-0 tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    {cup.totalSlots} Times
                  </span>
                  <span aria-hidden="true" className="text-muted-foreground/50">
                    •
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    {formatLabel}
                  </span>
                  <span aria-hidden="true" className="text-muted-foreground/50">
                    •
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ArrowRightLeft
                      className="w-3.5 h-3.5"
                      aria-hidden="true"
                    />
                    {legsLabel}
                  </span>
                </span>
              </span>

              <span
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 text-xs font-semibold border rounded-none shrink-0 tabular-nums",
                  statusBadge.className,
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("w-1.5 h-1.5", statusBadge.dotClass)}
                />
                {statusBadge.label}
              </span>
            </span>
          </AccordionTrigger>
        </div>

        <div className="pr-4 pl-2 shrink-0 flex items-center">
          <CupRelationsModal
            cup={cup}
            allLeagues={allLeagues}
            allCups={allCups}
          />
        </div>
      </div>

      <AccordionContent className="pt-0 pb-0">
        <Tabs
          value={activeTab}
          onValueChange={(value) => onTabChange(value as CupTabValue)}
          className="flex flex-col w-full"
        >
          <div className="border-b border-border bg-bento-card/20 relative">
            <TabsList className="relative flex justify-start h-auto p-0 px-4 sm:px-5 overflow-x-auto bg-transparent border-none rounded-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {CUP_TAB_ITEMS.map((tab) => {
                const isActive = activeTab === tab.value;

                return (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="relative z-10 px-4 py-4 text-xs font-bold uppercase tracking-wider transition-colors border-0 rounded-none whitespace-nowrap text-muted-foreground hover:text-foreground bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-secondary data-[state=active]:shadow-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    {tab.label}
                    {isActive && (
                      <motion.div
                        layoutId={`cup-tab-underline-${cup.id}`}
                        className="absolute bottom-0 left-0 right-0 z-20 h-0.5 bg-secondary shadow-[0_-2px_10px_var(--secondary)]"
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
              <CupGeneralTab
                cup={cup}
                onUpdate={onUpdate}
                onRemove={onRemove}
              />
            </TabsContent>

            <TabsContent
              value="qualification"
              className="mt-0 ring-offset-background focus-visible:outline-none"
            >
              <CupQualificationTab
                cup={cup}
                allLeagues={allLeagues}
                allCups={allCups}
                onUpdateCup={onUpdate}
                onAddRule={onAddRule}
                onUpdateRule={onUpdateRule}
                onChangeRuleSourceType={onChangeRuleSourceType}
                onRemoveRule={onRemoveRule}
              />
            </TabsContent>

            <TabsContent
              value="schedule"
              className="mt-0 ring-offset-background focus-visible:outline-none"
            >
              <CompetitionScheduleTab
                competitionId={cup.id}
                settings={cup}
                otherCompetitions={otherCompetitions}
                accent="secondary"
                unitLabel="fase"
                onUpdate={onUpdate}
              />
            </TabsContent>

            <TabsContent
              value="registration"
              className="mt-0 ring-offset-background focus-visible:outline-none"
            >
              <CompetitionRegistrationTab
                competitionId={cup.id}
                settings={cup}
                accent="secondary"
                onUpdate={onUpdate}
              />
            </TabsContent>
          </div>
        </Tabs>
      </AccordionContent>
    </AccordionItem>
  );
}
