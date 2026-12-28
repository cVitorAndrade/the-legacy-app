"use client";

import { MAX_OVR, MIN_OVR, MAX_SQUAD_SIZE } from "@repo/contracts";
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
import { Input } from "@repo/ui/components/ui/input";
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
import {
  MIN_CLUBS_REQUIRED,
  type OverallDistributionRule,
} from "../draft-setup-types";
import { doOverallRangesOverlap } from "../draft-setup-validation";
import type { Player } from "../player-selection-table/columns";

export interface CreateOverallDistributionRuleModalProps {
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

// Regra: SQD-OVR-01, DRF-OVR-01 (A04-03) — faixa integral 1..99 sem piso 60/70
export const createOverallDistributionRuleSchema = z
  .object({
    overall: z.tuple([
      z
        .number()
        .int("Informe um número inteiro")
        .min(MIN_OVR, `Overall mínimo deve ser pelo menos ${MIN_OVR}`)
        .max(MAX_OVR, `Overall mínimo deve ser no máximo ${MAX_OVR}`),
      z
        .number()
        .int("Informe um número inteiro")
        .min(MIN_OVR, `Overall máximo deve ser pelo menos ${MIN_OVR}`)
        .max(MAX_OVR, `Overall máximo deve ser no máximo ${MAX_OVR}`),
    ]),
    quantityPerClub: z
      .number()
      .int("Informe um número inteiro")
      .min(1, "Informe pelo menos 1 atleta por clube")
      .max(MAX_SQUAD_SIZE, `O máximo permitido é ${MAX_SQUAD_SIZE} atletas por clube`),
  })
  .refine((data) => data.overall[0] <= data.overall[1], {
    message: "Overall mínimo não pode ser maior que o máximo",
    path: ["overall"],
  });

type OverallPreset = {
  label: string;
  min: number;
  max: number;
  className: string;
  activeClassName: string;
};

// Regra: A04-03, T01-09 — presets cobrindo integralmente 1..99 e alinhados a getRating()
export const OVERALL_PRESETS: readonly OverallPreset[] = [
  {
    label: "Comum (1-74)",
    min: MIN_OVR,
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
    label: "Elite (90-99)",
    min: 90,
    max: MAX_OVR,
    className:
      "hover:border-rating-elite/50 hover:text-rating-elite hover:bg-rating-elite/5",
    activeClassName:
      "bg-rating-elite/10 text-rating-elite border-rating-elite/50 shadow-[0_0_2px_var(--rating-elite)] hover:bg-rating-elite/15",
  },
];

function clampOvr(value: number): number {
  return Math.max(MIN_OVR, Math.min(MAX_OVR, Math.trunc(value)));
}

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
  const [minDraft, setMinDraft] = useState<string | null>(null);
  const [maxDraft, setMaxDraft] = useState<string | null>(null);
  const skipNextBlurRef = useRef(false);
  const sliderLabelId = useId();
  const minInputId = useId();
  const maxInputId = useId();
  const overlapAlertId = useId();
  const formErrorId = useId();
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
      MAX_SQUAD_SIZE,
      editingRule
        ? Math.max(remainingSlots, editingRule.quantity)
        : remainingSlots,
    ),
  );

  const form = useForm<z.infer<typeof createOverallDistributionRuleSchema>>({
    resolver: zodResolver(createOverallDistributionRuleSchema),
    defaultValues: {
      overall: editingRule
        ? [clampOvr(editingRule.range.min), clampOvr(editingRule.range.max)]
        : [80, 89],
      quantityPerClub: editingRule ? editingRule.quantity : 1,
    },
  });

  const { reset } = form;

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;

    setMinDraft(null);
    setMaxDraft(null);
    if (editingRule) {
      const clampedMin = clampOvr(editingRule.range.min);
      const clampedMax = clampOvr(editingRule.range.max);
      reset({
        overall: [
          Math.min(clampedMin, clampedMax),
          Math.max(clampedMin, clampedMax),
        ],
        quantityPerClub: Math.min(editingRule.quantity, maxAllowedForThisRule),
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
  const hasMinClubs = clubsCount >= MIN_CLUBS_REQUIRED;
  const totalRequired = clubsCount * quantityPerClub;

  // Regra: A04-11 — evita varrer ~5.183 atletas enquanto o modal estiver fechado
  const availableInRange = useMemo(() => {
    if (!open) return 0;
    let count = 0;
    for (const player of selectedPlayers) {
      if (player.overall >= currentMin && player.overall <= currentMax) {
        count += 1;
      }
    }
    return count;
  }, [open, selectedPlayers, currentMin, currentMax]);

  const overlappingRule = useMemo(() => {
    if (!open) return null;
    return (
      existingRules.find(
        (rule) =>
          rule.id !== editingRule?.id &&
          doOverallRangesOverlap(rule.range, {
            min: currentMin,
            max: currentMax,
          }),
      ) ?? null
    );
  }, [open, existingRules, editingRule?.id, currentMin, currentMax]);

  const hasOverlap = Boolean(overlappingRule);
  const hasPoolShortage = hasMinClubs && availableInRange < totalRequired;
  const overallFormError =
    form.formState.errors.overall?.message ??
    form.formState.errors.quantityPerClub?.message ??
    null;

  // Rascunho textual local evita clapar/corromper o limite oposto durante digitação dígito a dígito
  const commitRangeBoundary = (
    bound: "min" | "max",
    raw: string,
  ): [number, number] => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      return [currentMin, currentMax];
    }
    const clamped = clampOvr(parsed);
    const nextRange: [number, number] =
      bound === "min"
        ? [clamped, Math.max(clamped, currentMax)]
        : [Math.min(currentMin, clamped), clamped];
    form.setValue("overall", nextRange, { shouldValidate: true });
    return nextRange;
  };

  const handleBoundaryChange = (bound: "min" | "max", raw: string) => {
    if (!/^\d{0,3}$/.test(raw)) return;
    if (bound === "min") {
      setMinDraft(raw);
    } else {
      setMaxDraft(raw);
    }
  };

  const handleBoundaryBlur = (bound: "min" | "max") => {
    if (skipNextBlurRef.current) {
      skipNextBlurRef.current = false;
      return;
    }
    if (bound === "min") {
      if (minDraft !== null) {
        commitRangeBoundary("min", minDraft);
      }
      setMinDraft(null);
    } else {
      if (maxDraft !== null) {
        commitRangeBoundary("max", maxDraft);
      }
      setMaxDraft(null);
    }
  };

  const handleBoundaryKeyDown = (
    bound: "min" | "max",
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      skipNextBlurRef.current = true;
      if (bound === "min") {
        if (minDraft !== null) {
          commitRangeBoundary("min", minDraft);
        }
        setMinDraft(null);
      } else {
        if (maxDraft !== null) {
          commitRangeBoundary("max", maxDraft);
        }
        setMaxDraft(null);
      }
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      skipNextBlurRef.current = true;
      if (bound === "min") {
        setMinDraft(null);
      } else {
        setMaxDraft(null);
      }
      event.currentTarget.blur();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const delta = event.key === "ArrowUp" ? 1 : -1;
      const baseValue = bound === "min" ? currentMin : currentMax;
      const nextRange = commitRangeBoundary(bound, String(baseValue + delta));
      if (bound === "min") {
        setMinDraft(String(nextRange[0]));
      } else {
        setMaxDraft(String(nextRange[1]));
      }
    }
  };

  const onSubmit = (
    values: z.infer<typeof createOverallDistributionRuleSchema>,
  ) => {
    let resolvedMin = values.overall[0];
    let resolvedMax = values.overall[1];

    if (minDraft !== null) {
      const parsedMin = Number.parseInt(minDraft, 10);
      if (!Number.isNaN(parsedMin)) {
        const clampedMin = clampOvr(parsedMin);
        resolvedMin = clampedMin;
        resolvedMax = Math.max(clampedMin, resolvedMax);
      }
      setMinDraft(null);
    }
    if (maxDraft !== null) {
      const parsedMax = Number.parseInt(maxDraft, 10);
      if (!Number.isNaN(parsedMax)) {
        const clampedMax = clampOvr(parsedMax);
        resolvedMax = clampedMax;
        resolvedMin = Math.min(resolvedMin, clampedMax);
      }
      setMaxDraft(null);
    }

    const min = clampOvr(Math.min(resolvedMin, resolvedMax));
    const max = clampOvr(Math.max(resolvedMin, resolvedMax));
    form.setValue("overall", [min, max], { shouldValidate: true });

    // Regra: DRF-OVR-01, A04-07 — faixas sobrepostas são erro bloqueante
    const overlapsExisting = existingRules.some(
      (rule) =>
        rule.id !== editingRule?.id &&
        doOverallRangesOverlap(rule.range, { min, max }),
    );
    if (overlapsExisting) return;
    if (!isEditing && remainingSlots <= 0) return;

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

  const isSubmitDisabled = hasOverlap || (!isEditing && remainingSlots <= 0);
  const rangeDescribedBy =
    [
      hasOverlap ? overlapAlertId : null,
      overallFormError ? formErrorId : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
              ? "Ajuste a faixa disjunta de Overall (1–99) ou a cota mínima garantida por equipe."
              : "Defina uma faixa disjunta de Overall (1–99) e a cota mínima garantida que cada equipe receberá. As vagas restantes do elenco permanecem livres para qualquer OVR."}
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
                  Parâmetros de Qualidade (OVR 1–99)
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
                        onClick={() => {
                          setMinDraft(null);
                          setMaxDraft(null);
                          form.setValue("overall", [preset.min, preset.max], {
                            shouldValidate: true,
                          });
                        }}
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
                render={({ field }) => (
                  <div
                    role="group"
                    aria-labelledby={sliderLabelId}
                    className="flex flex-col gap-3 pt-2"
                  >
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <Label
                        id={sliderLabelId}
                        className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                      >
                        Faixa customizada ({MIN_OVR}–{MAX_OVR})
                      </Label>
                      <span className="font-heading tracking-widest text-primary font-bold tabular-nums">
                        {currentMin} — {currentMax}
                      </span>
                    </div>

                    <DynamicSlider
                      value={field.value}
                      thumbLabels={["Overall mínimo", "Overall máximo"]}
                      onValueChange={(nextValue) => {
                        const resolved =
                          typeof nextValue === "function"
                            ? nextValue(field.value)
                            : nextValue;
                        if (resolved.length >= 2) {
                          setMinDraft(null);
                          setMaxDraft(null);
                          field.onChange([
                            clampOvr(resolved[0] ?? MIN_OVR),
                            clampOvr(resolved[1] ?? MAX_OVR),
                          ]);
                        }
                      }}
                      min={MIN_OVR}
                      max={MAX_OVR}
                    />

                    {/* Inputs numéricos diretos com draft textual seguro na faixa 1..99 (A04-03, A04-15) */}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <Label
                          htmlFor={minInputId}
                          className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                        >
                          Overall mínimo
                        </Label>
                        <Input
                          id={minInputId}
                          type="text"
                          inputMode="numeric"
                          role="spinbutton"
                          aria-valuemin={MIN_OVR}
                          aria-valuemax={MAX_OVR}
                          aria-valuenow={currentMin}
                          aria-invalid={
                            hasOverlap ||
                            Boolean(form.formState.errors.overall) ||
                            undefined
                          }
                          aria-describedby={rangeDescribedBy}
                          value={
                            minDraft !== null ? minDraft : String(currentMin)
                          }
                          onFocus={() => setMinDraft(String(currentMin))}
                          onBlur={() => handleBoundaryBlur("min")}
                          onChange={(event) =>
                            handleBoundaryChange("min", event.target.value)
                          }
                          onKeyDown={(event) =>
                            handleBoundaryKeyDown("min", event)
                          }
                          className="h-9 bg-card border-border font-heading font-bold tabular-nums"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label
                          htmlFor={maxInputId}
                          className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                        >
                          Overall máximo
                        </Label>
                        <Input
                          id={maxInputId}
                          type="text"
                          inputMode="numeric"
                          role="spinbutton"
                          aria-valuemin={MIN_OVR}
                          aria-valuemax={MAX_OVR}
                          aria-valuenow={currentMax}
                          aria-invalid={
                            hasOverlap ||
                            Boolean(form.formState.errors.overall) ||
                            undefined
                          }
                          aria-describedby={rangeDescribedBy}
                          value={
                            maxDraft !== null ? maxDraft : String(currentMax)
                          }
                          onFocus={() => setMaxDraft(String(currentMax))}
                          onBlur={() => handleBoundaryBlur("max")}
                          onChange={(event) =>
                            handleBoundaryChange("max", event.target.value)
                          }
                          onKeyDown={(event) =>
                            handleBoundaryKeyDown("max", event)
                          }
                          className="h-9 bg-card border-border font-heading font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}
              />
            </div>

            <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-4">
              <div className="border-b border-border/40 pb-2 flex items-center justify-between gap-2">
                <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
                  <Users className="w-5 h-5 text-primary" aria-hidden="true" />
                  Cota Mínima Garantida
                </h3>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">
                  {liveFreeSlots}{" "}
                  {liveFreeSlots === 1 ? "livre" : "livres"} (qualquer OVR) após
                  salvar
                </span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Mín. atletas/time
                  </p>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                    Cota mínima garantida por clube (vagas livres podem somar
                    extras)
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Diminuir cota mínima por equipe"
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
                    aria-label="Aumentar cota mínima por equipe"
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

            {/* Erro de validação Zod do formulário */}
            {overallFormError && (
              <div
                id={formErrorId}
                role="alert"
                className="relative overflow-hidden bg-destructive/10 border border-destructive/45 py-2.5 px-4 flex gap-3 items-start rounded-md"
              >
                <AlertTriangle
                  className="w-4 h-4 text-destructive shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs text-destructive font-medium leading-relaxed">
                  {overallFormError}
                </p>
              </div>
            )}

            {/* Erro bloqueante em sobreposição (DRF-OVR-01, A04-07) */}
            {hasOverlap && overlappingRule && (
              <div
                id={overlapAlertId}
                role="alert"
                className="relative overflow-hidden bg-destructive/10 border border-destructive/45 py-2.5 px-4 flex gap-3 items-start rounded-md"
              >
                <AlertTriangle
                  className="w-4 h-4 text-destructive shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs text-destructive font-medium leading-relaxed">
                  <strong>Faixa sobreposta (bloqueante):</strong> o intervalo{" "}
                  OVR {currentMin}–{currentMax} cruza com a regra existente{" "}
                  OVR {overlappingRule.range.min}–{overlappingRule.range.max}.
                  Ajuste os limites para que as faixas fiquem estritamente
                  disjuntas.
                </p>
              </div>
            )}

            {/* Aviso não-bloqueante de pool insuficiente (usuário pode ajustar a pool logo abaixo) */}
            {!hasOverlap && hasPoolShortage && (
              <div
                role="status"
                aria-live="polite"
                className="relative overflow-hidden bg-quaternary/5 border border-quaternary/40 py-2.5 px-4 flex gap-3 items-start rounded-md"
              >
                <AlertTriangle
                  className="w-4 h-4 text-quaternary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <strong className="text-quaternary">
                    Pool insuficiente no momento:
                  </strong>{" "}
                  há {availableInRange} atletas selecionados nessa faixa para{" "}
                  {totalRequired} necessários. Você ainda pode salvar e
                  completar a base de jogadores abaixo.
                </p>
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
                  Cada equipe terá garantido{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    mín. {quantityPerClub}{" "}
                    {quantityPerClub === 1 ? "atleta" : "atletas"}/time
                  </strong>{" "}
                  com OVR entre{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    {currentMin} e {currentMax}
                  </strong>
                  .{" "}
                  {hasMinClubs ? (
                    <>
                      Para{" "}
                      <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                        {clubsCount} clubes
                      </strong>
                      , são necessários ao menos{" "}
                      <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                        {totalRequired} atletas
                      </strong>{" "}
                      ({availableInRange} disponíveis na pool atual).
                    </>
                  ) : (
                    "Selecione ao menos 2 clubes para calcular a demanda total na pool."
                  )}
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
              disabled={isSubmitDisabled}
              className="flex w-full md:w-fit items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground hover:bg-primary/90 font-heading font-black text-xs tracking-widest uppercase rounded-md transition-all motion-reduce:transition-none shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_30%,transparent)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isEditing ? "Salvar Alterações" : "Criar Regra"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
