"use client";

import {
  AlertTriangle,
  CalendarDays,
  Compass,
  Dumbbell,
  Gauge,
  Info,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
} from "lucide-react";
import {
  MAX_MAX_ATTRIBUTE_CAP,
  MAX_TRAINING_CLUB_SLOTS,
  MIN_MAX_ATTRIBUTE_CAP,
  MIN_TRAINING_CLUB_SLOTS,
} from "@repo/contracts";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  TRAINING_MULTIPLIER_LABELS,
  type OperationsConfig,
  type TrainingDurationMultiplier,
} from "./operations-types";

interface TrainingSectionProps {
  config: OperationsConfig;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
}

const DURATION_MULTIPLIER_OPTIONS: ReadonlyArray<{
  value: TrainingDurationMultiplier;
  label: string;
}> = [
  { value: "0.5", label: "×0,5 — Mais rápido (metade das rodadas)" },
  { value: "1", label: "×1 — Padrão da plataforma" },
  { value: "2", label: "×2 — Mais lento (dobro das rodadas)" },
];

export function TrainingSection({
  config,
  onUpdateConfig,
}: TrainingSectionProps) {
  const noSkillTypeSelected =
    config.trainingEnabled &&
    !config.trainingAllowStats &&
    !config.trainingAllowSpecialSkills &&
    !config.trainingAllowPositions;

  const badgeText = !config.trainingEnabled
    ? "Estático (Desligado)"
    : `${TRAINING_MULTIPLIER_LABELS[config.trainingDurationMultiplier]} • ${config.trainingClubSlotLimit} ${config.trainingClubSlotLimit === 1 ? "estação" : "estações"} • Teto ${config.maxAttributeCap}`;

  return (
    <SectionCard
      id="step4-training"
      title="4. Treinos &amp; Evolução"
      description="Chave mestra única que controla o Centro de Treinamento (6 estações físicas) e o envelhecimento/evolução natural pela curva growthType do .opt."
      icon={<Dumbbell className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 tabular-nums">
          {badgeText}
        </span>
      }
    >
      <ToggleSettingRow
        id="step4-training-enabled-toggle"
        title="Treinos no CT &amp; Evolução por Idade"
        description="Ligado: elencos envelhecem (+1 ano/temporada) seguindo a curva growthType do .opt (com aviso prévio e aposentadoria devolvendo à Pool do Admin) e usam as estações do CT para foco adicional. Desligado: idade e atributos ficam congelados como importados."
        icon={<Dumbbell className="size-5" />}
        checked={config.trainingEnabled}
        onCheckedChange={(trainingEnabled) =>
          onUpdateConfig({ trainingEnabled })
        }
      />

      {config.trainingEnabled && (
        <div className="pl-4 border-l-2 border-primary/35 flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
          {/* Cadência exclusiva por rodada fechada da divisão (A10 Decisão #1) */}
          <div className="flex items-start gap-3 rounded-lg border border-primary/25 bg-card/40 px-4 py-3">
            <CalendarDays
              aria-hidden="true"
              className="size-4 text-primary shrink-0 mt-0.5"
            />
            <div className="space-y-0.5">
              <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                Cadência: Rodada Fechada da Divisão
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Cada clube avança 1 ciclo de treino ao encerramento oficial de
                cada rodada da própria liga/divisão (mesma cadência da folha
                salarial, sem duplicar em jogos de copa e sem aceleração paga no
                MVP). Ao concluir os ciclos, a evolução aplica automaticamente.
              </p>
            </div>
          </div>

          {/* Pode treinar (3 categorias: Stats, Estrelas e Novas Posições) */}
          <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
              <SlidersHorizontal
                className="w-3.5 h-3.5 text-primary"
                aria-hidden="true"
              />
              Pode Treinar no CT
            </span>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <ToggleSettingRow
                id="step4-training-stats-toggle"
                title="Atributos (1–99 e 1–8)"
                description="Evolui os 26 atributos 1–99 (até o teto abaixo) e os 4 atributos 1–8 (condição, constância e pé fraco). Resistência a lesão permanece fixa."
                icon={<SlidersHorizontal className="size-5" />}
                checked={config.trainingAllowStats}
                onCheckedChange={(trainingAllowStats) =>
                  onUpdateConfig({ trainingAllowStats })
                }
              />

              <ToggleSettingRow
                id="step4-training-special-skills-toggle"
                title="Habilidades Especiais (Estrelas)"
                description="Desbloqueia estrelas especiais do PES 6 respeitando a barreira GK ↔ Linha (ex.: Goleiro 1×1 exclusivo de goleiros)."
                icon={<Sparkles className="size-5" />}
                checked={config.trainingAllowSpecialSkills}
                onCheckedChange={(trainingAllowSpecialSkills) =>
                  onUpdateConfig({ trainingAllowSpecialSkills })
                }
              />

              <ToggleSettingRow
                id="step4-training-positions-toggle"
                title="Novas Posições Jogáveis"
                description="Ensina novas posições de linha nas estações do CT com duração proporcional à distância posicional (barreira rígida GK ↔ Linha)."
                icon={<Compass className="size-5" />}
                checked={config.trainingAllowPositions}
                onCheckedChange={(trainingAllowPositions) =>
                  onUpdateConfig({ trainingAllowPositions })
                }
              />
            </div>

            {noSkillTypeSelected && (
              <p
                role="alert"
                className="text-[11px] font-medium text-destructive flex items-center gap-1.5"
              >
                <AlertTriangle
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                Selecione ao menos uma categoria treinável (Atributos, Estrelas
                ou Novas Posições).
              </p>
            )}
          </div>

          {/* Multiplicador + Estações Simultâneas (1..6) + Teto de Atributos (85..99) */}
          <div className="pt-4 border-t border-border/40 grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="flex flex-col gap-2">
              <Label
                htmlFor="step4-training-multiplier"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5"
              >
                <Gauge
                  className="w-3.5 h-3.5 text-primary"
                  aria-hidden="true"
                />
                Multiplicador de Duração
              </Label>
              <Select
                value={config.trainingDurationMultiplier}
                onValueChange={(value) =>
                  onUpdateConfig({
                    trainingDurationMultiplier:
                      value as TrainingDurationMultiplier,
                  })
                }
              >
                <SelectTrigger
                  id="step4-training-multiplier"
                  className="h-10 bg-background border-border text-foreground"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURATION_MULTIPLIER_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Escala as rodadas necessárias de todos os drills do CT.
              </p>
            </div>

            <div
              id="step4-training-slots"
              className="flex flex-col gap-2 scroll-mt-4"
            >
              <Label
                htmlFor="step4-training-slot-limit"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5"
              >
                <Users
                  className="w-3.5 h-3.5 text-primary"
                  aria-hidden="true"
                />
                Estações Simultâneas por Clube (1–6)
              </Label>
              <NumberStepper
                id="step4-training-slot-limit"
                label="Limite de atletas treinando simultaneamente por clube"
                value={config.trainingClubSlotLimit}
                onChange={(trainingClubSlotLimit) =>
                  onUpdateConfig({ trainingClubSlotLimit })
                }
                min={MIN_TRAINING_CLUB_SLOTS}
                max={MAX_TRAINING_CLUB_SLOTS}
                suffix={
                  config.trainingClubSlotLimit === 1 ? "estação" : "estações"
                }
              />
              <p className="text-[11px] text-muted-foreground">
                1 atleta por estação física do campo do CT (máximo de{" "}
                {MAX_TRAINING_CLUB_SLOTS} estações).
              </p>
            </div>

            <div
              id="step4-training-cap"
              className="flex flex-col gap-2 scroll-mt-4"
            >
              <Label
                htmlFor="step4-training-max-attribute-cap"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5"
              >
                <ShieldCheck
                  className="w-3.5 h-3.5 text-primary"
                  aria-hidden="true"
                />
                Teto Máximo de Evolução (85–99)
              </Label>
              <NumberStepper
                id="step4-training-max-attribute-cap"
                label="Teto máximo de evolução de atributos"
                value={config.maxAttributeCap}
                onChange={(maxAttributeCap) =>
                  onUpdateConfig({ maxAttributeCap })
                }
                min={MIN_MAX_ATTRIBUTE_CAP}
                max={MAX_MAX_ATTRIBUTE_CAP}
                suffix="pts"
              />
              <p className="text-[11px] text-muted-foreground">
                Atletas já acima deste teto no .opt mantêm o valor original (sem
                corte retroativo) e apenas não evoluem além.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-[11px] text-muted-foreground">
            <Info
              aria-hidden="true"
              className="size-3.5 text-secondary shrink-0 mt-0.5"
            />
            <p className="leading-relaxed">
              Vender ou emprestar um atleta com treino em andamento cancela a
              sessão ativa preservando o histórico concluído.
            </p>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
