"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { RefreshCcw, Shield, SlidersHorizontal, Star } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import z from "zod";
import { Button } from "@repo/ui/components/ui/button";
import { DynamicSlider } from "@repo/ui/components/ui/dynamic-slider";
import { Field, FieldLabel } from "@repo/ui/components/ui/field";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import { MultiSelect } from "@repo/ui/components/ui/multi-select";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@repo/ui/components/ui/sheet";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@repo/ui/components/ui/toggle-group";
import { cn } from "@repo/ui/lib/utils";
import { OptionalCurrencyAmountInput } from "../../../../federations/new/_shared/currency-amount-input";
import type { TacticalRoleCode } from "../../../../federations/[federationId]/squad/_components/squad-engine";
import {
  PES6_SPECIAL_SKILLS_CATALOG,
  type Pes6SpecialSkillId,
} from "../../../../federations/[federationId]/training/_components/training-engine";
import {
  createDefaultMarketFilters,
  MARKET_MAX_BID_AMOUNT,
  MARKET_MAX_OVERALL,
  MARKET_MIN_OVERALL,
  type MarketFilterState,
  type MarketTimeFilter,
} from "./market-engine";
import {
  POSITION_VISUALS,
  TACTICAL_SECTORS_FOR_FILTER,
} from "./position-visuals";

const PLAYER_SKILL_STARS_OPTIONS = PES6_SPECIAL_SKILLS_CATALOG.map((skill) => ({
  label: skill.label,
  value: skill.id,
  icon: Star,
}));

const auctionFilterSchema = z.object({
  overall: z.array(z.number()).length(2),
  playerName: z.string(),
  minBid: z.number().int().min(0).max(MARKET_MAX_BID_AMOUNT).nullable(),
  maxBid: z.number().int().min(0).max(MARKET_MAX_BID_AMOUNT).nullable(),
  playerSkillStars: z.array(z.string()),
  preferredFoot: z.enum(["any", "right", "left"]),
  timeRemaining: z.enum(["any", "15m", "1h", "6h", "24h"]),
  positions: z.array(z.string()),
});

type AuctionFilterFormValues = z.infer<typeof auctionFilterSchema>;

function toFormValues(filters: MarketFilterState): AuctionFilterFormValues {
  return {
    overall: [...filters.overallRange],
    playerName: filters.query,
    minBid: filters.minBid,
    maxBid: filters.maxBid,
    playerSkillStars: [...filters.specialSkills],
    preferredFoot: filters.preferredFoot,
    timeRemaining: filters.timeRemaining,
    positions: [...filters.positions],
  };
}

interface AuctionFiltersSidebarProps {
  filters: MarketFilterState;
  currencySymbol: string;
  activeCount: number;
  onApply: (patch: Partial<MarketFilterState>) => void;
  onReset: () => void;
  onOpenChange?: (open: boolean) => void;
}

export function AuctionFiltersSidebar({
  filters,
  currencySymbol,
  activeCount,
  onApply,
  onReset,
  onOpenChange,
}: AuctionFiltersSidebarProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    setIsOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  const form = useForm<AuctionFilterFormValues>({
    resolver: zodResolver(auctionFilterSchema),
    defaultValues: toFormValues(filters),
  });

  useEffect(() => {
    if (isOpen) {
      form.reset(toFormValues(filters));
    }
  }, [isOpen, filters, form]);

  const handleSubmit = (values: AuctionFilterFormValues) => {
    const minOverall = values.overall[0] ?? MARKET_MIN_OVERALL;
    const maxOverall = values.overall[1] ?? MARKET_MAX_OVERALL;

    let normalizedMinBid =
      values.minBid !== null && values.minBid > 0
        ? Math.trunc(values.minBid)
        : null;
    let normalizedMaxBid =
      values.maxBid !== null && values.maxBid > 0
        ? Math.trunc(values.maxBid)
        : null;

    if (
      normalizedMinBid !== null &&
      normalizedMaxBid !== null &&
      normalizedMinBid > normalizedMaxBid
    ) {
      const swap = normalizedMinBid;
      normalizedMinBid = normalizedMaxBid;
      normalizedMaxBid = swap;
    }

    onApply({
      query: values.playerName,
      overallRange: [
        Math.min(minOverall, maxOverall),
        Math.max(minOverall, maxOverall),
      ],
      minBid: normalizedMinBid,
      maxBid: normalizedMaxBid,
      positions: values.positions as TacticalRoleCode[],
      preferredFoot: values.preferredFoot,
      timeRemaining: values.timeRemaining as MarketTimeFilter,
      specialSkills: values.playerSkillStars as Pes6SpecialSkillId[],
    });
    handleOpenChange(false);
  };

  const handleReset = () => {
    const defaults = createDefaultMarketFilters();
    form.reset(toFormValues(defaults));
    onReset();
    handleOpenChange(false);
  };

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-9 cursor-pointer gap-2 border px-3.5 font-heading text-[11px] font-bold uppercase tracking-widest transition-colors",
            activeCount > 0
              ? "border-primary/60 bg-primary/14 text-primary hover:bg-primary/20 hover:text-primary"
              : "border-border/80 bg-background/80 text-foreground hover:border-primary/50 hover:text-primary",
          )}
        >
          <SlidersHorizontal className="size-3.5" aria-hidden="true" />
          <span>Filtros Avançados</span>
          {activeCount > 0 && (
            <span className="rounded-sm bg-primary px-1.5 py-0.5 font-mono text-[10px] font-black text-primary-foreground tabular-nums">
              {activeCount}
            </span>
          )}
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="flex w-full flex-col border-l border-border bg-bento-card p-0 text-foreground data-[state=closed]:duration-150 data-[state=open]:duration-200 motion-reduce:data-[state=closed]:duration-0 motion-reduce:data-[state=open]:duration-0 sm:max-w-md"
      >
        <ScrollArea className="min-h-0 flex-1 p-6">
          <SheetHeader className="mb-6 text-left">
            <SheetTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              Filtros Avançados
            </SheetTitle>
            <SheetDescription className="font-sans text-xs text-muted-foreground">
              Refine sua busca por overall, posição tática, faixa de lance e
              estrelas especiais do PES 6.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="flex flex-col gap-5"
          >
            {/* Nome do jogador */}
            <div className="flex flex-col gap-2">
              <Label
                htmlFor="filter-player-name"
                className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Nome do Jogador
              </Label>
              <Controller
                name="playerName"
                control={form.control}
                render={({ field }) => (
                  <Input
                    id="filter-player-name"
                    placeholder="Ex: Adriano, Buffon, Kaká..."
                    className="h-10 border-border/80 bg-card/70 text-foreground"
                    {...field}
                  />
                )}
              />
            </div>

            {/* Faixa de Overall */}
            <Controller
              control={form.control}
              name="overall"
              render={({ field }) => {
                const minVal = field.value[0] ?? MARKET_MIN_OVERALL;
                const maxVal = field.value[1] ?? MARKET_MAX_OVERALL;

                return (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span
                        id="filter-overall-label"
                        className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                      >
                        Overall do Jogador
                      </span>
                      <span className="font-heading text-sm font-black tracking-widest text-primary tabular-nums">
                        {minVal} — {maxVal}
                      </span>
                    </div>

                    <div role="group" aria-labelledby="filter-overall-label">
                      <DynamicSlider
                        value={field.value}
                        onValueChange={field.onChange}
                        min={MARKET_MIN_OVERALL}
                        max={MARKET_MAX_OVERALL}
                      />
                    </div>
                  </div>
                );
              }}
            />

            {/* Faixa de Preço (inteiros exatos na moeda da federação) */}
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Faixa de Preço
              </span>

              <div className="grid grid-cols-2 gap-3">
                <Controller
                  name="minBid"
                  control={form.control}
                  render={({ field }) => (
                    <Field className="w-full gap-1.5">
                      <FieldLabel
                        htmlFor="filter-min-bid"
                        className="text-xs font-semibold tracking-wide text-muted-foreground"
                      >
                        Mín.
                      </FieldLabel>
                      <OptionalCurrencyAmountInput
                        id="filter-min-bid"
                        currencySymbol={currencySymbol}
                        placeholder="Sem mínimo"
                        max={MARKET_MAX_BID_AMOUNT}
                        value={field.value}
                        onChange={field.onChange}
                        compact
                      />
                    </Field>
                  )}
                />

                <Controller
                  name="maxBid"
                  control={form.control}
                  render={({ field }) => (
                    <Field className="w-full gap-1.5">
                      <FieldLabel
                        htmlFor="filter-max-bid"
                        className="text-xs font-semibold tracking-wide text-muted-foreground"
                      >
                        Máx.
                      </FieldLabel>
                      <OptionalCurrencyAmountInput
                        id="filter-max-bid"
                        currencySymbol={currencySymbol}
                        placeholder="Sem máximo"
                        max={MARKET_MAX_BID_AMOUNT}
                        value={field.value}
                        onChange={field.onChange}
                        compact
                      />
                    </Field>
                  )}
                />
              </div>
            </div>

            {/* Setores Táticos (PES 6 autênticos com pontos de cor legíveis) */}
            <div className="rounded-xl border border-border/80 bg-background/70 p-4">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-heading text-sm font-black uppercase tracking-wider text-foreground">
                  <Shield className="size-4 text-primary" aria-hidden="true" />
                  <span>Setores Táticos (PES 6)</span>
                </h3>
              </div>

              <Controller
                control={form.control}
                name="positions"
                render={({ field }) => {
                  const toggleSector = (roles: readonly TacticalRoleCode[]) => {
                    const current = new Set(field.value);
                    const allSelected = roles.every((role) =>
                      current.has(role),
                    );
                    if (allSelected) {
                      roles.forEach((role) => current.delete(role));
                    } else {
                      roles.forEach((role) => current.add(role));
                    }
                    field.onChange(Array.from(current));
                  };

                  return (
                    <ToggleGroup
                      type="multiple"
                      value={field.value}
                      onValueChange={field.onChange}
                      className="flex w-full flex-col items-start gap-4"
                    >
                      {TACTICAL_SECTORS_FOR_FILTER.map((sector) => {
                        const visuals = POSITION_VISUALS[sector.category];
                        const allSelected = sector.roles.every((role) =>
                          field.value.includes(role),
                        );

                        return (
                          <div key={sector.category} className="w-full">
                            <div className="mb-2 flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "size-2 rounded-full",
                                    visuals.dotClass,
                                  )}
                                />
                                <span>{sector.title}</span>
                              </span>

                              <button
                                type="button"
                                onClick={() => toggleSector(sector.roles)}
                                className="cursor-pointer font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                {allSelected ? "Desmarcar" : "Selecionar todos"}
                              </button>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {sector.roles.map((role) => (
                                <ToggleGroupItem
                                  key={role}
                                  value={role}
                                  className="h-8 rounded-md border border-border/80 bg-card px-2.5 font-heading text-[11px] font-bold text-muted-foreground transition-colors hover:border-border hover:text-foreground data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                                >
                                  {role}
                                </ToggleGroupItem>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </ToggleGroup>
                  );
                }}
              />
            </div>

            {/* Pé preferido e Tempo restante */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <span
                  id="filter-preferred-foot-label"
                  className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Pé Preferido
                </span>
                <Controller
                  name="preferredFoot"
                  control={form.control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger
                        aria-labelledby="filter-preferred-foot-label"
                        className="h-10 border-border/80 bg-card/70 text-xs"
                      >
                        <SelectValue placeholder="Qualquer" />
                      </SelectTrigger>
                      <SelectContent className="border-border bg-popover text-popover-foreground">
                        <SelectItem value="any">Qualquer</SelectItem>
                        <SelectItem value="right">Destro</SelectItem>
                        <SelectItem value="left">Canhoto</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="flex flex-col gap-2">
                <span
                  id="filter-time-remaining-label"
                  className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Tempo Restante
                </span>
                <Controller
                  name="timeRemaining"
                  control={form.control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger
                        aria-labelledby="filter-time-remaining-label"
                        className="h-10 border-border/80 bg-card/70 text-xs"
                      >
                        <SelectValue placeholder="Qualquer tempo" />
                      </SelectTrigger>
                      <SelectContent className="border-border bg-popover text-popover-foreground">
                        <SelectItem value="any">Qualquer tempo</SelectItem>
                        <SelectItem value="15m">Menos de 15 min</SelectItem>
                        <SelectItem value="1h">Menos de 1h</SelectItem>
                        <SelectItem value="6h">Menos de 6h</SelectItem>
                        <SelectItem value="24h">Menos de 24h</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            {/* Estrelas de habilidade (MultiSelect usa defaultValue p/ sincronizar) */}
            <div className="flex flex-col gap-2">
              <span
                id="filter-skill-stars-label"
                className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Estrelas de Habilidade (PES 6)
              </span>
              <Controller
                control={form.control}
                name="playerSkillStars"
                render={({ field }) => (
                  <Field>
                    <MultiSelect
                      aria-labelledby="filter-skill-stars-label"
                      className="border-border/80 bg-card/70"
                      options={PLAYER_SKILL_STARS_OPTIONS}
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      placeholder="Filtrar por estrelas especiais"
                      modalPopover
                    />
                  </Field>
                )}
              />
            </div>

            {/* Ações */}
            <div className="flex flex-col gap-2 border-t border-border/70 pt-4">
              <Button
                type="submit"
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 bg-primary font-heading text-xs font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
              >
                <SlidersHorizontal className="size-4" aria-hidden="true" />
                <span>Aplicar Filtros</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground hover:border-border hover:text-foreground"
              >
                <RefreshCcw className="size-3.5" aria-hidden="true" />
                <span>Resetar Filtros</span>
              </Button>
            </div>
          </form>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
