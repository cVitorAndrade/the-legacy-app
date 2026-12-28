"use client";

import { useMemo } from "react";
import { GripVertical, Lock, RotateCcw, Scale } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Switch } from "@repo/ui/components/ui/switch";
import {
  Sortable,
  SortableContent,
  SortableItem,
  SortableItemHandle,
  SortableOverlay,
} from "@repo/ui/components/ui/sortable";
import { cn } from "@repo/ui/lib/utils";
import {
  INITIAL_TIEBREAKERS,
  normalizeTiebreakers,
  type TiebreakerCriterion,
} from "../types";
import { SectionCard } from "../../../_shared/section-card";

interface TiebreakersSortableSectionProps {
  tiebreakers: TiebreakerCriterion[];
  accent?: "primary" | "secondary";
  title?: string;
  description?: string;
  onChange: (tiebreakers: TiebreakerCriterion[]) => void;
}

/**
 * Regra: CMP-PTS-01 (A05-08, A06-09, T04-08)
 * - Critérios esportivos podem ser reordenados e ativados/desativados (mínimo 1 esportivo ativo).
 * - `"draw"` (Sorteio) permanece obrigatoriamente fixo e travado na última posição.
 */
export function TiebreakersSortableSection({
  tiebreakers,
  accent = "primary",
  title = "Critérios de Desempate",
  description = 'Arraste para ordenar ou ative/desative os critérios esportivos. "Sorteio" permanece fixo como último recurso.',
  onChange,
}: TiebreakersSortableSectionProps) {
  const isSecondary = accent === "secondary";

  const normalized = useMemo(
    () => normalizeTiebreakers(tiebreakers),
    [tiebreakers],
  );

  const sportingItems = useMemo(
    () => normalized.filter((item) => item.id !== "draw"),
    [normalized],
  );
  const drawItem = useMemo(
    () =>
      normalized.find((item) => item.id === "draw") ??
      INITIAL_TIEBREAKERS[INITIAL_TIEBREAKERS.length - 1]!,
    [normalized],
  );

  const activeSportingCount = sportingItems.filter((item) => item.enabled).length;

  const isDefaultState =
    normalized.length === INITIAL_TIEBREAKERS.length &&
    normalized.every(
      (item, index) =>
        item.id === INITIAL_TIEBREAKERS[index]?.id &&
        item.enabled === INITIAL_TIEBREAKERS[index]?.enabled,
    );

  const handleReorderSporting = (nextSporting: TiebreakerCriterion[]) => {
    onChange([...nextSporting, { ...drawItem, enabled: true }]);
  };

  const handleToggleCriterion = (id: string, nextEnabled: boolean) => {
    if (!nextEnabled && activeSportingCount <= 1) {
      return;
    }
    const nextSporting = sportingItems.map((item) =>
      item.id === id ? { ...item, enabled: nextEnabled } : item,
    );
    onChange([...nextSporting, { ...drawItem, enabled: true }]);
  };

  // Calcula posição ordinal apenas para os itens ativos (exibindo "Desativado" nos inativos)
  const activeRankById = useMemo(() => {
    const map = new Map<string, number>();
    let rank = 1;
    for (const item of sportingItems) {
      if (item.enabled) {
        map.set(item.id, rank);
        rank += 1;
      }
    }
    map.set(drawItem.id, rank);
    return map;
  }, [sportingItems, drawItem.id]);

  const accessibility = useMemo(() => {
    const getTitleById = (id: string | number) => {
      const match = sportingItems.find((item) => item.id === String(id));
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
          return `Critério "${getTitleById(active.id)}" selecionado na ${index}ª posição de ${sportingItems.length}. Use as setas para mover e Espaço para soltar.`;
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
          return `Critério "${getTitleById(active.id)}" movido para a ${overIndex}ª posição de ${sportingItems.length}.`;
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
          return `Critério "${getTitleById(active.id)}" posicionado como ${overIndex}º critério esportivo.`;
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
  }, [sportingItems]);

  return (
    <SectionCard
      title={title}
      description={description}
      icon={<Scale className="w-4 h-4" />}
      accent={accent}
      badge={
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground tabular-nums">
            {activeSportingCount}{" "}
            {activeSportingCount === 1 ? "ativo" : "ativos"} + Sorteio
          </span>
          {!isDefaultState && (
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
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-2.5">
        <Sortable
          value={sportingItems}
          onValueChange={handleReorderSporting}
          getItemValue={(item) => item.id}
          orientation="vertical"
          accessibility={accessibility}
        >
          <SortableContent className="flex flex-col gap-2.5">
            {sportingItems.map((item) => {
              const activeRank = activeRankById.get(item.id);
              const isLastActiveSporting =
                item.enabled && activeSportingCount <= 1;

              return (
                <SortableItem key={item.id} value={item.id} asChild>
                  <div
                    className={cn(
                      "group relative flex w-full items-center gap-3 border border-border py-2.5 px-3.5 shadow-sm transition-all motion-reduce:transition-none border-l-2",
                      item.enabled
                        ? cn(
                            "bg-card/30 hover:bg-muted/20",
                            isSecondary
                              ? "border-l-secondary hover:border-l-secondary"
                              : "border-l-primary hover:border-l-primary",
                          )
                        : "bg-background/30 border-l-muted-foreground/30 opacity-60",
                    )}
                  >
                    <SortableItemHandle asChild>
                      <button
                        type="button"
                        aria-label={`Reordenar critério ${item.title}`}
                        className={cn(
                          "flex items-center justify-center text-muted-foreground/60 transition-colors shrink-0 cursor-grab active:cursor-grabbing rounded-sm p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isSecondary
                            ? "hover:text-secondary"
                            : "hover:text-primary",
                        )}
                      >
                        <GripVertical className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </SortableItemHandle>

                    <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded bg-background border border-border/50">
                      <span
                        className={cn(
                          "font-heading font-black text-sm tabular-nums",
                          item.enabled
                            ? "text-foreground"
                            : "text-muted-foreground",
                        )}
                      >
                        {activeRank !== undefined ? `${activeRank}º` : "—"}
                      </span>
                    </div>

                    <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-heading font-bold text-sm tracking-wide uppercase text-foreground truncate">
                          {item.title}
                        </span>
                        {!item.enabled && (
                          <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-muted text-muted-foreground shrink-0">
                            Desativado
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground truncate font-sans font-medium">
                        {item.description}
                      </span>
                    </div>

                    <div className="shrink-0 flex items-center gap-2 pl-2">
                      <Switch
                        checked={item.enabled}
                        disabled={isLastActiveSporting}
                        aria-label={
                          isLastActiveSporting
                            ? `${item.title} (ao menos 1 critério esportivo deve permanecer ativo)`
                            : `${item.enabled ? "Desativar" : "Ativar"} critério ${item.title}`
                        }
                        onCheckedChange={(checked) =>
                          handleToggleCriterion(item.id, checked)
                        }
                      />
                    </div>
                  </div>
                </SortableItem>
              );
            })}
          </SortableContent>

          <SortableOverlay>
            {({ value }) => {
              const activeItem = sportingItems.find(
                (item) => item.id === String(value),
              );
              const activeRank = activeItem
                ? activeRankById.get(activeItem.id)
                : undefined;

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
                      {activeRank !== undefined ? `${activeRank}º` : "—"}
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

        {/* Regra: CMP-PTS-01 — "Sorteio" fixo e travado na última posição */}
        <div
          aria-label={`Critério fixo final: ${drawItem.title}`}
          className="relative flex w-full items-center gap-3 border border-border/60 bg-muted/20 py-2.5 px-3.5 border-l-2 border-l-muted-foreground/60"
        >
          <div
            aria-hidden="true"
            className="flex items-center justify-center text-muted-foreground shrink-0 p-1"
          >
            <Lock className="w-4 h-4" />
          </div>

          <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded bg-background border border-border/50">
            <span className="font-heading font-black text-sm text-muted-foreground tabular-nums">
              {activeRankById.get(drawItem.id) ?? activeSportingCount + 1}º
            </span>
          </div>

          <div className="flex flex-col gap-0.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-heading font-bold text-sm tracking-wide uppercase text-foreground truncate">
                {drawItem.title}
              </span>
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-muted border border-border/60 text-muted-foreground shrink-0">
                Último recurso fixo
              </span>
            </div>
            <span className="text-xs text-muted-foreground truncate font-sans font-medium">
              {drawItem.description}
            </span>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
