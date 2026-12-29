"use client";

import {
  AlertTriangle,
  ArrowDownUp,
  CalendarRange,
  Info,
  Lock,
  Plus,
  Siren,
  Trash2,
} from "lucide-react";
import {
  MAX_LEAGUE_ROUNDS,
  MAX_TRANSFER_WINDOWS,
  MAX_WINDOW_TRANSFER_LIMIT,
  MIN_WINDOW_TRANSFER_LIMIT,
} from "@repo/contracts";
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
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
} from "../../_shared/step2-competitions-core";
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
  timezone: string;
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
      "Propostas diretas, trocas, empréstimos, agentes livres e leilões ficam liberados continuamente na temporada.",
  },
  {
    value: "fixed_windows",
    title: "Janelas fixas",
    description:
      "Todo o mercado abre apenas nas janelas cadastradas (ou em janelas criadas/abertas depois pelo admin em /market).",
  },
  {
    value: "closed",
    title: "Fechado",
    description:
      "Trava todo o mercado durante a temporada (exceto eventual Janela de Emergência aberta pelo admin em /market).",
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
  timezone: string;
  boundaryType: WindowBoundaryType;
  dateTime: string;
  competitionId: string;
  round: number;
  roundBasedCompetitions: readonly OperationCompetitionContext[];
  allCompetitionsById: ReadonlyMap<string, OperationCompetitionContext>;
  invalid?: boolean;
  warning?: boolean;
  describedBy?: string;
  onTypeChange: (nextType: WindowBoundaryType) => void;
  onDateTimeChange: (utcIso: string) => void;
  onCompetitionChange: (competitionId: string) => void;
  onRoundChange: (round: number) => void;
}

function WindowBoundaryControl({
  idPrefix,
  label,
  windowLabel,
  timezone,
  boundaryType,
  dateTime,
  competitionId,
  round,
  roundBasedCompetitions,
  allCompetitionsById,
  invalid = false,
  warning = false,
  describedBy,
  onTypeChange,
  onDateTimeChange,
  onCompetitionChange,
  onRoundChange,
}: WindowBoundaryControlProps) {
  const lowerLabel = label.toLowerCase();
  const selectedComp = allCompetitionsById.get(competitionId);
  const selectedCompIsValidRoundBased = Boolean(
    selectedComp && selectedComp.roundsCount !== null && selectedComp.roundsCount >= 1,
  );
  const isOrphanOrKnockoutComp =
    boundaryType === "competition_round" &&
    competitionId !== "none" &&
    competitionId.trim() !== "" &&
    !selectedCompIsValidRoundBased;

  const maxRoundForSelected =
    selectedCompIsValidRoundBased && selectedComp?.roundsCount
      ? selectedComp.roundsCount
      : MAX_LEAGUE_ROUNDS;

  const localInputValue = utcIsoToLocalDateTimeInput(dateTime, timezone);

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
        <div className="flex flex-col gap-1">
          <Input
            id={`${idPrefix}-date`}
            type="datetime-local"
            aria-label={`Data e hora de ${lowerLabel} — ${windowLabel}`}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            value={localInputValue}
            onChange={(e) => {
              const raw = e.target.value;
              onDateTimeChange(
                raw ? localDateTimeInputToUtcIso(raw, timezone) : "",
              );
            }}
            className={cn(
              "h-9 bg-background font-mono text-xs scheme-dark",
              invalid && "border-destructive focus-visible:ring-destructive",
            )}
          />
          <span className="text-[10px] font-mono text-muted-foreground">
            Fuso da federação: {timezone} (salvo em UTC)
          </span>
        </div>
      )}

      {boundaryType === "competition_round" && (
        <div className="flex flex-col gap-1">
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
                {isOrphanOrKnockoutComp && (
                  <SelectItem value={competitionId} disabled>
                    {selectedComp
                      ? `${selectedComp.name} (mata-mata direto — indisponível)`
                      : "Competição removida no Passo 02"}
                  </SelectItem>
                )}
                {roundBasedCompetitions.map((comp) => (
                  <SelectItem key={comp.id} value={comp.id}>
                    {comp.name} ({comp.roundsCount} rod.)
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
                max={maxRoundForSelected}
                suffix="rod."
                tone={
                  invalid ? "tertiary" : warning ? "quaternary" : "primary"
                }
                invalid={invalid}
                describedBy={describedBy}
                className="h-9"
              />
            </div>
          </div>
          <span className="text-[10px] text-muted-foreground">
            {label === "Abertura"
              ? "Abre no início da rodada selecionada"
              : "Fecha ao encerramento da rodada selecionada"}
            {selectedCompIsValidRoundBased && selectedComp?.roundsCount
              ? ` (1..${selectedComp.roundsCount})`
              : ""}
          </span>
        </div>
      )}

      {boundaryType === "manual" && (
        <div className="flex items-center h-9 rounded-md border border-dashed border-border/70 bg-background/40 px-3 text-xs text-muted-foreground">
          Dono ou admin aciona manualmente em /market
        </div>
      )}
    </div>
  );
}

export function TransferWindowsSection({
  config,
  timezone,
  competitions,
  validation,
  onUpdateConfig,
  onAddWindow,
  onUpdateWindow,
  onRemoveWindow,
}: TransferWindowsSectionProps) {
  const isFixed = config.windowRegime === "fixed_windows";
  const isClosed = config.windowRegime === "closed";
  const allCompetitionsById = new Map(competitions.map((c) => [c.id, c]));
  const roundBasedCompetitions = validation.roundBasedCompetitions;
  const defaultRoundCompId = roundBasedCompetitions[0]?.id ?? "none";
  const canAddMoreWindows = config.transferWindows.length < MAX_TRANSFER_WINDOWS;

  return (
    <SectionCard
      id="step4-transfer-windows"
      title="6. Janelas de Transferências"
      description="Defina o regime de abertura do mercado, cadastre janelas fixas por data, rodada ou comando manual e configure limites por janela."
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
              propostas diretas, trocas, leilões, agentes livres e empréstimos
              ficam pausados para todos os clubes durante a temporada — podendo
              ser abertos excepcionalmente via Janela de Emergência em /market.
            </p>
          </div>
        </div>
      )}

      {/* Bloco exclusivo de Janelas Fixas */}
      {isFixed && (
        <div className="pt-4 border-t border-border/40 flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in duration-150">
          {/* Regra unificada de escopo e fechamento (A10-01, A10 Decisão #2) */}
          <div className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-card/40 px-3.5 py-2.5">
            <Info
              aria-hidden="true"
              className="size-4 text-primary shrink-0 mt-0.5"
            />
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong className="text-foreground">
                Escopo único em Janelas Fixas:
              </strong>{" "}
              janela aberta libera todo o mercado (propostas, trocas,
              empréstimos, agentes livres e leilões). Ao fechar a janela, apenas{" "}
              <strong className="text-foreground">
                novos leilões e propostas
              </strong>{" "}
              são bloqueados — leilões já em andamento concluem normalmente
              (incluindo anti-sniping).
            </p>
          </div>

          {/* Lista de janelas fixas */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                  Janelas Fixas da Temporada
                </span>
                <p className="text-xs text-muted-foreground">
                  Agende por data ({timezone}), por rodada de competições com
                  fase classificatória (Ligas e 1ª fase de Copas) ou manualmente
                  pelo admin. Sem sobreposição entre janelas do mesmo tipo.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={!canAddMoreWindows}
                onClick={onAddWindow}
                className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Adicionar janela
              </Button>
            </div>

            {config.transferWindows.length === 0 ? (
              <div
                role="status"
                className="rounded-lg border border-dashed border-quaternary/50 bg-quaternary/5 p-5 text-center space-y-2"
              >
                <p className="text-xs font-medium text-quaternary">
                  Nenhuma janela pré-agendada (aviso não-bloqueante): o mercado
                  iniciará fechado até que dono ou admin crie/abra uma janela em
                  /market.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={onAddWindow}
                  className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Criar janela agora
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {config.transferWindows.map((win, index) => {
                  const fieldIssues = validation.windowFieldIssues[win.id] ?? {};
                  const rowIssues = validation.windowRowIssues[win.id] ?? [];
                  const rowWarnings =
                    validation.windowRowWarnings[win.id] ?? [];
                  const hasError = rowIssues.length > 0;
                  const hasWarning = !hasError && rowWarnings.length > 0;
                  const hasNameError = Boolean(fieldIssues.name?.length);
                  const hasOpenError = Boolean(
                    fieldIssues.open?.length || fieldIssues.overlap?.length,
                  );
                  const hasCloseError = Boolean(
                    fieldIssues.close?.length || fieldIssues.overlap?.length,
                  );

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
                            maxLength={60}
                            value={win.name}
                            onChange={(e) =>
                              onUpdateWindow(win.id, { name: e.target.value })
                            }
                            placeholder="Ex.: Janela de Meio de Temporada"
                            aria-invalid={hasNameError || undefined}
                            aria-describedby={
                              hasNameError ? errorMsgId : undefined
                            }
                            className={cn(
                              "h-9 bg-background font-heading font-bold text-sm",
                              hasNameError &&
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
                          timezone={timezone}
                          boundaryType={win.openType}
                          dateTime={win.openDateTime}
                          competitionId={win.openCompetitionId}
                          round={win.openRound}
                          roundBasedCompetitions={roundBasedCompetitions}
                          allCompetitionsById={allCompetitionsById}
                          invalid={hasOpenError}
                          warning={hasWarning}
                          describedBy={hasOpenError || hasWarning ? describedBy : undefined}
                          onTypeChange={(openType) =>
                            onUpdateWindow(win.id, {
                              openType,
                              openCompetitionId:
                                openType === "competition_round" &&
                                win.openCompetitionId === "none"
                                  ? defaultRoundCompId
                                  : win.openCompetitionId,
                            })
                          }
                          onDateTimeChange={(openDateTime) =>
                            onUpdateWindow(win.id, { openDateTime })
                          }
                          onCompetitionChange={(openCompetitionId) => {
                            const nextComp =
                              allCompetitionsById.get(openCompetitionId);
                            const clampedRound =
                              nextComp?.roundsCount &&
                              win.openRound > nextComp.roundsCount
                                ? nextComp.roundsCount
                                : win.openRound;
                            onUpdateWindow(win.id, {
                              openCompetitionId,
                              openRound: clampedRound,
                            });
                          }}
                          onRoundChange={(openRound) =>
                            onUpdateWindow(win.id, { openRound })
                          }
                        />

                        <WindowBoundaryControl
                          idPrefix={`step4-win-close-${win.id}`}
                          label="Fechamento"
                          windowLabel={windowLabel}
                          timezone={timezone}
                          boundaryType={win.closeType}
                          dateTime={win.closeDateTime}
                          competitionId={win.closeCompetitionId}
                          round={win.closeRound}
                          roundBasedCompetitions={roundBasedCompetitions}
                          allCompetitionsById={allCompetitionsById}
                          invalid={hasCloseError}
                          warning={hasWarning}
                          describedBy={hasCloseError || hasWarning ? describedBy : undefined}
                          onTypeChange={(closeType) =>
                            onUpdateWindow(win.id, {
                              closeType,
                              closeCompetitionId:
                                closeType === "competition_round" &&
                                win.closeCompetitionId === "none"
                                  ? defaultRoundCompId
                                  : win.closeCompetitionId,
                            })
                          }
                          onDateTimeChange={(closeDateTime) =>
                            onUpdateWindow(win.id, { closeDateTime })
                          }
                          onCompetitionChange={(closeCompetitionId) => {
                            const nextComp =
                              allCompetitionsById.get(closeCompetitionId);
                            const clampedRound =
                              nextComp?.roundsCount &&
                              win.closeRound > nextComp.roundsCount
                                ? nextComp.roundsCount
                                : win.closeRound;
                            onUpdateWindow(win.id, {
                              closeCompetitionId,
                              closeRound: clampedRound,
                            });
                          }}
                          onRoundChange={(closeRound) =>
                            onUpdateWindow(win.id, { closeRound })
                          }
                        />
                      </div>

                      {hasError && (
                        <div
                          id={errorMsgId}
                          role="alert"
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

          {/* Limite de entradas e saídas por janela (1..32 conforme DeployOperationsDto) */}
          <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
            <ToggleSettingRow
              id="step4-window-limits-toggle"
              title="Limite de Entradas e Saídas por Janela"
              description="Define quantos jogadores cada clube pode contratar (entradas) ou vender/liberar (saídas) em uma mesma janela (1 a 32 atletas)."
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
                      min={MIN_WINDOW_TRANSFER_LIMIT}
                      max={MAX_WINDOW_TRANSFER_LIMIT}
                      suffix={
                        config.maxIncomingPerWindow === 1
                          ? "atleta"
                          : "atletas"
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
                      min={MIN_WINDOW_TRANSFER_LIMIT}
                      max={MAX_WINDOW_TRANSFER_LIMIT}
                      suffix={
                        config.maxOutgoingPerWindow === 1
                          ? "atleta"
                          : "atletas"
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Nota informativa da Janela de Emergência Nativa (A10 Decisão #2 — sem toggle no Wizard) */}
      {(isFixed || isClosed) && (
        <div className="pt-4 border-t border-border/40">
          <div className="flex items-start gap-3 rounded-lg border border-secondary/30 bg-card/40 px-4 py-3">
            <Siren
              aria-hidden="true"
              className="size-4 text-secondary shrink-0 mt-0.5"
            />
            <div className="space-y-0.5">
              <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                Janela de Emergência Nativa &amp; Gestão em /market
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Após o deploy,{" "}
                <strong className="text-foreground">
                  dono e administradores
                </strong>{" "}
                podem criar/editar janelas futuras ou abrir uma{" "}
                <strong className="text-foreground">
                  Janela de Emergência
                </strong>{" "}
                extraordinária no painel de Gestão do Mercado (com motivo
                obrigatório em auditoria e notificação aos técnicos).
              </p>
            </div>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
