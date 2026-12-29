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
  X,
} from "lucide-react";
import {
  MAX_EARLY_WARNING_HOURS,
  MAX_EXPIRE_EXTEND_HOURS,
  MAX_POST_ROUND_GRACE_HOURS,
  MAX_WO_SEASON_LIMIT,
  MAX_WO_WINNER_GOALS,
  MIN_EARLY_WARNING_HOURS,
  MIN_EXPIRE_EXTEND_HOURS,
  MIN_POST_ROUND_GRACE_HOURS,
  MIN_WO_SEASON_LIMIT,
  MIN_WO_WINNER_GOALS,
} from "@repo/contracts";
import { Label } from "@repo/ui/components/ui/label";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import { formatWeekdaysShort } from "../../competitions/_components/schedule-utils";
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
  autoExpireAdjustedNote: string | null;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
  onDismissAutoExpireNote: () => void;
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
      "Notifica dono e administradores em /matches quando o prazo fecha sem registro para decisão manual.",
  },
  {
    value: "auto_wo",
    title: "W.O. duplo automático",
    description:
      "Com punição: 0 pts para ambos, soma +1 W.O. e cobra multa dos dois (em fases eliminatórias, o admin decide).",
  },
  {
    value: "extend_once",
    title: "Prorrogar uma vez",
    description:
      "Prorroga uma única vez após a tolerância (sem empurrar rodadas futuras). Se expirar de novo, avisa o admin.",
  },
  {
    value: "mark_not_played",
    title: "Não realizada",
    description:
      "Sem punição: 0 pts para ambos, sem somar W.O. nem cobrar multa (em fases eliminatórias, o admin decide).",
  },
];

function describeCompetitionCycle(comp: OperationCompetitionContext): string {
  const unit = comp.kind === "cup" ? "fase" : "rodada";
  switch (comp.roundDateModel) {
    case "fixed":
      return `${comp.roundDurationDays} ${comp.roundDurationDays === 1 ? "dia" : "dias"}/${unit}`;
    case "recurrent":
      return `Semanal (${formatWeekdaysShort(comp.roundOpeningWeekdays)})`;
    case "manual":
      return `Manual por ${unit}`;
    case "none":
      return "Sem datas fixas";
  }
}

export function DeadlinesWoSection({
  config,
  competitions,
  finances,
  validation,
  autoExpireAdjustedNote,
  onUpdateConfig,
  onDismissAutoExpireNote,
}: DeadlinesWoSectionProps) {
  const activeSymbol = finances.currencySymbol.trim() || "€";
  const isAdminOnly = config.registerMode === "admin";
  const isAdminPunitiveConflict =
    isAdminOnly &&
    (config.expireAction === "auto_wo" ||
      config.expireAction === "mark_not_played");
  const isWoFineInvalid = config.woFineEnabled && config.woFineAmount <= 0;
  const warningExceedsRound =
    config.earlyWarningEnabled &&
    !validation.allCompetitionsWithoutDates &&
    validation.shortestRoundDurationHours !== null &&
    config.earlyWarningHours >= validation.shortestRoundDurationHours;

  return (
    <SectionCard
      id="step4-deadlines-wo"
      title="2. Prazos e W.O."
      description="O prazo de registro acompanha o calendário definido no Passo 02. Defina aqui a linha do tempo de tolerância, expiração, avisos, placar padrão, multa e limite de W.O."
      icon={<Clock className="w-4 h-4" />}
      accent="secondary"
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-secondary/10 text-secondary border border-secondary/25">
          {validation.allCompetitionsWithoutDates
            ? "Sem Datas Fixas"
            : EXPIRE_ACTION_LABELS[config.expireAction]}
        </span>
      }
    >
      <div role="status" aria-live="polite" aria-atomic="true">
        {autoExpireAdjustedNote && (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-secondary/35 bg-secondary/5 px-3.5 py-2.5">
            <div className="flex items-start gap-2.5">
              <Info
                aria-hidden="true"
                className="size-4 text-secondary shrink-0 mt-0.5"
              />
              <p className="text-xs text-foreground/90 leading-relaxed">
                {autoExpireAdjustedNote}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissAutoExpireNote}
              aria-label="Fechar aviso"
              className="size-7 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Prazo herdado do calendário + Tolerância */}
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
            {isAdminOnly
              ? "Os jogos seguem o cronograma de cada rodada/fase do Passo 02. Como apenas dono e administradores lançam resultados, não há pedido de W.O. unilateral por técnicos — pendências são decididas pelo admin em /matches."
              : "Os técnicos têm até o encerramento de cada rodada/fase para jogar e enviar a súmula. Se uma súmula já foi enviada antes do fechamento, ela não sofre expiração automática; em caso de ausência do rival, o técnico pode solicitar W.O. unilateral (sujeito a confirmação/contestação)."}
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

          {validation.competitionsWithManualDates.length > 0 && (
            <p className="text-[11px] text-muted-foreground flex items-start gap-1.5 pt-1">
              <Info
                className="size-3.5 text-secondary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Em competições com{" "}
                <strong className="text-foreground">calendário manual</strong>,
                rodadas abertas sem data de fim não expiram automaticamente até
                que o admin defina um prazo de encerramento em /matches.
              </span>
            </p>
          )}
        </div>

        {/* Se TODAS as competições forem "none", recolhe/desabilita expiração e exibe aviso claro (A07-09) */}
        {validation.allCompetitionsWithoutDates ? (
          <div className="pt-3 border-t border-border/40 flex items-start gap-2.5 rounded-lg border border-secondary/30 bg-secondary/5 px-3.5 py-3">
            <Info
              aria-hidden="true"
              className="size-4 text-secondary shrink-0 mt-0.5"
            />
            <div className="space-y-1">
              <p className="font-heading text-xs font-bold uppercase tracking-wider text-secondary">
                Expiração Automática e Aviso Prévio Inativos (Sem Datas Fixas)
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Todas as competições do Passo 02 operam no modo{" "}
                <strong className="text-foreground">Sem Datas</strong>. Os
                controles de tolerância pós-rodada, expiração e lembrete prévio
                ficam pausados; as regras de{" "}
                <strong className="text-foreground">W.O. manual</strong> abaixo
                continuam plenamente ativas.
              </p>
            </div>
          </div>
        ) : (
          <div
            id="step4-grace-hours"
            className="pt-3 border-t border-border/40 flex flex-col gap-2 max-w-md scroll-mt-4"
          >
            <Label
              htmlFor="step4-post-round-grace"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Tolerância pós-rodada para finalizar envio (0–24h)
            </Label>
            <NumberStepper
              id="step4-post-round-grace"
              label="Horas de tolerância pós-rodada"
              value={config.postRoundGraceHours}
              onChange={(postRoundGraceHours) =>
                onUpdateConfig({ postRoundGraceHours })
              }
              min={MIN_POST_ROUND_GRACE_HOURS}
              max={MAX_POST_ROUND_GRACE_HOURS}
              suffix="h"
              tone="secondary"
              className="max-w-xs"
            />
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {config.postRoundGraceHours === 0
                ? "Linha do tempo: fechamento oficial da rodada avalia a expiração imediatamente (sem empurrar rodadas futuras)."
                : `Linha do tempo: fechamento oficial → +${config.postRoundGraceHours}h de tolerância → avalia expiração (sem nunca alterar datas das rodadas seguintes).`}
            </p>
          </div>
        )}
      </div>

      {/* Ação ao expirar e Aviso Prévio (ocultos quando 100% das competições são "none" — A07-09) */}
      {!validation.allCompetitionsWithoutDates && (
        <>
          <div className="flex flex-col gap-3">
            <SelectableOptionGroup
              id="step4-expire-action-label"
              label="Ao Expirar (Quando Nenhum dos Dois Registra nem Solicita W.O.)"
              labelIcon={<AlertCircle className="w-3.5 h-3.5" />}
              accent="secondary"
              gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
            >
              {EXPIRE_ACTION_OPTIONS.map((option) => {
                const isLocked =
                  isAdminOnly &&
                  (option.value === "auto_wo" ||
                    option.value === "mark_not_played");
                const needsKeyboardFallback =
                  isAdminPunitiveConflict && option.value === "notify_admin";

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
                    onSelect={() =>
                      onUpdateConfig({ expireAction: option.value })
                    }
                    title={option.title}
                    description={option.description}
                  />
                );
              })}
            </SelectableOptionGroup>

            {isAdminPunitiveConflict && (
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
                    Ação incompatível com Só o admin:
                  </strong>{" "}
                  selecione <strong className="text-foreground">Avisar o admin</strong>{" "}
                  ou <strong className="text-foreground">Prorrogar uma vez</strong>{" "}
                  para não prejudicar clubes por atraso administrativo.
                </p>
              </div>
            )}

            {config.expireAction === "extend_once" && (
              <div
                id="step4-expire-extend"
                className="pl-4 border-l-2 border-secondary/40 space-y-2.5 scroll-mt-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150"
              >
                <div className="flex flex-col gap-2 max-w-xs">
                  <Label
                    htmlFor="step4-expire-extend-hours"
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Horas da prorrogação única (1–72h)
                  </Label>
                  <NumberStepper
                    id="step4-expire-extend-hours"
                    label="Horas de prorrogação"
                    value={config.expireExtendHours}
                    onChange={(expireExtendHours) =>
                      onUpdateConfig({ expireExtendHours })
                    }
                    min={MIN_EXPIRE_EXTEND_HOURS}
                    max={MAX_EXPIRE_EXTEND_HOURS}
                    suffix="h"
                    tone="secondary"
                  />
                </div>
                <p className="text-xs text-muted-foreground flex items-start gap-1.5 leading-relaxed">
                  <Info
                    className="size-3.5 text-secondary shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Aplica{" "}
                    <strong className="text-foreground">
                      +{config.expireExtendHours}h
                    </strong>{" "}
                    uma única vez após a tolerância (sem segunda tolerância e
                    sem atrasar rodadas futuras). Vencendo ainda sem registro,
                    notifica dono/admin em /matches.
                  </span>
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
                      Fases de mata-mata (copas e Mata-Mata Final de ligas):
                    </strong>{" "}
                    nunca soma zero nem sorteia — o dono ou admin decide quem
                    avança.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Aviso antes do prazo */}
          <div
            id="step4-early-warning"
            className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
          >
            <ToggleSettingRow
              id="step4-early-warning-toggle"
              title="Aviso Antes do Prazo"
              description="Envia lembrete automático antes do fechamento oficial da rodada/fase para ambos os técnicos."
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
                  min={MIN_EARLY_WARNING_HOURS}
                  max={MAX_EARLY_WARNING_HOURS}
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
                    Maior ou igual ao menor ciclo de rodada configurado (
                    {validation.shortestRoundDurationHours}h).
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Placar padrão de W.O. + Multa + Limite (alvos de foco separados — A07-14) */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-4">
        <div
          id="step4-wo-score"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-border/60 bg-card/40 p-4 scroll-mt-4"
        >
          <div className="space-y-1">
            <Label
              htmlFor="step4-wo-default-goals"
              className="text-xs font-heading font-bold uppercase tracking-wider text-foreground"
            >
              Placar Padrão de W.O.
            </Label>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-lg">
              Aplicado em W.O. unilateral: o vencedor recebe pontos, saldo e
              bônus de vitória (se ativo no Passo 03), sem gols individuais nem
              clean sheet. Jogos por W.O. não contam para Luva de Ouro nem
              estatísticas individuais.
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
              min={MIN_WO_WINNER_GOALS}
              max={MAX_WO_WINNER_GOALS}
              tone="secondary"
              className="w-32"
            />
            <span className="font-heading font-black text-base tracking-wider px-3 py-2 rounded-md border border-secondary/35 bg-secondary/10 text-secondary tabular-nums">
              {config.woDefaultWinnerGoals} × 0
            </span>
          </div>
        </div>

        {/* Multa por W.O. */}
        <div id="step4-wo-fine" className="flex flex-col gap-2.5 scroll-mt-4">
          <ToggleSettingRow
            id="step4-wo-fine-toggle"
            title="Multa por W.O."
            description="Débito compulsório no caixa do clube infrator (categoria 'fine' no ledger, incide mesmo com saldo negativo bloqueado e sem acumular penalidade por derrota)."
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
        <div id="step4-wo-limit" className="flex flex-col gap-2.5 scroll-mt-4">
          <ToggleSettingRow
            id="step4-wo-limit-toggle"
            title="Limite de W.O.s na Temporada"
            description="Ao atingir o limite configurado, a administração recebe alerta crítico para decidir se remove o técnico ou exclui o clube (sem expulsão automática)."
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
                min={MIN_WO_SEASON_LIMIT}
                max={MAX_WO_SEASON_LIMIT}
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
                : notifica dono/admin para decisão manual.
              </p>
            </div>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
