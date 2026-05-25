"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@repo/ui/components/ui/dialog";
import { Button } from "@repo/ui/components/ui/button";
import { Users, Activity, Minus, Plus, SlidersHorizontal } from "lucide-react";
import { ReactNode } from "react";
import { DynamicSlider } from "@repo/ui/components/ui/dynamic-slider";
import z from "zod";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";

interface CreateOverallDitributionRuleModalProps {
  children: ReactNode;
}

const createOverallDistributionRuleSchema = z.object({
  overall: z.array(z.number()),
  quantityPerClub: z.number().min(1).max(32),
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
      "bg-rating-common/10 text-rating-common border-rating-common/40 shadow-[0_0_2px_var(--rating-common)] hover:bg-rating-common/10 border-rating-common/50",
  },
  {
    label: "Bom (75-79)",
    min: 75,
    max: 79,
    className:
      "hover:border-rating-good/50 hover:text-rating-good hover:bg-rating-good/5",
    activeClassName:
      "bg-rating-good/10 text-rating-good border-rating-good/40 shadow-[0_0_2px_var(--rating-good)] hover:bg-rating-good/10 border-rating-good/50",
  },
  {
    label: "Ótimo (80-89)",
    min: 80,
    max: 89,
    className:
      "hover:border-rating-great/50 hover:text-rating-great hover:bg-rating-great/5",
    activeClassName:
      "bg-rating-great/10 text-rating-great border-rating-great/40 shadow-[0_0_2px_var(--rating-great)] hover:bg-rating-great/10 border-rating-great/50",
  },
  {
    label: "Elite (90+)",
    min: 90,
    max: 99,
    className:
      "hover:border-rating-elite/50 hover:text-rating-elite hover:bg-rating-elite/5",
    activeClassName:
      "bg-rating-elite/5 text-rating-elite border-rating-elite/40 shadow-[0_0_2px_var(--rating-elite)] hover:bg-rating-elite/10 border-rating-elite/50",
  },
];

export function CreateOverallDistributionRuleModal({
  children,
}: CreateOverallDitributionRuleModalProps) {
  const mockContext = {
    totalTeams: 20,
    squadStructureTotal: 20,
    otherRulesAllocated: 0,
  };

  const maxAllowedForThisRule = Math.min(
    32,
    mockContext.squadStructureTotal - mockContext.otherRulesAllocated,
  );

  const createOverallDistributionRuleForm = useForm<
    z.infer<typeof createOverallDistributionRuleSchema>
  >({
    resolver: zodResolver(createOverallDistributionRuleSchema),
    defaultValues: {
      overall: [80, 89],
      quantityPerClub: 1,
    },
  });

  const [currentMin, currentMax] =
    createOverallDistributionRuleForm.watch("overall");
  const quantityPerClub =
    createOverallDistributionRuleForm.watch("quantityPerClub");

  const totalRequired = mockContext.totalTeams * quantityPerClub;

  const onSubmit = (
    values: z.infer<typeof createOverallDistributionRuleSchema>,
  ) => {
    console.log(values);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent className="h-full md:h-fit md:max-h-[85dvh] overflow-y-auto max-w-2xl border-border p-0 shadow-2xl w-full gap-2">
        <DialogHeader className="p-4 border-b border-border/50 bg-card/30">
          <DialogTitle className="font-heading font-black text-2xl uppercase tracking-tight text-foreground">
            Criar Regra de Distribuição
          </DialogTitle>
          <DialogDescription className="font-sans text-sm font-medium text-muted-foreground mt-1">
            Defina uma faixa de Overall (OVR) e escolha quantos jogadores com
            essa qualidade cada time irá receber. Essa configuração ajuda a
            garantir o equilíbrio na montagem dos elencos.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={createOverallDistributionRuleForm.handleSubmit(onSubmit)}
        >
          <div className="p-4 flex flex-col gap-4">
            <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-5">
              <div className="border-b border-border/40 pb-2">
                <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
                  <SlidersHorizontal className="w-5 h-5 text-primary" />
                  Parâmetros de Qualidade
                </h3>
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Definições Rápidas
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {OVERALL_PRESETS.map((preset) => {
                    const isActive =
                      currentMin === preset.min && currentMax === preset.max;

                    return (
                      <Button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          createOverallDistributionRuleForm.setValue(
                            "overall",
                            [preset.min, preset.max],
                            { shouldValidate: true },
                          )
                        }
                        className={`h-12 border font-heading font-bold tracking-wider uppercase transition-all duration-700 ${
                          isActive
                            ? preset.activeClassName
                            : cn(
                                "bg-transparent border-border text-muted-foreground hover:border-primary/50 hover:text-primary hover:bg-primary/5",
                                preset.className,
                              )
                        }`}
                      >
                        {preset.label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <Controller
                control={createOverallDistributionRuleForm.control}
                name="overall"
                render={({ field }) => {
                  const [min, max] = field.value;

                  return (
                    <div className="flex flex-col gap-2 pt-2">
                      <div className="flex justify-between items-center ">
                        <Label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                          Faixa customizada
                        </Label>
                        <span className="font-heading tracking-widest text-primary font-bold">
                          {min} — {max}
                        </span>
                      </div>

                      <DynamicSlider
                        value={field.value}
                        onValueChange={field.onChange}
                        min={60}
                        max={99}
                      />
                    </div>
                  );
                }}
              />
            </div>

            <div className="bg-muted/10 border border-border/50 rounded-lg p-4 space-y-4">
              <div className="border-b border-border/40 pb-2">
                <h3 className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
                  <Users className="w-5 h-5 text-primary" />
                  Volume de Alocação
                </h3>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Jogadores por Equipe
                  </p>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                    Quantidade alocada por time
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={quantityPerClub <= 1}
                    onClick={() =>
                      createOverallDistributionRuleForm.setValue(
                        "quantityPerClub",
                        Math.max(1, quantityPerClub - 1),
                      )
                    }
                    className="w-8 h-8 rounded-md bg-transparent border-border hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <span className="text-2xl font-heading font-black tabular-nums text-foreground w-8 text-center">
                    {quantityPerClub}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={quantityPerClub >= maxAllowedForThisRule}
                    onClick={() =>
                      createOverallDistributionRuleForm.setValue(
                        "quantityPerClub",
                        Math.min(maxAllowedForThisRule, quantityPerClub + 1),
                      )
                    }
                    className="w-8 h-8 rounded-md bg-transparent border-border hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

           
            <div className="relative overflow-hidden bg-card/40 border border-border py-2 px-4 flex gap-3 items-start group w-full">
              <div className="absolute top-0 left-0 w-1 h-full bg-secondary shadow-[0_0_12px_var(--secondary)]" />

              <div className="bg-secondary/10 p-2.5 rounded-lg border border-secondary/20 shrink-0">
                <Activity className="w-5 h-5 text-secondary" />
              </div>

              <div className="flex-1">
                <h4 className="font-heading text-[13px] font-black uppercase tracking-wide mb-1.5 text-secondary leading-tight">
                  Alocação de jogadores (OVR {currentMin}-{currentMax})
                </h4>
                <p className="text-xs font-medium text-muted-foreground leading-relaxed">
                  Cada equipe formada conterá exatamente{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    {quantityPerClub} jogadores
                  </strong>{" "}
                  dentro dessa faixa de overall{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    (de {currentMin} a {currentMax})
                  </strong>
                  . Considerando os{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    {mockContext.totalTeams} times
                  </strong>{" "}
                  selecionados para a federação, será necessário ter no mínimo{" "}
                  <strong className="text-secondary bg-secondary/10 px-1 py-0.5 rounded">
                    {totalRequired} jogadores
                  </strong>{" "}
                  disponíveis com essas características.
                </p>
              </div>
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-border/50 bg-card/30 flex sm:justify-end gap-3">
            <DialogTrigger asChild>
              <Button variant="outline" className="font-semibold" type="button">
                Cancelar
              </Button>
            </DialogTrigger>

            <Button
              type="submit"
              className="flex w-full md:w-fit items-center justify-center gap-2 px-5 py-2.5 bg-linear-to-br from-[#9cff93] to-[#00fc40] text-[#006413] font-sans font-black text-xs tracking-widest uppercase rounded-md hover:brightness-105 transition-all shadow-[0_0_15px_rgba(0,252,64,0.2)] cursor-pointer"
            >
              Criar Regra
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
