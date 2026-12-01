"use client";

import { useMemo } from "react";
import { GripVertical, RotateCcw, Scale } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Sortable,
  SortableContent,
  SortableItem,
  SortableOverlay,
} from "@repo/ui/components/ui/sortable";
import { cn } from "@repo/ui/lib/utils";
import { INITIAL_TIEBREAKERS, type TiebreakerCriterion } from "../types";
import { SectionCard } from "../../../_shared/section-card";

interface TiebreakersSortableSectionProps {
  tiebreakers: TiebreakerCriterion[];
  accent?: "primary" | "secondary";
  title?: string;
  description?: string;
  onChange: (tiebreakers: TiebreakerCriterion[]) => void;
}

export function TiebreakersSortableSection({
  tiebreakers,
  accent = "primary",
  title = "Critérios de Desempate",
  description = "Arraste os critérios para definir a ordem exata de prioridade quando clubes terminarem empatados em pontos.",
  onChange,
}: TiebreakersSortableSectionProps) {
  const isSecondary = accent === "secondary";
  const isDefaultOrder = tiebreakers.every(
    (item, index) => item.id === INITIAL_TIEBREAKERS[index]?.id,
  );

  const accessibility = useMemo(() => {
    const getTitleById = (id: string | number) => {
      const match = tiebreakers.find((item) => item.id === String(id));
      return match?.title ?? String(id);
    };

    return {
      screenReaderInstructions: {
        draggable:
          "Para pegar um critério de desempate, pressione Espaço ou Enter. Use as setas para cima e para baixo para alterar a prioridade. Pressione Espaço ou Enter novamente para soltar, ou Escape para cancelar.",
      },
      announcements: {
        onDragStart({
          active,
        }: {
          active: {
            id: string | number;
            data: { current?: { sortable?: { index?: number } } };
          };
        }) {
          const index = (active.data.current?.sortable?.index ?? 0) + 1;
          return `Critério "${getTitleById(active.id)}" selecionado na ${index}ª posição de ${tiebreakers.length}. Use as setas para mover e Espaço para soltar.`;
        },
        onDragOver({
          active,
          over,
        }: {
          active: {
            id: string | number;
            data: { current?: { sortable?: { index?: number } } };
          };
          over: {
            data: { current?: { sortable?: { index?: number } } };
          } | null;
        }) {
          if (!over) {
            return `Critério "${getTitleById(active.id)}" fora da lista. Pressione Escape para cancelar.`;
          }
          const overIndex = (over.data.current?.sortable?.index ?? 0) + 1;
          return `Critério "${getTitleById(active.id)}" movido para a ${overIndex}ª posição de ${tiebreakers.length}.`;
        },
        onDragEnd({
          active,
          over,
        }: {
          active: { id: string | number };
          over: {
            data: { current?: { sortable?: { index?: number } } };
          } | null;
        }) {
          if (!over) {
            return `Critério "${getTitleById(active.id)}" solto sem alteração de ordem.`;
          }
          const overIndex = (over.data.current?.sortable?.index ?? 0) + 1;
          return `Critério "${getTitleById(active.id)}" posicionado como ${overIndex}º critério de desempate.`;
        },
        onDragCancel({
          active,
        }: {
          active: {
            id: string | number;
            data: { current?: { sortable?: { index?: number } } };
          };
        }) {
          const index = (active.data.current?.sortable?.index ?? 0) + 1;
          return `Reordenação cancelada. Critério "${getTitleById(active.id)}" mantido na ${index}ª posição.`;
        },
      },
    };
  }, [tiebreakers]);

  return (
    <SectionCard
      title={title}
      description={description}
      icon={<Scale className="w-4 h-4" />}
      accent={accent}
      badge={
        !isDefaultOrder ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange(INITIAL_TIEBREAKERS.map((item) => ({ ...item })))
            }
            className="h-7 px-2 text-[10px] font-heading uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Restaurar padrão
          </Button>
        ) : undefined
      }
    >
      <Sortable
        value={tiebreakers}
        onValueChange={onChange}
        getItemValue={(item) => item.id}
        orientation="vertical"
        accessibility={accessibility}
      >
        <SortableContent className="flex flex-col gap-2.5">
          {tiebreakers.map((item, index) => (
            <SortableItem key={item.id} value={item.id} asChild asHandle>
              <div
                className={cn(
                  "group relative flex w-full items-center gap-4 border border-border bg-card/30 py-2.5 px-4 shadow-sm transition-all hover:bg-muted/20 hover:border-border cursor-grab active:cursor-grabbing border-l-2",
                  isSecondary
                    ? "border-l-secondary hover:border-l-secondary"
                    : "border-l-primary hover:border-l-primary",
                )}
              >
                <div
                  aria-hidden="true"
                  className={cn(
                    "flex items-center justify-center text-muted-foreground/60 transition-colors shrink-0",
                    isSecondary
                      ? "group-hover:text-secondary"
                      : "group-hover:text-primary",
                  )}
                >
                  <GripVertical className="w-5 h-5" />
                </div>

                <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded bg-background border border-border/50">
                  <span className="font-heading font-black text-sm text-foreground tabular-nums">
                    {index + 1}º
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  <div className="font-heading font-bold text-sm tracking-wide uppercase text-foreground truncate">
                    {item.title}
                  </div>
                  <span className="text-xs text-muted-foreground truncate font-sans font-medium">
                    {item.description}
                  </span>
                </div>
              </div>
            </SortableItem>
          ))}
        </SortableContent>

        <SortableOverlay>
          {({ value }) => {
            const activeIndex = tiebreakers.findIndex(
              (item) => item.id === String(value),
            );
            const activeItem = tiebreakers[activeIndex];

            return (
              <div
                className={cn(
                  "flex w-full items-center gap-4 bg-card/95 p-3 shadow-xl backdrop-blur-sm ring-1",
                  isSecondary
                    ? "border border-secondary/50 ring-secondary/30"
                    : "border border-primary/50 ring-primary/30",
                )}
              >
                <div
                  aria-hidden="true"
                  className={cn(
                    "flex items-center justify-center shrink-0",
                    isSecondary ? "text-secondary" : "text-primary",
                  )}
                >
                  <GripVertical className="w-5 h-5" />
                </div>
                <div
                  className={cn(
                    "shrink-0 flex items-center justify-center w-8 h-8 rounded border",
                    isSecondary
                      ? "bg-secondary/10 border-secondary/30"
                      : "bg-primary/10 border-primary/30",
                  )}
                >
                  <span
                    className={cn(
                      "font-heading font-black text-sm tabular-nums",
                      isSecondary ? "text-secondary" : "text-primary",
                    )}
                  >
                    {activeIndex >= 0 ? `${activeIndex + 1}º` : "#"}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  <div className="font-heading font-bold text-sm tracking-wide uppercase text-foreground truncate">
                    {activeItem?.title ?? "Reordenando critério..."}
                  </div>
                  {activeItem?.description && (
                    <span className="text-xs text-muted-foreground truncate font-sans font-medium">
                      {activeItem.description}
                    </span>
                  )}
                </div>
              </div>
            );
          }}
        </SortableOverlay>
      </Sortable>
    </SectionCard>
  );
}
