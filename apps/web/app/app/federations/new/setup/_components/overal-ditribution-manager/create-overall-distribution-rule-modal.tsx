"use client";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/components/ui/dialog";
import { Button } from "@repo/ui/components/ui/button";
import {
  Activity,
  AlertTriangle,
  Minus,
  Plus,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import {
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { DynamicSlider } from "@repo/ui/components/ui/dynamic-slider";
import z from "zod";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";
import type { OverallDistributionRule } from "../draft-setup-types";
import { doOverallRangesOverlap } from "../draft-setup-validation";
import type { Player } from "../player-selection-table/columns";

interface CreateOverallDistributionRuleModalProps {
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  editingRule?: OverallDistributionRule | null;
  clubsCount: number;
  totalPlayersPerClub: number;
  allocatedSlots: number;
  existingRules: OverallDistributionRule[];
  selectedPlayers: Player[];
  onCreateRule?: (range: { min: number; max: number }, quantity: number) => void;
  onUpdateRule?: (
    ruleId: string,
    range: { min: number; max: number },
    quantity: number,
  ) => void;
}

const createOverallDistributionRuleSchema = z.object({
  overall: z.tuple([
    z
      .number()
      .min(60, "Overall mínimo deve ser pelo menos 60")
      .max(99, "Overall mínimo deve ser no máximo 99"),
    z
      .number()
      .min(60, "Overall máximo deve ser pelo menos 60")
      .max(99, "Overall máximo deve ser no máximo 99"),
  ]),
  quantityPerClub: z
    .number()
    .min(1, "Informe pelo menos 1 atleta por clube")
    .max(32, "O máximo permitido é 32 atletas por clube"),
});

type OverallPreset = {
  label: string;
  min: number;
  max: number;
  className: string;
  activeClassName: string;
};

const OVERALL_PRESETS: OverallPreset[] = [
  {
    label: "Comum (60-74)",
    min: 60,
    max: 74,
    className:
      "hover:border-rating-common/50 hover:text-rating-common hover:bg-rating-common/5",
    activeClassName:
      "bg-rating-common/10 text-rating-common border-rating-common/50 shadow-[0_0_2px_var(--rating-common)] hover:bg-rating-common/15",
  },
  {
    label: "Bom (75-79)",
    min: 75,
    max: 79,
    className:
      "hover:border-rating-good/50 hover:text-rating-good hover:bg-rating-good/5",
    activeClassName:
      "bg-rating-good/10 text-rating-good border-rating-good/50 shadow-[0_0_2px_var(--rating-good)] hover:bg-rating-good/15",
  },
  {
    label: "Ótimo (80-89)",
    min: 80,
    max: 89,
    className:
      "hover:border-rating-great/50 hover:text-rating-great hover:bg-rating-great/5",
    activeClassName:
      "bg-rating-great/10 text-rating-great border-rating-great/50 shadow-[0_0_2px_var(--rating-great)] hover:bg-rating-great/15",
  },
  {
    label: "Elite (90+)",
    min: 90,
    max: 99,
    className:
      "hover:border-rating-elite/50 hover:text-rating-elite hover:bg-rating-elite/5",
    activeClassName:
      "bg-rating-elite/10 text-rating-elite border-rating-elite/50 shadow-[0_0_2px_var(--rating-elite)] hover:bg-rating-elite/15",
  },
];

export function CreateOverallDistributionRuleModal({
  children,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  editingRule = null,
  clubsCount,
  totalPlayersPerClub,
  allocatedSlots,
  existingRules,
  selectedPlayers,
  onCreateRule,
  onUpdateRule,
}: CreateOverallDistributionRuleModalProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const sliderLabelId = useId();
  const prevOpenRef = useRef(false);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const isEditing = Boolean(editingRule);

  const setOpen = (nextOpen: boolean) => {
    if (!isControlled) {
      setInternalOpen(nextOpen);
    }
    controlledOnOpenChange?.(nextOpen);
  };

  const otherAllocatedSlots = editingRule
    ? Math.max(0, allocatedSlots - editingRule.quantity)
    : allocatedSlots;
  const remainingSlots = Math.max(0, totalPlayersPerClub - otherAllocatedSlots);
  const maxAllowedForThisRule = Math.max(
    1,
    Math.min(
      32,
      editingRule
        ? Math.max(remainingSlots, editingRule.quantity)
        : remainingSlots,
    ),
  );

  const form = useForm<z.infer<typeof createOverallDistributionRuleSchema>>({
    resolver: zodResolver(createOverallDistributionRuleSchema),
    defaultValues: {
      overall: editingRule
        ? [editingRule.range.min, editingRule.range.max]
        : [80, 89],
      quantityPerClub: editingRule ? editingRule.quantity : 1,
    },
  });

  const { reset } = form;

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;

    if (editingRule) {
      const clampedMin = Math.max(60, Math.min(99, editingRule.range.min));
      const clampedMax = Math.max(60, Math.min(99, editingRule.range.max));
      reset({
        overall: [clampedMin, clampedMax],
        quantityPerClub: Math.min(
          editingRule.quantity,
          maxAllowedForThisRule,
        ),
      });
    } else {
      reset({
        overall: [80, 89],
        quantityPerClub: 1,
      });
    }
  }, [open, editingRule, maxAllowedForThisRule, reset]);

  const [rawMin, rawMax] = form.watch("overall");
  const currentMin = Math.min(rawMin, rawMax);
  const currentMax = Math.max(rawMin, rawMax);
  const quantityPerClub = Math.min(
    form.watch("quantityPerClub"),
    maxAllowedForThisRule,
  );
  const liveFreeSlots = Math.max(0, remainingSlots - quantityPerClub);

  const totalRequired = clubsCount * quantityPerClub;

  const availableInRange = useMemo(
    () =>
      selectedPlayers.filter(
        (player) =>
          player.overall >= currentMin && player.overall <= currentMax,
      ).length,
    [selectedPlayers, currentMin, currentMax],
  );

  const hasOverlap = useMemo(
    () =>
      existingRules.some(
        (rule) =>
          rule.id !== editingRule?.id &&
          doOverallRangesOverlap(rule.range, {
            min: currentMin,
            max: currentMax,
          }),
      ),
    [existingRules, editingRule?.id, currentMin, currentMax],
  );

  const hasPoolShortage = availableInRange < totalRequired;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
  };

  const onSubmit = (
    values: z.infer<typeof createOverallDistributionRuleSchema>,
  ) => {
    if (!isEditing && remainingSlots <= 0) return;
    const min = Math.min(values.overall[0], values.overall[1]);
    const max = Math.max(values.overall[0], values.overall[1]);
    const safeQuantity = Math.min(
      values.quantityPerClub,
      maxAllowedForThisRule,
    );
    if (editingRule) {
      onUpdateRule?.(editingRule.id, { min, max }, safeQuantity);
    } else {
      onCreateRule?.({ min, max }, safeQuantity);
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}

      <DialogContent className="h-full md:h-fit md:max-h-[85dvh] overflow-y-auto max-w-2xl border-border p-0 shadow-2xl w-full gap-2">
        <DialogHeader className="p-4 border-b border-border/50 bg-card/30">
          <DialogTitle className="font-heading font-black text-2xl uppercase tracking-tight text-foreground">
            {isEditing
              ? "Editar Regra de Distribuição"
              : "Criar Regra de Distribuição"}
          </DialogTitle>
          <DialogDescription className="font-sans text-sm font-medium text-muted-foreground mt-1">
            {isEditing
              ? "Ajuste a faixa de Overall (OVR) ou a quantidade de atletas por equipe para esta regra."
              : "Defina uma faixa de Overall (OVR) e escolha quantos atletas dessa faixa cada equipe receberá no sorteio."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="p-4 flex flex-col gap-4">
            <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
              <div className="border-b border-border/40 pb-2">
                <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
                  <SlidersHorizontal
                    className="w-5 h-5 text-primary"
                    aria-hidden="true"
                  />
                  Parâmetros de Qualidade
                </h3>
              </div>

              <div className="flex flex-col gap-3">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Definições Rápidas
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {OVERALL_PRESETS.map((preset) => {
                    const isActive =
                      currentMin === preset.min && currentMax === preset.max;

                    return (
                      <Button
                        key={preset.label}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() =>
                          form.setValue("overall", [preset.min, preset.max], {
                            shouldValidate: true,
                          })
                        }
                        className={cn(
                          "h-12 border font-heading font-bold tracking-wider uppercase transition-all motion-reduce:transition-none duration-300 cursor-pointer",
                          isActive
                            ? preset.activeClassName
                            : cn(
                                "bg-transparent border-border text-muted-foreground",
                                preset.className,
                              ),
                        )}
                      >
                        {preset.label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <Controller
                control={form.control}
                name="overall"
                render={({ field }) => {
                  return (
                    <div
                      role="group"
                      aria-labelledby={sliderLabelId}
                      className="flex flex-col gap-2 pt-2"
                    >
                      <div className="flex justify-between items-center">
                        <Label
                          id={sliderLabelId}
                          className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                        >
                          Faixa customizada
                        </Label>
                        <span className="font-heading tracking-widest text-primary font-bold tabular-nums">
                          {currentMin} — {currentMax}
                        </span>
                      </div>

                      <DynamicSlider
                        value={field.value}
                        onValueChange={(nextValue) => {
                          const resolved =
                            typeof nextValue === "function"
                              ? nextValue(field.value)
                              : nextValue;
                          if (resolved.length >= 2) {
                            field.onChange([
                              resolved[0] ?? 60,
                              resolved[1] ?? 99,
                            ]);
                          }
                        }}
                        min={60}
                        max={99}
                      />
                    </div>
                  );
                }}
              />
            </div>

            <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-4">
              <div className="border-b border-border/40 pb-2 flex items-center justify-between gap-2">
                <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
                  <Users className="w-5 h-5 text-primary" aria-hidden="true" />
                  Volume de Alocação
                </h3>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">
                  {isEditing
                    ? `Máx. ${maxAllowedForThisRule}/clube • ${liveFreeSlots} ${liveFreeSlots === 1 ? "livre" : "livres"}`
                    : `${liveFreeSlots} ${liveFreeSlots === 1 ? "vaga livre" : "vagas livres"} após salvar`}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Jogadores por Equipe
                  </p>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                    Quantidade alocada por clube
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Diminuir jogadores por equipe"
                    disabled={quantityPerClub <= 1}
                    onClick={() =>
                      form.setValue(
                        "quantityPerClub",
                        Math.max(1, quantityPerClub - 1),
                      )
                    }
                    className="w-8 h-8 rounded-md bg-transparent border-border hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </Button>
                  <span className="text-2xl font-heading font-black tabular-nums text-foreground w-8 text-center">
                    {quantityPerClub}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Aumentar jogadores por equipe"
                    disabled={quantityPerClub >= maxAllowedForThisRule}
                    onClick={() =>
                      form.setValue(
                        "quantityPerClub",
                        Math.min(maxAllowedForThisRule, quantityPerClub + 1),
                      )
                    }
                    className="w-8 h-8 rounded-md bg-transparent border-border hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>

            {(hasOverlap || hasPoolShortage) && (
              <div
                role="alert"
                className="relative overflow-hidden bg-quaternary/5 border border-quaternary/40 py-2.5 px-4 flex gap-3 items-start rounded-md"
              >
                <AlertTriangle
                  className="w-4 h-4 text-quaternary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-xs text-muted-foreground space-y-1">
                  {hasOverlap && (
                    <p>
                      <strong className="text-quaternary">
                        Faixa sobreposta:
                      </strong>{" "}
                      este intervalo cruza com outra regra já criada.
                    </p>
                  )}
                  {hasPoolShortage && (
                    <p>
                      <strong className="text-destructive">
                        Pool insuficiente no momento:
                      </strong>{" "}
                      há {availableInRange} atletas selecionados nessa faixa
                      para {totalRequired} necessários. Você ainda pode salvar e
                      completar a base abaixo.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="relative overflow-hidden bg-card/40 border border-border py-2.5 px-4 flex gap-3 items-start w-full">
              <div
                aria-hidden="true"
                className="absolute top-0 left-0 w-1 h-full bg-secondary shadow-[0_0_12px_var(--secondary)]"
              />

              <div className="bg-secondary/10 p-2 rounded-lg border border-secondary/20 shrink-0">
                <Activity
                  className="w-5 h-5 text-secondary"
                  aria-hidden="true"
                />
              </div>

              <div className="flex-1">
                <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-secondary leading-tight">
                  Impacto na Pool (OVR {currentMin}–{currentMax})
                </h4>
                <p className="text-xs font-medium text-muted-foreground leading-relaxed tabular-nums">
                  Cada equipe receberá{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    {quantityPerClub}{" "}
                    {quantityPerClub === 1 ? "atleta" : "atletas"}
                  </strong>{" "}
                  com OVR entre{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    {currentMin} e {currentMax}
                  </strong>
                  . Para{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    {clubsCount} clubes
                  </strong>
                  , são necessários{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    {totalRequired} atletas
                  </strong>{" "}
                  (atualmente {availableInRange} disponíveis na pool).
                </p>
              </div>
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-border/50 bg-card/30 flex sm:justify-end gap-3">
            <DialogClose asChild>
              <Button variant="outline" className="font-semibold" type="button">
                Cancelar
              </Button>
            </DialogClose>

            <Button
              type="submit"
              disabled={!isEditing && remainingSlots <= 0}
              className="flex w-full md:w-fit items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground hover:bg-primary/90 font-heading font-black text-xs tracking-widest uppercase rounded-md transition-all motion-reduce:transition-none shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_30%,transparent)] cursor-pointer disabled:opacity-50"
            >
              {isEditing ? "Salvar Alterações" : "Criar Regra"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
