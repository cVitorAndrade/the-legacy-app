"use client";

import {
  AlertTriangle,
  ArrowDownUp,
  CalendarRange,
  Gavel,
  Handshake,
  Lock,
  Plus,
  Siren,
  Trash2,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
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
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  WINDOW_BOUNDARY_LABELS,
  WINDOW_REGIME_LABELS,
  type OperationCompetitionContext,
  type OperationsConfig,
  type TransferWindowItem,
  type TransferWindowRegime,
  type WindowBoundaryType,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";

interface TransferWindowsSectionProps {
  config: OperationsConfig;
  competitions: readonly OperationCompetitionContext[];
  validation: OperationsValidationSummary;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
  onAddWindow: () => void;
  onUpdateWindow: (
    windowId: string,
    patch: Partial<Omit<TransferWindowItem, "id">>,
  ) => void;
  onRemoveWindow: (windowId: string) => void;
}

const REGIME_OPTIONS: ReadonlyArray<{
  value: TransferWindowRegime;
  title: string;
  description: string;
}> = [
  {
    value: "always_open",
    title: "Sempre aberto",
    description:
      "Negociações e leilões ficam liberados continuamente durante toda a temporada.",
  },
  {
    value: "fixed_windows",
    title: "Janelas fixas",
    description:
      "O mercado abre apenas nos períodos cadastrados por data, rodada ou comando manual.",
  },
  {
    value: "closed",
    title: "Fechado",
    description:
      "Trava todo o mercado durante a temporada (propostas, leilões, empréstimos e cláusulas).",
  },
];

const BOUNDARY_TYPES: readonly WindowBoundaryType[] = [
  "date",
  "competition_round",
  "manual",
];

interface WindowBoundaryControlProps {
  idPrefix: string;
  label: string;
  windowLabel: string;
  boundaryType: WindowBoundaryType;
  dateTime: string;
  competitionId: string;
  round: number;
  competitions: readonly OperationCompetitionContext[];
  invalid?: boolean;
  warning?: boolean;
  describedBy?: string;
  onTypeChange: (nextType: WindowBoundaryType) => void;
  onDateTimeChange: (value: string) => void;
  onCompetitionChange: (competitionId: string) => void;
  onRoundChange: (round: number) => void;
}

function WindowBoundaryControl({
  idPrefix,
  label,
  windowLabel,
  boundaryType,
  dateTime,
  competitionId,
  round,
  competitions,
  invalid = false,
  warning = false,
  describedBy,
  onTypeChange,
  onDateTimeChange,
  onCompetitionChange,
  onRoundChange,
}: WindowBoundaryControlProps) {
  const lowerLabel = label.toLowerCase();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          {label}
        </span>
        <div
          role="group"
          aria-label={`Tipo de ${lowerLabel} — ${windowLabel}`}
          className="inline-flex items-center gap-0.5 rounded-md border border-border/70 bg-background/80 p-0.5"
        >
          {BOUNDARY_TYPES.map((type) => {
            const active = boundaryType === type;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={active}
                onClick={() => onTypeChange(type)}
                className={cn(
                  "min-h-7 rounded-sm px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-primary/15 text-primary border border-primary/35"
                    : "text-muted-foreground hover:text-foreground border border-transparent",
                )}
              >
                {WINDOW_BOUNDARY_LABELS[type]}
              </button>
            );
          })}
        </div>
      </div>

      {boundaryType === "date" && (
        <Input
          id={`${idPrefix}-date`}
          type="datetime-local"
          aria-label={`Data e hora de ${lowerLabel} — ${windowLabel}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          value={dateTime}
          onChange={(e) => onDateTimeChange(e.target.value)}
          className={cn(
            "h-9 bg-background font-mono text-xs scheme-dark",
            invalid && "border-destructive focus-visible:ring-destructive",
          )}
        />
      )}

      {boundaryType === "competition_round" && (
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_172px] gap-2">
          <Select value={competitionId} onValueChange={onCompetitionChange}>
            <SelectTrigger
              id={`${idPrefix}-comp`}
              aria-label={`Competição de ${lowerLabel} — ${windowLabel}`}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              className={cn(
                "h-9 bg-background border-border text-xs text-foreground",
                invalid && "border-destructive focus-visible:ring-destructive",
              )}
            >
              <SelectValue placeholder="Competição..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Selecionar competição...</SelectItem>
              {competitions.map((comp) => (
                <SelectItem key={comp.id} value={comp.id}>
                  {comp.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="min-w-0">
            <Label htmlFor={`${idPrefix}-round`} className="sr-only">
              Rodada de {lowerLabel} — {windowLabel}
            </Label>
            <NumberStepper
              id={`${idPrefix}-round`}
              label={`Rodada de ${lowerLabel} — ${windowLabel}`}
              value={round}
              onChange={onRoundChange}
              min={1}
              max={62}
              suffix="rod."
              tone={
                invalid ? "tertiary" : warning ? "quaternary" : "primary"
              }
              describedBy={describedBy}
              className="h-9"
            />
          </div>
        </div>
      )}

      {boundaryType === "manual" && (
        <div className="flex items-center h-9 rounded-md border border-dashed border-border/70 bg-background/40 px-3 text-xs text-muted-foreground">
          Admin aciona manualmente
        </div>
      )}
    </div>
  );
}

export function TransferWindowsSection({
  config,
  competitions,
  validation,
  onUpdateConfig,
  onAddWindow,
  onUpdateWindow,
  onRemoveWindow,
}: TransferWindowsSectionProps) {
  const isFixed = config.windowRegime === "fixed_windows";
  const isClosed = config.windowRegime === "closed";
  const scopeEmpty =
    isFixed &&
    !config.windowAppliesToDirectProposals &&
    !config.windowAppliesToAuctions;
  const bothLimitsZero =
    isFixed &&
    config.windowTransferLimitsEnabled &&
    config.maxIncomingPerWindow <= 0 &&
    config.maxOutgoingPerWindow <= 0;

  return (
    <SectionCard
      id="step4-transfer-windows"
      title="6. Janelas"
      description="Defina o regime de abertura do mercado, cadastre janelas fixas por data, rodada ou comando manual, escopo de aplicação, janela de emergência e limites por janela."
      icon={<CalendarRange className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 tabular-nums">
          {isFixed
            ? `${config.transferWindows.length} ${config.transferWindows.length === 1 ? "janela fixa" : "janelas fixas"}`
            : WINDOW_REGIME_LABELS[config.windowRegime]}
        </span>
      }
    >
      {/* Regime */}
      <SelectableOptionGroup
        id="step4-window-regime-label"
        label="Regime do Mercado"
        labelIcon={<CalendarRange className="w-3.5 h-3.5" />}
        gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
      >
        {REGIME_OPTIONS.map((option) => (
          <SelectableOptionCard
            key={option.value}
            compact
            selected={config.windowRegime === option.value}
            onSelect={() => onUpdateConfig({ windowRegime: option.value })}
            title={option.title}
            description={option.description}
          />
        ))}
      </SelectableOptionGroup>

      {/* Aviso quando Fechado */}
      {isClosed && (
        <div className="flex items-start gap-3 rounded-lg border border-quaternary/40 bg-quaternary/5 px-4 py-3 motion-safe:animate-in motion-safe:fade-in duration-150">
          <Lock
            aria-hidden="true"
            className="size-4 text-quaternary shrink-0 mt-0.5"
          />
          <div className="space-y-0.5">
            <p className="font-heading text-xs font-bold uppercase tracking-wider text-quaternary">
              Todo o Mercado Travado na Temporada
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Com o regime <strong className="text-foreground">Fechado</strong>,
              propostas diretas, leilões, empréstimos e cláusulas de rescisão
              ficam bloqueados para todos os clubes — salvo se o admin abrir uma
              janela de emergência abaixo.
            </p>
          </div>
        </div>
      )}

      {/* Bloco exclusivo de Janelas Fixas */}
      {isFixed && (
        <div className="pt-4 border-t border-border/40 flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in duration-150">
          {/* Tabela / lista de janelas fixas */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Janelas Fixas da Temporada
                </span>
                <p className="text-xs text-muted-foreground">
                  Defina abertura e fechamento por data, rodada de uma
                  competição do Passo 02 ou manualmente pelo admin.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={onAddWindow}
                className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Adicionar janela
              </Button>
            </div>

            {config.transferWindows.length === 0 ? (
              <div
                role="alert"
                className="rounded-lg border border-dashed border-destructive/50 bg-destructive/5 p-5 text-center space-y-2"
              >
                <p className="text-xs font-medium text-destructive">
                  Nenhuma janela fixa cadastrada. Adicione ao menos uma janela
                  ou altere o regime acima.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={onAddWindow}
                  className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Criar primeira janela
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {config.transferWindows.map((win, index) => {
                  const rowIssues = validation.windowRowIssues[win.id] ?? [];
                  const rowWarnings =
                    validation.windowRowWarnings[win.id] ?? [];
                  const hasError = rowIssues.length > 0;
                  const hasWarning = !hasError && rowWarnings.length > 0;
                  const defaultCompId = competitions[0]?.id ?? "none";
                  const windowLabel =
                    win.name.trim() || `Janela ${index + 1}`;
                  const errorMsgId = hasError
                    ? `step4-window-error-${win.id}`
                    : undefined;
                  const warningMsgId = hasWarning
                    ? `step4-window-warning-${win.id}`
                    : undefined;
                  const describedBy = errorMsgId ?? warningMsgId;

                  return (
                    <div
                      key={win.id}
                      className={cn(
                        "rounded-lg border bg-card/50 p-4 flex flex-col gap-3.5 transition-colors",
                        hasError
                          ? "border-destructive/60"
                          : hasWarning
                            ? "border-quaternary/50"
                            : "border-border/60",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-muted text-muted-foreground shrink-0 tabular-nums">
                          #{index + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <Label
                            htmlFor={`step4-window-name-${win.id}`}
                            className="sr-only"
                          >
                            Nome da janela {index + 1}
                          </Label>
                          <Input
                            id={`step4-window-name-${win.id}`}
                            type="text"
                            value={win.name}
                            onChange={(e) =>
                              onUpdateWindow(win.id, { name: e.target.value })
                            }
                            placeholder="Ex.: Janela de Meio de Temporada"
                            aria-invalid={
                              win.name.trim().length < 2 || undefined
                            }
                            aria-describedby={
                              win.name.trim().length < 2
                                ? errorMsgId
                                : undefined
                            }
                            className={cn(
                              "h-9 bg-background font-heading font-bold text-sm",
                              win.name.trim().length < 2 &&
                                "border-destructive focus-visible:ring-destructive",
                            )}
                          />
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => onRemoveWindow(win.id)}
                          aria-label={`Remover janela ${windowLabel}`}
                          className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer shrink-0"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-border/40">
                        <WindowBoundaryControl
                          idPrefix={`step4-win-open-${win.id}`}
                          label="Abertura"
                          windowLabel={windowLabel}
                          boundaryType={win.openType}
                          dateTime={win.openDateTime}
                          competitionId={win.openCompetitionId}
                          round={win.openRound}
                          competitions={competitions}
                          invalid={hasError}
                          warning={hasWarning}
                          describedBy={describedBy}
                          onTypeChange={(openType) =>
                            onUpdateWindow(win.id, {
                              openType,
                              openCompetitionId:
                                openType === "competition_round" &&
                                win.openCompetitionId === "none"
                                  ? defaultCompId
                                  : win.openCompetitionId,
                            })
                          }
                          onDateTimeChange={(openDateTime) =>
                            onUpdateWindow(win.id, { openDateTime })
                          }
                          onCompetitionChange={(openCompetitionId) =>
                            onUpdateWindow(win.id, { openCompetitionId })
                          }
                          onRoundChange={(openRound) =>
                            onUpdateWindow(win.id, { openRound })
                          }
                        />

                        <WindowBoundaryControl
                          idPrefix={`step4-win-close-${win.id}`}
                          label="Fechamento"
                          windowLabel={windowLabel}
                          boundaryType={win.closeType}
                          dateTime={win.closeDateTime}
                          competitionId={win.closeCompetitionId}
                          round={win.closeRound}
                          competitions={competitions}
                          invalid={hasError}
                          warning={hasWarning}
                          describedBy={describedBy}
                          onTypeChange={(closeType) =>
                            onUpdateWindow(win.id, {
                              closeType,
                              closeCompetitionId:
                                closeType === "competition_round" &&
                                win.closeCompetitionId === "none"
                                  ? defaultCompId
                                  : win.closeCompetitionId,
                            })
                          }
                          onDateTimeChange={(closeDateTime) =>
                            onUpdateWindow(win.id, { closeDateTime })
                          }
                          onCompetitionChange={(closeCompetitionId) =>
                            onUpdateWindow(win.id, { closeCompetitionId })
                          }
                          onRoundChange={(closeRound) =>
                            onUpdateWindow(win.id, { closeRound })
                          }
                        />
                      </div>

                      {hasError && (
                        <div
                          id={errorMsgId}
                          aria-live="polite"
                          className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-medium text-destructive"
                        >
                          <AlertTriangle
                            className="size-3.5 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{rowIssues.join(" ")}</span>
                        </div>
                      )}

                      {hasWarning && (
                        <div
                          id={warningMsgId}
                          aria-live="polite"
                          className="flex items-start gap-2 rounded-md border border-quaternary/40 bg-quaternary/10 px-3 py-2 text-[11px] font-medium text-quaternary"
                        >
                          <AlertTriangle
                            className="size-3.5 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{rowWarnings.join(" ")}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* A janela vale para */}
          <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              A Janela Vale Para
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ToggleSettingRow
                id="step4-window-scope-proposals"
                title="Propostas entre Clubes"
                description="Controla propostas diretas, trocas, empréstimos e acionamento de cláusula de rescisão."
                icon={<Handshake className="size-5" />}
                checked={config.windowAppliesToDirectProposals}
                onCheckedChange={(windowAppliesToDirectProposals) =>
                  onUpdateConfig({ windowAppliesToDirectProposals })
                }
              />

              <ToggleSettingRow
                id="step4-window-scope-auctions"
                title="Leilões"
                description="Controla quando novos leilões podem ser abertos e disputados na federação."
                icon={<Gavel className="size-5" />}
                checked={config.windowAppliesToAuctions}
                onCheckedChange={(windowAppliesToAuctions) =>
                  onUpdateConfig({ windowAppliesToAuctions })
                }
              />
            </div>

            {scopeEmpty && (
              <p
                role="alert"
                className="text-[11px] font-medium text-destructive flex items-center gap-1.5"
              >
                <AlertTriangle
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                Selecione ao menos uma operação controlada pela janela.
              </p>
            )}
          </div>

          {/* Limite de entradas e saídas por janela */}
          <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
            <ToggleSettingRow
              id="step4-window-limits-toggle"
              title="Limite de Entradas e Saídas por Janela"
              description="Define quantos jogadores cada clube pode contratar (entradas) ou vender/liberar (saídas) em uma mesma janela."
              icon={<ArrowDownUp className="size-5" />}
              checked={config.windowTransferLimitsEnabled}
              onCheckedChange={(windowTransferLimitsEnabled) =>
                onUpdateConfig({ windowTransferLimitsEnabled })
              }
            />

            {config.windowTransferLimitsEnabled && (
              <div className="pl-4 border-l-2 border-primary/35 flex flex-col gap-3 motion-safe:animate-in motion-safe:fade-in duration-150">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="step4-max-incoming-window"
                      className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                    >
                      Máx. entradas por janela
                    </Label>
                    <NumberStepper
                      id="step4-max-incoming-window"
                      label="Máximo de entradas por janela"
                      value={config.maxIncomingPerWindow}
                      onChange={(maxIncomingPerWindow) =>
                        onUpdateConfig({ maxIncomingPerWindow })
                      }
                      min={0}
                      max={32}
                      suffix={
                        config.maxIncomingPerWindow === 0
                          ? "livre"
                          : config.maxIncomingPerWindow === 1
                            ? "atleta"
                            : "atletas"
                      }
                      tone={bothLimitsZero ? "tertiary" : "primary"}
                      describedBy={
                        bothLimitsZero ? "step4-window-limits-error" : undefined
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="step4-max-outgoing-window"
                      className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                    >
                      Máx. saídas por janela
                    </Label>
                    <NumberStepper
                      id="step4-max-outgoing-window"
                      label="Máximo de saídas por janela"
                      value={config.maxOutgoingPerWindow}
                      onChange={(maxOutgoingPerWindow) =>
                        onUpdateConfig({ maxOutgoingPerWindow })
                      }
                      min={0}
                      max={32}
                      suffix={
                        config.maxOutgoingPerWindow === 0
                          ? "livre"
                          : config.maxOutgoingPerWindow === 1
                            ? "atleta"
                            : "atletas"
                      }
                      tone={bothLimitsZero ? "tertiary" : "primary"}
                      describedBy={
                        bothLimitsZero ? "step4-window-limits-error" : undefined
                      }
                    />
                  </div>
                </div>

                {bothLimitsZero ? (
                  <p
                    id="step4-window-limits-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe pelo menos um limite maior que zero (entradas ou
                    saídas), ou desative o controle acima.
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Use <strong className="text-foreground">0</strong> em um dos
                    campos caso queira limitar apenas entradas ou apenas saídas.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Janela de emergência (visível em Janelas fixas e Fechado) */}
      {(isFixed || isClosed) && (
        <div className="pt-4 border-t border-border/40">
          <ToggleSettingRow
            id="step4-emergency-window-toggle"
            title="Janela de Emergência"
            description="Permite ao admin abrir manualmente uma janela extraordinária fora do calendário para casos excepcionais (com motivo registrado em auditoria)."
            icon={<Siren className="size-5" />}
            accent="secondary"
            checked={config.emergencyWindowEnabled}
            onCheckedChange={(emergencyWindowEnabled) =>
              onUpdateConfig({ emergencyWindowEnabled })
            }
          />
        </div>
      )}
    </SectionCard>
  );
}
