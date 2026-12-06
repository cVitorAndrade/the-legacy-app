"use client";

import {
  ArrowLeftRight,
  Bot,
  Clock,
  Coins,
  Moon,
  Shuffle,
  SkipForward,
  Timer,
} from "lucide-react";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  MAX_PICK_TIMER_SECONDS,
  MIN_PICK_TIMER_SECONDS,
  type DraftConfig,
  type DraftTimeoutPolicy,
} from "./draft-types";

interface DraftTurnRulesSectionProps {
  config: DraftConfig;
  onUpdateConfig: (patch: Partial<DraftConfig>) => void;
}

const TIMEOUT_OPTIONS: ReadonlyArray<{
  value: DraftTimeoutPolicy;
  title: string;
  description: string;
}> = [
  {
    value: "auto_pick_best_fit",
    title: "Auto-pick Inteligente",
    description:
      "Seleciona automaticamente o maior OVR disponível que respeita as cotas pendentes do clube.",
  },
  {
    value: "auto_pick_random_fit",
    title: "Auto-pick Aleatório",
    description:
      "Sorteia um atleta válido dentre os elegíveis para manter o andamento da sala.",
  },
  {
    value: "skip_turn",
    title: "Pular Turno (com Auto-pick)",
    description:
      "Na sala ao vivo, aplica auto-pick de segurança para impedir que qualquer clube termine com posições vazias.",
  },
];

export function DraftTurnRulesSection({
  config,
  onUpdateConfig,
}: DraftTurnRulesSectionProps) {
  if (config.draftMode === "balanced_auto") {
    return null;
  }

  const isAuctionMode = config.draftMode === "opening_auction";

  return (
    <SectionCard
      id="step5-turn-rules"
      headingLevel="h2"
      title={
        isAuctionMode
          ? "3. Regras de Lote & Relógio do Leilão de Abertura"
          : "3. Regras de Turno & Relógio do Draft"
      }
      description="O servidor controla o relógio autoritativo de cada turno e aplica a ação de contingência caso o tempo expire."
      icon={<Timer className="size-4" />}
      accent="secondary"
      badge={
        <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
          Modo Ao Vivo
        </span>
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/40 px-4 py-3">
        <div className="space-y-0.5">
          <label
            htmlFor="draft-pick-timer-seconds"
            className="font-heading text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5"
          >
            <Clock className="size-3.5 text-secondary" aria-hidden="true" />
            {isAuctionMode
              ? "Tempo base por lote de abertura"
              : "Tempo limite por escolha (pick)"}
          </label>
          <p
            id="draft-pick-timer-seconds-desc"
            className="font-sans text-xs tabular-nums text-muted-foreground"
          >
            Cronômetro controlado pelo servidor ({MIN_PICK_TIMER_SECONDS}s a{" "}
            {MAX_PICK_TIMER_SECONDS}s).
          </p>
        </div>

        <NumberStepper
          id="draft-pick-timer-seconds"
          describedBy="draft-pick-timer-seconds-desc"
          value={config.pickTimerSeconds}
          onChange={(value) => onUpdateConfig({ pickTimerSeconds: value })}
          min={MIN_PICK_TIMER_SECONDS}
          max={MAX_PICK_TIMER_SECONDS}
          step={15}
          suffix="s"
          tone="secondary"
          label={
            isAuctionMode
              ? "Tempo base por lote de abertura em segundos"
              : "Tempo limite por escolha em segundos"
          }
        />
      </div>

      <SelectableOptionGroup
        id="draft-timeout-policy-group"
        label="Ação ao Esgotar o Tempo"
        accent="secondary"
        gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
      >
        {TIMEOUT_OPTIONS.map((option) => (
          <SelectableOptionCard
            key={option.value}
            selected={config.timeoutPolicy === option.value}
            onSelect={() => onUpdateConfig({ timeoutPolicy: option.value })}
            title={option.title}
            description={option.description}
            compact
            accent="secondary"
            icon={
              option.value === "auto_pick_best_fit" ? (
                <Bot className="size-4" aria-hidden="true" />
              ) : option.value === "auto_pick_random_fit" ? (
                <Shuffle className="size-4" aria-hidden="true" />
              ) : (
                <SkipForward className="size-4" aria-hidden="true" />
              )
            }
          />
        ))}
      </SelectableOptionGroup>

      <div className="space-y-3 pt-2 border-t border-border/40">
        <ToggleSettingRow
          id="draft-pause-outside-hours"
          title="Pausar relógio durante a madrugada"
          description="Congela a contagem entre 00h e 08h (BRT) para evitar auto-picks injustos em ligas assíncronas."
          icon={<Moon className="size-4" />}
          checked={config.pauseTimerOutsideHours}
          onCheckedChange={(checked) =>
            onUpdateConfig({ pauseTimerOutsideHours: checked })
          }
          accent="secondary"
        />

        {isAuctionMode ? (
          <ToggleSettingRow
            id="draft-opening-bid-ovr"
            title="Lance inicial guiado pelo valor de referência por OVR"
            description="Usa a tabela de referência por OVR do Passo 03 como piso inicial de cada atleta no leilão de abertura."
            icon={<Coins className="size-4" />}
            checked={config.openingBidByOvrReference}
            onCheckedChange={(checked) =>
              onUpdateConfig({ openingBidByOvrReference: checked })
            }
            accent="secondary"
          />
        ) : (
          <ToggleSettingRow
            id="draft-allow-pick-trading"
            title="Permitir troca de posições de escolha (Pick Trading)"
            description="Autoriza técnicos a negociarem a ordem dos picks entre rodadas antes do início da sala."
            icon={<ArrowLeftRight className="size-4" />}
            checked={config.allowPickTrading}
            onCheckedChange={(checked) =>
              onUpdateConfig({ allowPickTrading: checked })
            }
            accent="secondary"
          />
        )}
      </div>
    </SectionCard>
  );
}
