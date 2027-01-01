"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/ui/accordion";
import { Progress } from "@repo/ui/components/ui/progress";
import { cn } from "@repo/ui/lib/utils";
import {
  getProgressColorClass,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import {
  PES6_ATTRIBUTE_GROUPS,
  PES6_ATTRIBUTES_CATALOG,
  getPlayerGroupAverage,
} from "../../../../../../lib/pes6-catalog";
import type {
  Pes6AttributeGroupKey,
  Pes6Attributes,
} from "../../../../../../types/pes6";

interface PlayerAttributesProps {
  attributes: Pes6Attributes;
  positionCategory: PositionCategory;
}

function getDefaultOpenGroup(category: PositionCategory): Pes6AttributeGroupKey {
  switch (category) {
    case "GK":
      return "goalkeeping";
    case "DEF":
      return "defense";
    case "MID":
      return "passing";
    case "FWD":
      return "shooting";
  }
}

export function PlayerAttributes({
  attributes,
  positionCategory,
}: PlayerAttributesProps) {
  const visibleGroups = PES6_ATTRIBUTE_GROUPS.filter(
    (group) => positionCategory === "GK" || group.key !== "goalkeeping",
  );
  const defaultOpenItem = `item-${getDefaultOpenGroup(positionCategory)}`;

  return (
    <section
      aria-label="Atributos do jogador no PES 6"
      className="rounded-xl border border-border/85 bg-card p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Atributos PES 6
        </h3>
        <span className="font-sans text-[10px] text-muted-foreground">
          Escala 40–99 • Clique para expandir
        </span>
      </div>

      <Accordion
        type="multiple"
        defaultValue={[defaultOpenItem]}
        className="space-y-2.5"
      >
        {visibleGroups.map((group) => {
          const groupAttributes = PES6_ATTRIBUTES_CATALOG.filter(
            (item) => item.group === group.key,
          );
          const groupAverage = getPlayerGroupAverage(attributes, group.key);

          return (
            <AccordionItem
              key={group.key}
              value={`item-${group.key}`}
              className="rounded-lg border border-border/80 bg-background/75 px-3.5 transition-colors data-[state=open]:bg-background"
            >
              <AccordionTrigger className="group py-3 hover:no-underline">
                <div className="flex flex-1 items-center justify-between gap-4 pr-3">
                  <div className="flex min-w-0 flex-col items-start text-left">
                    <span className="font-heading text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                      {group.label}
                    </span>
                    <span className="line-clamp-1 font-sans text-xs text-muted-foreground">
                      {groupAttributes.map((attr) => attr.label).join(", ")}
                    </span>
                  </div>

                  <div className="flex shrink-0 flex-col items-end">
                    <span
                      className={cn(
                        "font-heading text-lg font-black leading-none tabular-nums",
                        getRatingTextColor(groupAverage),
                      )}
                    >
                      {groupAverage}
                    </span>

                    <Progress
                      value={groupAverage}
                      aria-label={`Média de ${group.label}: ${groupAverage}`}
                      className={cn(
                        "mt-1.5 h-1 w-14 bg-muted [&>div]:transition-transform [&>div]:duration-200",
                        getProgressColorClass(groupAverage),
                      )}
                    />
                  </div>
                </div>
              </AccordionTrigger>

              <AccordionContent>
                <div className="grid grid-cols-1 gap-2.5 pb-2 pt-1">
                  {groupAttributes.map((attr) => {
                    const value = attributes[attr.key];
                    return (
                      <div key={attr.key} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className="text-muted-foreground">
                            {attr.label}
                          </span>
                          <span
                            className={cn(
                              "font-heading font-black tabular-nums",
                              getRatingTextColor(value),
                            )}
                          >
                            {value}
                          </span>
                        </div>
                        <Progress
                          value={value}
                          aria-label={`${attr.label}: ${value}`}
                          className={cn(
                            "h-1 w-full bg-muted/80 [&>div]:transition-transform [&>div]:duration-200",
                            getProgressColorClass(value),
                          )}
                        />
                      </div>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </section>
  );
}
