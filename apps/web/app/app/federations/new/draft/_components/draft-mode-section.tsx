"use client";

import {
  CalendarClock,
  Dices,
  Gavel,
  Layers,
  ListOrdered,
  Radio,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  MAX_POST_DEPLOY_REROLLS,
  MIN_POST_DEPLOY_REROLLS,
  type DraftConfig,
  type DraftExecutionTiming,
  type DraftMode,
} from "./draft-types";

interface DraftModeSectionProps {
  config: DraftConfig;
  onUpdateConfig: (patch: Partial<DraftConfig>) => void;
}

const DRAFT_MODE_OPTIONS: ReadonlyArray<{
  value: DraftMode;
  title: string;
  description: string;
  footerLabel: string;
  footerBadge: string;
  badgeLabel?: string;
}> = [
  {
    value: "balanced_auto",
    title: "Sorteio Automático Balanceado",
    description:
      "Algoritmo determinístico distribui os elencos cumprindo cotas de posição, faixas de Overall e pré-alocações com menor desvio de força.",
    footerLabel: "Execução",
    footerBadge: "Pré ou Pós-deploy",
    badgeLabel: "Recomendado",
  },
  {
    value: "snake",
    title: "Draft Snake (Serpentina)",
    description:
      "Técnicos escolhem um jogador por turno; a ordem inverte a cada rodada (1→N, N→1) respeitando as cotas do Passo 01.",
    footerLabel: "Dinâmica",
    footerBadge: "Ao Vivo • Turnos",
  },
  {
    value: "position_snake",
    title: "Snake por Setor Posicional",
    description:
      "Serpentina dividida em blocos táticos (Goleiros → Defensores → Meio-campistas → Atacantes) para evitar corrida por posição.",
    footerLabel: "Dinâmica",
    footerBadge: "Ao Vivo • Setores",
  },
  {
    value: "opening_auction",
    title: "Leilão de Abertura",
    description:
      "Os elencos iniciais são disputados em lotes ao vivo usando o orçamento inicial do Passo 03 até preencher todas as vagas.",
    footerLabel: "Dinâmica",
    footerBadge: "Ao Vivo • Lances",
  },
];

function renderModeIcon(mode: DraftMode) {
  switch (mode) {
    case "balanced_auto":
      return <Dices className="size-5" aria-hidden="true" />;
    case "snake":
      return <ListOrdered className="size-5" aria-hidden="true" />;
    case "position_snake":
      return <Layers className="size-5" aria-hidden="true" />;
    case "opening_auction":
      return <Gavel className="size-5" aria-hidden="true" />;
  }
}

export function DraftModeSection({
  config,
  onUpdateConfig,
}: DraftModeSectionProps) {
  const isBalancedAuto = config.draftMode === "balanced_auto";

  const executionOptions: ReadonlyArray<{
    value: DraftExecutionTiming;
    title: string;
    description: string;
    footerLabel: string;
    footerBadge: string;
    disabled?: boolean;
    lockedHint?: string;
  }> = [
    {
      value: "pre_deploy",
      title: "Sortear Agora (Pré-Deploy)",
      description:
        "Execute o sorteio nesta tela, compare elencos, re-sorteie quantas vezes precisar e trave a seed antes de publicar a federação.",
      footerLabel: "Auditoria",
      footerBadge: "Elencos já visíveis",
      disabled: !isBalancedAuto,
      lockedHint: !isBalancedAuto
        ? "Disponível apenas no Sorteio Automático Balanceado"
        : undefined,
    },
    {
      value: "post_deploy",
      title: "Sortear Pós-Deploy / Ao Vivo",
      description:
        "Publica a federação com as regras congeladas e dispara o sorteio oficial no servidor quando os técnicos estiverem prontos.",
      footerLabel: "Auditoria",
      footerBadge: "Simulação dryRun ativa",
    },
  ];

  return (
    <SectionCard
      id="step5-mode-execution"
      headingLevel="h2"
      title="1. Modo do Draft & Momento do Sorteio"
      description="Escolha como os atletas selecionados no Passo 01 serão distribuídos entre os clubes e quando o sorteio oficial será executado."
      icon={<Sparkles className="size-4" />}
      accent="primary"
    >
      <SelectableOptionGroup
        id="draft-mode-group"
        label="Modelo de Distribuição dos Elencos"
        gridClassName="grid-cols-1 md:grid-cols-2 gap-3.5"
      >
        {DRAFT_MODE_OPTIONS.map((option) => (
          <SelectableOptionCard
            key={option.value}
            selected={config.draftMode === option.value}
            onSelect={() => onUpdateConfig({ draftMode: option.value })}
            title={option.title}
            description={option.description}
            icon={renderModeIcon(option.value)}
            badge={
              option.badgeLabel ? (
                <span className="rounded-sm border border-primary/35 bg-primary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                  {option.badgeLabel}
                </span>
              ) : undefined
            }
            footerLabel={option.footerLabel}
            footerBadge={option.footerBadge}
          />
        ))}
      </SelectableOptionGroup>

      <div className="pt-2 border-t border-border/40 space-y-4">
        <SelectableOptionGroup
          id="draft-execution-timing-group"
          label="Quando Executar o Sorteio Oficial"
          accent="secondary"
          gridClassName="grid-cols-1 md:grid-cols-2 gap-3.5"
        >
          {executionOptions.map((option) => (
            <SelectableOptionCard
              key={option.value}
              selected={config.executionTiming === option.value}
              onSelect={() => onUpdateConfig({ executionTiming: option.value })}
              title={option.title}
              description={option.description}
              disabled={option.disabled}
              focusable={option.value === "post_deploy" && !isBalancedAuto}
              lockedHint={option.lockedHint}
              accent="secondary"
              icon={
                option.value === "pre_deploy" ? (
                  <CalendarClock className="size-5" aria-hidden="true" />
                ) : (
                  <Radio className="size-5" aria-hidden="true" />
                )
              }
              footerLabel={option.footerLabel}
              footerBadge={option.footerBadge}
            />
          ))}
        </SelectableOptionGroup>

        {isBalancedAuto && config.executionTiming === "post_deploy" && (
          <div className="space-y-3 rounded-lg border border-border/50 bg-card/30 p-4">
            <ToggleSettingRow
              id="draft-allow-post-deploy-reroll"
              title="Permitir re-sorteio pela comissão pós-deploy"
              description="Autoriza o organizador a gerar uma nova seed auditada antes de iniciar a 1ª rodada caso a liga deseje refazer o sorteio ao vivo."
              icon={<RefreshCw className="size-4" />}
              checked={config.allowPostDeployReroll}
              onCheckedChange={(checked) =>
                onUpdateConfig({ allowPostDeployReroll: checked })
              }
              accent="secondary"
            />

            {config.allowPostDeployReroll && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border border-border/50 bg-background/50 px-4 py-3">
                <div className="space-y-0.5">
                  <label
                    htmlFor="draft-max-post-deploy-rerolls"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-foreground"
                  >
                    Limite de re-sorteios pós-deploy
                  </label>
                  <p
                    id="draft-max-post-deploy-rerolls-desc"
                    className="font-sans text-xs text-muted-foreground"
                  >
                    Cada re-sorteio gera uma nova seed e registra entrada no log
                    de auditoria da federação.
                  </p>
                </div>

                <NumberStepper
                  id="draft-max-post-deploy-rerolls"
                  describedBy="draft-max-post-deploy-rerolls-desc"
                  value={config.maxPostDeployRerolls}
                  onChange={(value) =>
                    onUpdateConfig({ maxPostDeployRerolls: value })
                  }
                  min={MIN_POST_DEPLOY_REROLLS}
                  max={MAX_POST_DEPLOY_REROLLS}
                  step={1}
                  suffix="x"
                  tone="secondary"
                  label="Limite de re-sorteios pós-deploy"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}
