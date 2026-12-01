"use client";

import type { ChangeEvent } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Dumbbell,
  Gauge,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  TRAINING_MULTIPLIER_LABELS,
  TRAINING_PROGRESS_LABELS,
  type OperationsConfig,
  type TrainingDurationMultiplier,
  type TrainingProgressBy,
} from "./operations-types";

interface TrainingSectionProps {
  config: OperationsConfig;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
}

const PROGRESS_OPTIONS: ReadonlyArray<{
  value: TrainingProgressBy;
  title: string;
  description: string;
  badge?: string;
}> = [
  {
    value: "closed_round",
    title: "Rodada fechada",
    badge: "Recomendado",
    description:
      "O progresso dos treinos avança a cada rodada oficial encerrada na federação.",
  },
  {
    value: "calendar_week",
    title: "Semana de calendário",
    description:
      "O progresso avança automaticamente uma vez por semana, independente do ritmo das rodadas.",
  },
];

const DURATION_MULTIPLIER_OPTIONS: ReadonlyArray<{
  value: TrainingDurationMultiplier;
  label: string;
}> = [
  { value: "0.5", label: "×0,5 — Mais rápido (metade do tempo)" },
  { value: "1", label: "×1 — Padrão da plataforma" },
  { value: "2", label: "×2 — Mais lento (dobro do tempo)" },
];

export function TrainingSection({
  config,
  onUpdateConfig,
}: TrainingSectionProps) {
  const noSkillTypeSelected =
    config.trainingEnabled &&
    !config.trainingAllowStats &&
    !config.trainingAllowSpecialSkills;

  const isSlotLimitInvalid =
    config.trainingEnabled &&
    config.trainingClubSlotLimit !== null &&
    (config.trainingClubSlotLimit < 1 || config.trainingClubSlotLimit > 32);

  const handleSlotLimitChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
    if (raw === "") {
      onUpdateConfig({ trainingClubSlotLimit: null });
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) {
      onUpdateConfig({ trainingClubSlotLimit: Math.min(32, Math.max(1, parsed)) });
    }
  };

  const badgeText = !config.trainingEnabled
    ? "Desabilitado"
    : `${TRAINING_PROGRESS_LABELS[config.trainingProgressBy]} • ${TRAINING_MULTIPLIER_LABELS[config.trainingDurationMultiplier]}`;

  return (
    <SectionCard
      id="step4-training"
      title="4. Treinos"
      description="Defina se a evolução de jogadores por treinos estará ativa, o ritmo de progresso, quais habilidades podem ser treinadas, duração e vagas simultâneas por clube."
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
        title="Treino Habilitado"
        description="Ativa o sistema de treinos e evolução de atributos e habilidades especiais durante a temporada."
        icon={<Dumbbell className="size-5" />}
        checked={config.trainingEnabled}
        onCheckedChange={(trainingEnabled) =>
          onUpdateConfig({ trainingEnabled })
        }
      />

      {config.trainingEnabled && (
        <div className="pl-4 border-l-2 border-primary/35 flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
          {/* Progresso por */}
          <SelectableOptionGroup
            id="step4-training-progress-label"
            label="Progresso Por"
            labelIcon={<CalendarDays className="w-3.5 h-3.5" />}
            gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
          >
            {PROGRESS_OPTIONS.map((option) => (
              <SelectableOptionCard
                key={option.value}
                compact
                selected={config.trainingProgressBy === option.value}
                onSelect={() =>
                  onUpdateConfig({ trainingProgressBy: option.value })
                }
                title={option.title}
                description={option.description}
                badge={
                  option.badge ? (
                    <span className="font-mono text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-primary/15 text-primary border border-primary/30">
                      {option.badge}
                    </span>
                  ) : undefined
                }
              />
            ))}
          </SelectableOptionGroup>

          {/* Pode treinar (multi) */}
          <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
              <SlidersHorizontal
                className="w-3.5 h-3.5 text-primary"
                aria-hidden="true"
              />
              Pode Treinar
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ToggleSettingRow
                id="step4-training-stats-toggle"
                title="Habilidades com Stats"
                description="Evolução de atributos numéricos do PES 6 (velocidade, finalização, passe, força, defesa, etc.)."
                icon={<SlidersHorizontal className="size-5" />}
                checked={config.trainingAllowStats}
                onCheckedChange={(trainingAllowStats) =>
                  onUpdateConfig({ trainingAllowStats })
                }
              />

              <ToggleSettingRow
                id="step4-training-special-skills-toggle"
                title="Habilidades Especiais (Estrelas)"
                description="Desbloqueio de estrelas especiais do PES 6 (Dribblador, Artilheiro, Armador, Chute de Longe, etc.)."
                icon={<Sparkles className="size-5" />}
                checked={config.trainingAllowSpecialSkills}
                onCheckedChange={(trainingAllowSpecialSkills) =>
                  onUpdateConfig({ trainingAllowSpecialSkills })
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
                Selecione ao menos uma categoria de habilidade treinável.
              </p>
            )}
          </div>

          {/* Multiplicador de duração + Limite de vagas por clube */}
          <div className="pt-4 border-t border-border/40 grid grid-cols-1 md:grid-cols-2 gap-5">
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
                Ajusta o ritmo de conclusão de todos os treinos da temporada.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Label
                htmlFor="step4-training-slot-limit"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5"
              >
                <Users
                  className="w-3.5 h-3.5 text-primary"
                  aria-hidden="true"
                />
                Limite de Treinos Simultâneos por Clube (Opcional)
              </Label>
              <div
                className={cn(
                  "flex items-center h-10 rounded-md border bg-card transition-colors focus-within:ring-1 focus-within:ring-ring overflow-hidden",
                  isSlotLimitInvalid
                    ? "border-destructive focus-within:border-destructive"
                    : "border-border/70 focus-within:border-primary/60",
                )}
              >
                <Input
                  id="step4-training-slot-limit"
                  type="text"
                  inputMode="numeric"
                  value={
                    config.trainingClubSlotLimit === null
                      ? ""
                      : String(config.trainingClubSlotLimit)
                  }
                  onChange={handleSlotLimitChange}
                  placeholder="Sem limite"
                  aria-invalid={isSlotLimitInvalid || undefined}
                  aria-describedby={
                    isSlotLimitInvalid
                      ? "step4-training-slot-limit-error"
                      : "step4-training-slot-limit-hint"
                  }
                  className="h-full flex-1 min-w-0 border-none bg-transparent shadow-none focus-visible:ring-0 font-heading font-bold text-sm tabular-nums text-foreground placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/60 px-3"
                />
                <span
                  aria-hidden="true"
                  className="pr-2 font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground shrink-0 select-none"
                >
                  {config.trainingClubSlotLimit === 1 ? "vaga" : "vagas"}
                </span>
                {config.trainingClubSlotLimit !== null && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig({ trainingClubSlotLimit: null })
                    }
                    aria-label="Remover limite de vagas de treino"
                    className="flex items-center justify-center h-full px-2.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              {isSlotLimitInvalid ? (
                <p
                  id="step4-training-slot-limit-error"
                  aria-live="polite"
                  className="text-[11px] font-medium text-destructive"
                >
                  Informe entre 1 e 32 vagas (ou deixe em branco para sem
                  limite).
                </p>
              ) : (
                <p
                  id="step4-training-slot-limit-hint"
                  className="text-[11px] text-muted-foreground"
                >
                  {config.trainingClubSlotLimit === null
                    ? "Sem limite fixo de jogadores treinando ao mesmo tempo."
                    : `Máximo de ${config.trainingClubSlotLimit} ${config.trainingClubSlotLimit === 1 ? "jogador" : "jogadores"} em treino simultâneo por clube.`}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
