"use client";

import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Bell,
  CalendarClock,
  Clock,
  Info,
  ShieldAlert,
  Trophy,
} from "lucide-react";
import { Label } from "@repo/ui/components/ui/label";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  EXPIRE_ACTION_LABELS,
  type DeadlineExpireAction,
  type OperationCompetitionContext,
  type OperationFinancesContext,
  type OperationsConfig,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";

interface DeadlinesWoSectionProps {
  config: OperationsConfig;
  competitions: readonly OperationCompetitionContext[];
  finances: OperationFinancesContext;
  validation: OperationsValidationSummary;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
}

const EXPIRE_ACTION_OPTIONS: ReadonlyArray<{
  value: DeadlineExpireAction;
  title: string;
  description: string;
}> = [
  {
    value: "notify_admin",
    title: "Avisar o admin",
    description:
      "Notifica a administração quando o prazo fecha sem registro para decisão manual.",
  },
  {
    value: "auto_wo",
    title: "W.O. duplo automático",
    description:
      "Com punição: 0 pts para ambos, conta +1 W.O. no limite e cobra multa dos dois (em mata-mata de copa, o admin decide).",
  },
  {
    value: "extend_once",
    title: "Prorrogar uma vez",
    description:
      "Estende o prazo automaticamente uma única vez. Se expirar de novo, avisa o admin.",
  },
  {
    value: "mark_not_played",
    title: "Não realizada",
    description:
      "Sem punição: 0 pts para ambos, sem contar W.O. nem cobrar multa (em mata-mata de copa, o admin decide).",
  },
];

function describeCompetitionCycle(comp: OperationCompetitionContext): string {
  const unit = comp.kind === "cup" ? "fase" : "rodada";
  switch (comp.roundDateModel) {
    case "fixed":
    case "recurrent":
      return `${comp.roundDurationDays} ${comp.roundDurationDays === 1 ? "dia" : "dias"}/${unit}`;
    case "manual":
      return `Manual por ${unit}`;
    case "none":
      return "Sem datas";
  }
}

export function DeadlinesWoSection({
  config,
  competitions,
  finances,
  validation,
  onUpdateConfig,
}: DeadlinesWoSectionProps) {
  const activeSymbol = finances.currencySymbol.trim() || "€";
  const isAdminOnly = config.registerMode === "admin";
  const isWoFineInvalid = config.woFineEnabled && config.woFineAmount <= 0;
  const warningExceedsRound =
    config.earlyWarningEnabled &&
    validation.shortestRoundDurationHours !== null &&
    config.earlyWarningHours >= validation.shortestRoundDurationHours;

  return (
    <SectionCard
      id="step4-deadlines-wo"
      title="2. Prazos e W.O."
      description="O prazo de registro acompanha a duração de cada rodada/fase definida no Passo 02. Defina aqui a política única de expiração, avisos, placar padrão, multa e limite de W.O."
      icon={<Clock className="w-4 h-4" />}
      accent="secondary"
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-secondary/10 text-secondary border border-secondary/25">
          {EXPIRE_ACTION_LABELS[config.expireAction]}
        </span>
      }
    >
      {/* Prazo herdado do calendário + Tolerância opcional */}
      <div className="flex flex-col gap-4 rounded-lg border border-border/60 bg-card/40 p-4">
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <CalendarClock
              className="w-3.5 h-3.5 text-secondary"
              aria-hidden="true"
            />
            Prazos Herdados do Calendário (Passo 02)
          </span>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Os técnicos têm até o encerramento de cada rodada/fase para jogar e
            registrar o placar. Se o jogo ocorreu e apenas um lado registrou sem
            contestação, o placar vale; se um adversário sumiu, o técnico pode
            solicitar W.O. unilateral (ou o admin aplica manualmente).
          </p>

          {competitions.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {competitions.map((comp) => (
                <span
                  key={comp.id}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-border/70 bg-background/70 px-2.5 py-1 text-[11px] tabular-nums"
                >
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: comp.color }}
                  />
                  <span className="font-heading font-bold text-foreground">
                    {comp.name}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {describeCompetitionCycle(comp)}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-border/40 flex flex-col gap-2 max-w-sm">
          <Label
            htmlFor="step4-post-round-grace"
            className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
          >
            Tolerância pós-rodada para subir o placar (opcional)
          </Label>
          <NumberStepper
            id="step4-post-round-grace"
            label="Horas de tolerância pós-rodada"
            value={config.postRoundGraceHours}
            onChange={(postRoundGraceHours) =>
              onUpdateConfig({ postRoundGraceHours })
            }
            min={0}
            max={72}
            suffix="h"
            tone="secondary"
            className="max-w-xs"
          />
          <p className="text-[11px] text-muted-foreground">
            {config.postRoundGraceHours === 0
              ? "Sem tolerância extra: o prazo encerra exatamente no fim da rodada/fase."
              : `Concede +${config.postRoundGraceHours}h após o fechamento da rodada/fase apenas para finalizar o registro.`}
          </p>
        </div>
      </div>

      {/* Ação ao expirar sem registro de ambos */}
      <div className="flex flex-col gap-3">
        <SelectableOptionGroup
          id="step4-expire-action-label"
          label="Ao Expirar (Quando Nenhum dos Dois Registra nem Solicita W.O.)"
          labelIcon={<AlertCircle className="w-3.5 h-3.5" />}
          accent="secondary"
          gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
        >
          {EXPIRE_ACTION_OPTIONS.map((option) => {
            const isLocked = option.value === "auto_wo" && isAdminOnly;
            const needsKeyboardFallback =
              isAdminOnly &&
              config.expireAction === "auto_wo" &&
              option.value === "notify_admin";

            return (
              <SelectableOptionCard
                key={option.value}
                compact
                accent="secondary"
                disabled={isLocked}
                focusable={needsKeyboardFallback}
                lockedHint={
                  isLocked ? "Indisponível com Só o admin" : undefined
                }
                selected={config.expireAction === option.value}
                onSelect={() => onUpdateConfig({ expireAction: option.value })}
                title={option.title}
                description={option.description}
              />
            );
          })}
        </SelectableOptionGroup>

        {isAdminOnly && config.expireAction === "auto_wo" && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/45 bg-destructive/10 px-3.5 py-2.5"
          >
            <AlertTriangle
              aria-hidden="true"
              className="size-4 text-destructive shrink-0 mt-0.5"
            />
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong className="text-destructive">
                W.O. duplo automático incompatível com Só o admin:
              </strong>{" "}
              selecione outra ação acima (ex.: Avisar o admin) para liberar o
              salvamento.
            </p>
          </div>
        )}

        {config.expireAction === "extend_once" && (
          <div className="pl-4 border-l-2 border-secondary/40 space-y-2.5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-col gap-2 max-w-xs">
              <Label
                htmlFor="step4-expire-extend-hours"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Horas da prorrogação única
              </Label>
              <NumberStepper
                id="step4-expire-extend-hours"
                label="Horas de prorrogação"
                value={config.expireExtendHours}
                onChange={(expireExtendHours) =>
                  onUpdateConfig({ expireExtendHours })
                }
                min={1}
                max={168}
                suffix="h"
                tone="secondary"
              />
            </div>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Info
                className="size-3.5 text-secondary shrink-0"
                aria-hidden="true"
              />
              Fallback pós-prorrogação: se continuar sem registro após{" "}
              <strong className="text-foreground">
                +{config.expireExtendHours}h
              </strong>
              , o sistema avisa o admin automaticamente.
            </p>
          </div>
        )}

        {(config.expireAction === "auto_wo" ||
          config.expireAction === "mark_not_played") && (
          <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex items-start gap-2.5 rounded-lg border border-secondary/30 bg-secondary/5 px-3.5 py-2.5">
              <Trophy
                className="size-4 text-secondary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-xs text-muted-foreground leading-relaxed">
                <strong className="text-foreground">
                  Ligas e fase de grupos:
                </strong>{" "}
                {config.expireAction === "auto_wo"
                  ? "W.O. duplo (0 pontos para ambos, somando W.O. e aplicando multa aos dois)."
                  : "0 pontos para ambos, sem somar W.O. no limite nem cobrar multa."}{" "}
                <strong className="text-foreground">
                  Mata-mata de copas:
                </strong>{" "}
                não soma zero — o admin decide qual clube avança na chave.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Aviso antes do prazo */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <ToggleSettingRow
          id="step4-early-warning-toggle"
          title="Aviso Antes do Prazo"
          description="Envia lembrete automático para ambos os técnicos quando a janela da rodada/fase estiver próxima de encerrar."
          icon={<Bell className="size-5" />}
          accent="secondary"
          checked={config.earlyWarningEnabled}
          onCheckedChange={(earlyWarningEnabled) =>
            onUpdateConfig({ earlyWarningEnabled })
          }
        />

        {config.earlyWarningEnabled && (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-2 max-w-sm motion-safe:animate-in motion-safe:fade-in duration-150">
            <Label
              htmlFor="step4-early-warning-hours"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Quantas horas antes do fechamento
            </Label>
            <NumberStepper
              id="step4-early-warning-hours"
              label="Horas antes do prazo para avisar"
              value={config.earlyWarningHours}
              onChange={(earlyWarningHours) =>
                onUpdateConfig({ earlyWarningHours })
              }
              min={1}
              max={168}
              suffix="h antes"
              tone={warningExceedsRound ? "quaternary" : "secondary"}
              describedBy={
                warningExceedsRound
                  ? "step4-early-warning-exceeds-round"
                  : undefined
              }
              className="max-w-xs"
            />
            {warningExceedsRound && validation.shortestRoundDurationHours && (
              <p
                id="step4-early-warning-exceeds-round"
                className="text-[11px] font-medium text-quaternary flex items-center gap-1.5"
              >
                <AlertTriangle
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                Maior ou igual à menor duração de rodada configurada (
                {validation.shortestRoundDurationHours}h).
              </p>
            )}
          </div>
        )}
      </div>

      {/* Placar padrão de W.O. + Multa + Limite */}
      <div
        id="step4-wo-fine"
        className="pt-4 border-t border-border/40 flex flex-col gap-4 scroll-mt-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-border/60 bg-card/40 p-4">
          <div className="space-y-1">
            <Label
              htmlFor="step4-wo-default-goals"
              className="text-xs font-heading font-bold uppercase tracking-wider text-foreground"
            >
              Placar Padrão de W.O.
            </Label>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-lg">
              Aplicado em W.O. unilateral (quando um técnico solicita W.O. por
              ausência sem contestação ou o admin aplica manualmente). Vitórias
              por W.O. não pagam bônus individuais de gol nem clean sheet do
              Passo 03.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <NumberStepper
              id="step4-wo-default-goals"
              label="Gols do vencedor no placar padrão de W.O."
              value={config.woDefaultWinnerGoals}
              onChange={(woDefaultWinnerGoals) =>
                onUpdateConfig({ woDefaultWinnerGoals })
              }
              min={1}
              max={10}
              tone="secondary"
              className="w-32"
            />
            <span className="font-heading font-black text-base tracking-wider px-3 py-2 rounded-md border border-secondary/35 bg-secondary/10 text-secondary tabular-nums">
              {config.woDefaultWinnerGoals} × 0
            </span>
          </div>
        </div>

        {/* Multa por W.O. */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step4-wo-fine-toggle"
            title="Multa por W.O."
            description="Debita uma multa financeira no caixa do clube infrator (lançamento de penalidade no ledger, válido para W.O. unilateral e W.O. duplo)."
            icon={<Banknote className="size-5" />}
            accent="secondary"
            checked={config.woFineEnabled}
            onCheckedChange={(woFineEnabled) =>
              onUpdateConfig({ woFineEnabled })
            }
          />

          {config.woFineEnabled && (
            <div className="pl-4 border-l-2 border-destructive/50 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step4-wo-fine-amount"
                  className="text-[10px] font-bold text-destructive uppercase tracking-widest"
                >
                  Valor da multa por W.O.
                </Label>
                <CurrencyAmountInput
                  id="step4-wo-fine-amount"
                  value={config.woFineAmount}
                  onChange={(woFineAmount) => onUpdateConfig({ woFineAmount })}
                  currencySymbol={activeSymbol}
                  prefixSign="-"
                  tone="destructive"
                  invalid={isWoFineInvalid}
                  describedBy={
                    isWoFineInvalid ? "step4-wo-fine-error" : undefined
                  }
                  compact
                />
                {isWoFineInvalid && (
                  <p
                    id="step4-wo-fine-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor positivo para a multa por W.O.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Limite de W.O.s na temporada */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step4-wo-limit-toggle"
            title="Limite de W.O.s na Temporada"
            description="Ao atingir o limite configurado, a administração recebe um alerta crítico para decidir se remove o técnico ou exclui o clube."
            icon={<ShieldAlert className="size-5" />}
            accent="secondary"
            checked={config.woSeasonLimitEnabled}
            onCheckedChange={(woSeasonLimitEnabled) =>
              onUpdateConfig({ woSeasonLimitEnabled })
            }
          />

          {config.woSeasonLimitEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-2 max-w-sm motion-safe:animate-in motion-safe:fade-in duration-150">
              <Label
                htmlFor="step4-wo-limit-count"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Quantidade de W.O.s para acionar decisão do admin
              </Label>
              <NumberStepper
                id="step4-wo-limit-count"
                label="Limite de W.O.s na temporada"
                value={config.woSeasonLimitCount}
                onChange={(woSeasonLimitCount) =>
                  onUpdateConfig({ woSeasonLimitCount })
                }
                min={1}
                max={20}
                suffix={config.woSeasonLimitCount === 1 ? "W.O." : "W.O.s"}
                tone="secondary"
                className="max-w-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Ação ao atingir{" "}
                <strong className="text-foreground">
                  {config.woSeasonLimitCount}{" "}
                  {config.woSeasonLimitCount === 1 ? "W.O." : "W.O.s"}
                </strong>
                : notifica o admin para decidir se remove o clube/técnico (sem
                expulsão automática).
              </p>
            </div>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
