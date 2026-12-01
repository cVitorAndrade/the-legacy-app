"use client";

import { useMemo } from "react";
import {
  ArrowDownUp,
  Ban,
  Dices,
  Gavel,
  GripVertical,
  Handshake,
  Layers,
  Lock,
  RotateCcw,
  Scale,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import {
  Sortable,
  SortableContent,
  SortableItem,
  SortableOverlay,
} from "@repo/ui/components/ui/sortable";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  MAX_OVR_SPREAD_TENTHS,
  MIN_OVR_SPREAD_TENTHS,
  formatOvrSpread,
  type DraftClubOrderMode,
  type DraftConfig,
  type DraftDivisionPriority,
  type DraftSetupContext,
  type DraftSurplusPolicy,
} from "./draft-types";

interface DraftOrderBalanceSectionProps {
  config: DraftConfig;
  setup: DraftSetupContext;
  surplusCount: number;
  isDrawLocked: boolean;
  onUpdateConfig: (patch: Partial<DraftConfig>) => void;
  onSetManualClubOrder: (clubIds: string[]) => void;
  onResetManualClubOrder: () => void;
}

const ORDER_MODE_OPTIONS: ReadonlyArray<{
  value: DraftClubOrderMode;
  title: string;
  description: string;
}> = [
  {
    value: "random_seed",
    title: "Aleatória por Seed",
    description:
      "Embaralha todos os clubes de forma determinística e auditável pela seed do sorteio.",
  },
  {
    value: "manual",
    title: "Ordem Manual",
    description:
      "Arraste os clubes para definir exatamente a fila de prioridade da primeira rodada.",
  },
  {
    value: "by_division",
    title: "Por Divisão",
    description:
      "Agrupa a fila seguindo a pirâmide de divisões configurada no Passo 02.",
  },
];

const SURPLUS_OPTIONS: ReadonlyArray<{
  value: DraftSurplusPolicy;
  title: string;
  description: string;
  footerLabel: string;
  footerBadge: string;
}> = [
  {
    value: "auction_pool",
    title: "Pool de Leilão",
    description:
      "Jogadores não sorteados entram automaticamente como elegíveis para leilões de mercado.",
    footerLabel: "Mercado",
    footerBadge: "Recomendado",
  },
  {
    value: "free_agents",
    title: "Agentes Livres",
    description:
      "Ficam disponíveis como agentes livres para contratação direta conforme regras da janela.",
    footerLabel: "Mercado",
    footerBadge: "Sem leilão",
  },
  {
    value: "excluded",
    title: "Fora da Temporada",
    description:
      "Excedentes permanecem inativos neste ciclo e só voltam em temporadas futuras.",
    footerLabel: "Mercado",
    footerBadge: "Descartados",
  },
];

export function DraftOrderBalanceSection({
  config,
  setup,
  surplusCount,
  isDrawLocked,
  onUpdateConfig,
  onSetManualClubOrder,
  onResetManualClubOrder,
}: DraftOrderBalanceSectionProps) {
  const orderedManualClubs = useMemo(() => {
    const clubMap = new Map(setup.selectedClubs.map((club) => [club.id, club]));
    const result = [];
    const seen = new Set<string>();
    for (const id of config.manualClubOrder) {
      const club = clubMap.get(id);
      if (club && !seen.has(id)) {
        result.push(club);
        seen.add(id);
      }
    }
    for (const club of setup.selectedClubs) {
      if (!seen.has(club.id)) {
        result.push(club);
        seen.add(club.id);
      }
    }
    return result;
  }, [config.manualClubOrder, setup.selectedClubs]);

  const preAllocCountByClub = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of setup.preAllocatedPlayers) {
      counts.set(
        item.allocatedClubId,
        (counts.get(item.allocatedClubId) ?? 0) + 1,
      );
    }
    return counts;
  }, [setup.preAllocatedPlayers]);

  const isDefaultManualOrder = orderedManualClubs.every(
    (club, idx) => club.id === setup.selectedClubs[idx]?.id,
  );

  const accessibility = useMemo(() => {
    const getClubName = (id: string | number) =>
      orderedManualClubs.find((club) => club.id === String(id))?.name ??
      String(id);

    return {
      screenReaderInstructions: {
        draggable:
          "Para reordenar um clube, pressione Espaço ou Enter. Use as setas para cima e para baixo para alterar a posição na fila do draft. Pressione Espaço ou Enter novamente para soltar, ou Escape para cancelar.",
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
          const idx = (active.data.current?.sortable?.index ?? 0) + 1;
          return `Clube "${getClubName(active.id)}" selecionado na ${idx}ª posição de ${orderedManualClubs.length}.`;
        },
        onDragOver({
          active,
          over,
        }: {
          active: { id: string | number };
          over: {
            data: { current?: { sortable?: { index?: number } } };
          } | null;
        }) {
          if (!over) return `Clube "${getClubName(active.id)}" fora da fila.`;
          const idx = (over.data.current?.sortable?.index ?? 0) + 1;
          return `Clube "${getClubName(active.id)}" movido para a ${idx}ª posição.`;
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
          if (!over) return `Clube "${getClubName(active.id)}" mantido sem alteração.`;
          const idx = (over.data.current?.sortable?.index ?? 0) + 1;
          return `Clube "${getClubName(active.id)}" definido como ${idx}º na ordem do draft.`;
        },
        onDragCancel({
          active,
        }: {
          active: { id: string | number };
        }) {
          return `Reordenação de "${getClubName(active.id)}" cancelada.`;
        },
      },
    };
  }, [orderedManualClubs]);

  return (
    <SectionCard
      id="step5-order-balance"
      headingLevel="h2"
      title="2. Equilíbrio de Força, Ordem dos Clubes & Excedentes"
      description="Defina a política de balanceamento de Overall, a fila de prioridade dos clubes e o destino dos atletas sobressalentes."
      icon={<Scale className="size-4" />}
      accent="primary"
      badge={
        isDrawLocked ? (
          <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/35 bg-quaternary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
            <Lock className="size-3" aria-hidden="true" />
            Alterar destrava o sorteio
          </span>
        ) : undefined
      }
    >
      {/* Equilíbrio de Overall */}
      <div className="space-y-3">
        <ToggleSettingRow
          id="draft-balance-ovr-toggle"
          title="Balanceamento automático de Overall médio"
          description="Prioriza clubes com menor média corrente e executa trocas válidas dentro das mesmas faixas e posições para reduzir o desvio de força entre elencos."
          icon={<Scale className="size-4" />}
          checked={config.balanceOvrEnabled}
          onCheckedChange={(checked) =>
            onUpdateConfig({ balanceOvrEnabled: checked })
          }
          badge={
            <span className="rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
              Equilíbrio
            </span>
          }
        />

        {config.balanceOvrEnabled && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/40 px-4 py-3">
            <div className="space-y-0.5">
              <label
                htmlFor="draft-max-ovr-spread"
                className="font-heading text-xs font-bold uppercase tracking-wider text-foreground"
              >
                Meta de desvio máximo (Spread de OVR)
              </label>
              <p
                id="draft-max-ovr-spread-desc"
                className="font-sans text-xs text-muted-foreground"
              >
                Diferença máxima alvo entre o OVR médio do elenco mais forte e
                do mais fraco:{" "}
                <strong className="font-heading text-primary tabular-nums">
                  ≤ {formatOvrSpread(config.maxOvrSpreadTenths)} OVR
                </strong>{" "}
                (valor em décimos de OVR).
              </p>
            </div>

            <NumberStepper
              id="draft-max-ovr-spread"
              describedBy="draft-max-ovr-spread-desc"
              value={config.maxOvrSpreadTenths}
              onChange={(value) =>
                onUpdateConfig({ maxOvrSpreadTenths: value })
              }
              min={MIN_OVR_SPREAD_TENTHS}
              max={MAX_OVR_SPREAD_TENTHS}
              step={5}
              suffix="×0.1"
              tone="primary"
              label="Desvio máximo de OVR em décimos"
            />
          </div>
        )}
      </div>

      {/* Ordem dos clubes */}
      <div className="pt-4 border-t border-border/40 space-y-4">
        <SelectableOptionGroup
          id="draft-club-order-group"
          label="Ordem / Prioridade dos Clubes"
          labelIcon={<ArrowDownUp className="size-3.5" />}
          gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
        >
          {ORDER_MODE_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              selected={config.clubOrderMode === option.value}
              onSelect={() => onUpdateConfig({ clubOrderMode: option.value })}
              title={option.title}
              description={option.description}
              compact
              icon={
                option.value === "random_seed" ? (
                  <Dices className="size-4" aria-hidden="true" />
                ) : option.value === "manual" ? (
                  <GripVertical className="size-4" aria-hidden="true" />
                ) : (
                  <Layers className="size-4" aria-hidden="true" />
                )
              }
            />
          ))}
        </SelectableOptionGroup>

        {config.clubOrderMode === "by_division" && (
          <div className="rounded-lg border border-border/60 bg-card/40 p-4 space-y-3">
            <SelectableOptionGroup
              id="draft-division-priority-group"
              label="Prioridade entre Divisões do Passo 02"
              accent="secondary"
              gridClassName="grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {(
                [
                  {
                    value: "lower_first",
                    title: "Divisões inferiores primeiro",
                    description:
                      "Clubes das divisões de acesso entram no topo da fila para estimular competitividade na liga.",
                  },
                  {
                    value: "top_first",
                    title: "Série A primeiro",
                    description:
                      "Clubes da divisão principal abrem a fila e as divisões inferiores entram na sequência.",
                  },
                ] satisfies ReadonlyArray<{
                  value: DraftDivisionPriority;
                  title: string;
                  description: string;
                }>
              ).map((opt) => (
                <SelectableOptionCard
                  key={opt.value}
                  selected={config.divisionPriority === opt.value}
                  onSelect={() =>
                    onUpdateConfig({ divisionPriority: opt.value })
                  }
                  title={opt.title}
                  description={opt.description}
                  compact
                  accent="secondary"
                />
              ))}
            </SelectableOptionGroup>

            {setup.divisions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Divisões detectadas:
                </span>
                {setup.divisions.map((div) => (
                  <span
                    key={div.id}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-border/70 bg-background/70 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground tabular-nums"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ backgroundColor: div.color }}
                    />
                    {div.name} ({div.clubsCount})
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {config.clubOrderMode === "manual" && (
          <div className="rounded-lg border border-border/60 bg-card/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                  Fila Manual de Clubes ({orderedManualClubs.length})
                </p>
                <p className="font-sans text-xs text-muted-foreground">
                  Arraste ou use Espaço + setas para definir a ordem exata da
                  primeira rodada.
                </p>
              </div>

              {!isDefaultManualOrder && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onResetManualClubOrder}
                  className="h-7 px-2 font-heading text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  Restaurar ordem
                </Button>
              )}
            </div>

            <Sortable
              value={orderedManualClubs}
              onValueChange={(nextClubs) =>
                onSetManualClubOrder(nextClubs.map((club) => club.id))
              }
              getItemValue={(club) => club.id}
              orientation="vertical"
              accessibility={accessibility}
            >
              <SortableContent className="flex flex-col gap-2">
                {orderedManualClubs.map((club, index) => {
                  const preCount = preAllocCountByClub.get(club.id) ?? 0;
                  return (
                    <SortableItem
                      key={club.id}
                      value={club.id}
                      asChild
                      asHandle
                    >
                      <div
                        aria-roledescription="item reordenável"
                        className="group flex w-full items-center gap-3 rounded-md border border-border bg-background/60 px-3 py-2 border-l-2 border-l-primary cursor-grab active:cursor-grabbing hover:bg-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      >
                        <GripVertical
                          aria-hidden="true"
                          className="size-4 text-muted-foreground/60 group-hover:text-primary shrink-0"
                        />
                        <span className="flex size-7 shrink-0 items-center justify-center rounded border border-border/60 bg-card font-heading text-xs font-black text-foreground tabular-nums">
                          {index + 1}º
                        </span>
                        <Avatar className="size-7 rounded-sm border border-border bg-card shrink-0">
                          <AvatarImage
                            src={club.logoUrl}
                            alt={club.name}
                            className="object-contain p-0.5"
                          />
                          <AvatarFallback className="rounded-sm font-heading text-[10px] font-bold">
                            {club.abbreviation}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <span className="font-heading text-xs font-bold uppercase tracking-wide text-foreground truncate block">
                            {club.name}
                          </span>
                        </div>
                        {preCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-primary/30 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary tabular-nums shrink-0">
                            <Lock className="size-2.5" aria-hidden="true" />
                            {preCount} pré
                          </span>
                        )}
                      </div>
                    </SortableItem>
                  );
                })}
              </SortableContent>

              <SortableOverlay>
                {({ value }) => {
                  const activeIndex = orderedManualClubs.findIndex(
                    (club) => club.id === String(value),
                  );
                  const activeClub = orderedManualClubs[activeIndex];
                  return (
                    <div className="flex w-full items-center gap-3 rounded-md border border-primary/50 bg-card/95 px-3 py-2 shadow-xl ring-1 ring-primary/30 backdrop-blur-sm">
                      <GripVertical
                        aria-hidden="true"
                        className="size-4 text-primary shrink-0"
                      />
                      <span className="flex size-7 shrink-0 items-center justify-center rounded border border-primary/30 bg-primary/10 font-heading text-xs font-black text-primary tabular-nums">
                        {activeIndex >= 0 ? `${activeIndex + 1}º` : "#"}
                      </span>
                      <span className="font-heading text-xs font-bold uppercase tracking-wide text-foreground truncate">
                        {activeClub?.name ?? "Reordenando clube..."}
                      </span>
                    </div>
                  );
                }}
              </SortableOverlay>
            </Sortable>
          </div>
        )}
      </div>

      {/* Destino dos Excedentes */}
      <div className="pt-4 border-t border-border/40">
        <SelectableOptionGroup
          id="draft-surplus-policy-group"
          label={`Destino dos ${surplusCount} Atletas Excedentes`}
          gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
        >
          {SURPLUS_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              selected={config.surplusPolicy === option.value}
              onSelect={() => onUpdateConfig({ surplusPolicy: option.value })}
              title={option.title}
              description={option.description}
              footerLabel={option.footerLabel}
              footerBadge={option.footerBadge}
              compact
              icon={
                option.value === "auction_pool" ? (
                  <Gavel className="size-4" aria-hidden="true" />
                ) : option.value === "free_agents" ? (
                  <Handshake className="size-4" aria-hidden="true" />
                ) : (
                  <Ban className="size-4" aria-hidden="true" />
                )
              }
            />
          ))}
        </SelectableOptionGroup>
      </div>
    </SectionCard>
  );
}
