"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  BarChart3,
  CalendarCheck,
  Hand,
  Medal,
  Plus,
  RotateCcw,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
  Wrench,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/ui/tabs";
import { cn } from "@repo/ui/lib/utils";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import { getDivisionStyle } from "../../competitions/_components/types";
import { CupPrizesBlock } from "./cup-prizes-block";
import {
  MAX_POSITION_PRIZE_RANK,
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
  type CupPrizeConfig,
  type DivisionPositionPrizeTier,
  type FinancesConfig,
  type IndividualPrizeOverrideMode,
  type IndividualPrizeValues,
  type PrizePayoutTiming,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";
import {
  formatPositionPrizeRange,
  type FinancesValidationSummary,
} from "./finances-validation";
import { IndividualPrizeOverridesBlock } from "./individual-prize-overrides-block";

interface SeasonPrizesSectionProps {
  config: FinancesConfig;
  divisions: readonly WizardDivisionContext[];
  cups: readonly WizardCupContext[];
  validation: FinancesValidationSummary;
  onUpdateConfig: (patch: Partial<FinancesConfig>) => void;
  onAddPositionPrizeRow: (divisionId: string) => void;
  onUpdatePositionPrizeRow: (
    divisionId: string,
    rowId: string,
    patch: Partial<Omit<DivisionPositionPrizeTier, "id">>,
  ) => void;
  onRemovePositionPrizeRow: (divisionId: string, rowId: string) => void;
  onResetDivisionPositionPrizes: (divisionId: string) => void;
  onClampDivisionPositionPrizes: (divisionId: string) => void;
  onUpdateCupPrize: (cupId: string, patch: Partial<CupPrizeConfig>) => void;
  onResetCupPrize: (cupId: string) => void;
  onSetIndividualPrizeMode: (
    competitionId: string,
    mode: IndividualPrizeOverrideMode,
  ) => void;
  onUpdateIndividualPrizeValues: (
    competitionId: string,
    patch: Partial<IndividualPrizeValues>,
  ) => void;
  onCopyGlobalToIndividualPrize: (competitionId: string) => void;
}

const PAYOUT_TIMING_OPTIONS: ReadonlyArray<{
  value: PrizePayoutTiming;
  title: string;
  description: string;
}> = [
  {
    value: "on_competition_end",
    title: "Ao encerrar cada competição",
    description:
      "Cada liga ou copa paga suas premiações assim que for oficialmente concluída.",
  },
  {
    value: "on_season_close",
    title: "Ao fechar a temporada",
    description:
      "Todas as premiações de posição, copa e individuais são creditadas juntas na virada da temporada.",
  },
];

interface PositionBoundInputProps {
  id: string;
  ariaLabel: string;
  value: number;
  invalid: boolean;
  describedBy?: string;
  onChange: (value: number) => void;
}

/**
 * Regra: CMP-DIV-01, A08-08, T02-08 — Posições limitadas ao teto oficial de ligas (`1..32`),
 * com cancelamento real em `Escape` e commit único em `Enter`/`blur`.
 */
function PositionBoundInput({
  id,
  ariaLabel,
  value,
  invalid,
  describedBy,
  onChange,
}: PositionBoundInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(() => String(value));
  const skipNextBlurRef = useRef(false);
  const initialValueOnFocusRef = useRef(value);
  const lastEmittedValueRef = useRef(value);

  const emitChange = (next: number) => {
    if (next !== lastEmittedValueRef.current) {
      lastEmittedValueRef.current = next;
      onChange(next);
    }
  };

  const commit = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setDraft(String(lastEmittedValueRef.current));
      return;
    }
    const clamped = Math.min(MAX_POSITION_PRIZE_RANK, Math.max(1, parsed));
    emitChange(clamped);
    setDraft(String(clamped));
  };

  return (
    <Input
      id={id}
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      value={isEditing ? draft : String(value)}
      onFocus={() => {
        initialValueOnFocusRef.current = value;
        lastEmittedValueRef.current = value;
        skipNextBlurRef.current = false;
        setDraft(String(value));
        setIsEditing(true);
      }}
      onBlur={() => {
        setIsEditing(false);
        if (skipNextBlurRef.current) {
          skipNextBlurRef.current = false;
          return;
        }
        commit(draft);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        if (!/^\d{0,2}$/.test(raw)) return;
        setDraft(raw);
        const parsed = Number.parseInt(raw, 10);
        if (
          !Number.isNaN(parsed) &&
          parsed >= 1 &&
          parsed <= MAX_POSITION_PRIZE_RANK
        ) {
          emitChange(parsed);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          skipNextBlurRef.current = true;
          commit(draft);
          setIsEditing(false);
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          e.preventDefault();
          skipNextBlurRef.current = true;
          const previous = initialValueOnFocusRef.current;
          setDraft(String(previous));
          setIsEditing(false);
          emitChange(previous);
          e.currentTarget.blur();
        }
      }}
      className={cn(
        "h-9 w-16 bg-card text-center font-heading font-bold text-xs tabular-nums px-2",
        invalid && "border-destructive focus-visible:ring-destructive",
      )}
    />
  );
}

export function SeasonPrizesSection({
  config,
  divisions,
  cups,
  validation,
  onUpdateConfig,
  onAddPositionPrizeRow,
  onUpdatePositionPrizeRow,
  onRemovePositionPrizeRow,
  onResetDivisionPositionPrizes,
  onClampDivisionPositionPrizes,
  onUpdateCupPrize,
  onResetCupPrize,
  onSetIndividualPrizeMode,
  onUpdateIndividualPrizeValues,
  onCopyGlobalToIndividualPrize,
}: SeasonPrizesSectionProps) {
  const [selectedDivisionId, setSelectedDivisionId] = useState<string>(
    () => divisions[0]?.id ?? "",
  );

  const activeSymbol = config.currencySymbol.trim() || "€";
  const activeDivisionId = divisions.some((d) => d.id === selectedDivisionId)
    ? selectedDivisionId
    : (divisions[0]?.id ?? "");

  return (
    <SectionCard
      id="step3-season-prizes"
      title="5. Premiações de Fim de Temporada"
      description="Defina prêmios por colocação final em cada divisão, premiações por copa, prêmios individuais de desempenho (com sobrescrita por competição) e o momento do pagamento."
      icon={<Trophy className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-primary/10 text-primary border border-primary/25 tabular-nums">
          Total prêmios:{" "}
          {formatCompactCurrencyAmount(
            validation.projection.totalSeasonPrizesPool,
            activeSymbol,
          )}
        </span>
      }
    >
      {/* Por posição final (por divisão) */}
      <div
        id="step3-position-prizes"
        className="flex flex-col gap-4 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step3-position-prizes-toggle"
          title="Premiação por Posição Final"
          description="Distribui prêmios conforme a colocação final na tabela de cada divisão (posição única ou faixa)."
          icon={<Medal className="size-5" />}
          checked={config.positionPrizesEnabled}
          onCheckedChange={(positionPrizesEnabled) =>
            onUpdateConfig({ positionPrizesEnabled })
          }
        />

        {config.positionPrizesEnabled && divisions.length > 0 && (
          <div className="pl-4 border-l-2 border-primary/35 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <Tabs
              value={activeDivisionId}
              onValueChange={setSelectedDivisionId}
              className="w-full"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <TabsList className="h-auto flex flex-wrap justify-start gap-1.5 bg-card/60 border border-border/60 p-1">
                  {divisions.map((division) => {
                    const divVal =
                      validation.divisionPrizeValidations[division.id];
                    const hasDivError = Boolean(
                      divVal &&
                        (divVal.outOfBoundsRowIds.size > 0 ||
                          divVal.invalidRowIds.size > 0 ||
                          divVal.zeroAmountRowIds.size > 0 ||
                          divVal.overlappingRowIds.size > 0),
                    );

                    return (
                      <TabsTrigger
                        key={division.id}
                        value={division.id}
                        className="gap-2 px-3 py-1.5 text-xs font-heading font-bold uppercase tracking-wider cursor-pointer data-[state=active]:bg-background data-[state=active]:text-primary"
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: division.color }}
                        />
                        <span>{division.name}</span>
                        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                          ({division.clubsCount})
                        </span>
                        {hasDivError && (
                          <>
                            <AlertTriangle
                              className="size-3.5 text-destructive shrink-0"
                              aria-hidden="true"
                            />
                            <span className="sr-only">
                              Possui erro de configuração
                            </span>
                          </>
                        )}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </div>

              {divisions.map((division) => {
                const rows =
                  config.positionPrizesByDivision[division.id] ?? [];
                const divVal =
                  validation.divisionPrizeValidations[division.id];
                const style = getDivisionStyle(division.divisionLevel);
                const hasOverflow = Boolean(
                  divVal && divVal.outOfBoundsRowIds.size > 0,
                );

                return (
                  <TabsContent
                    key={division.id}
                    value={division.id}
                    className="mt-0 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "text-[10px] font-heading font-bold uppercase tracking-wider px-2 py-0.5 border",
                            style.badgeClass,
                          )}
                        >
                          {style.label}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          Máximo válido:{" "}
                          <strong className="text-foreground">
                            1º ao {division.clubsCount}º
                          </strong>{" "}
                          ({division.clubsCount} clubes)
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {hasOverflow && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              onClampDivisionPositionPrizes(division.id)
                            }
                            className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                          >
                            <Wrench
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            Ajustar faixas para {division.clubsCount} clubes
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            onResetDivisionPositionPrizes(division.id)
                          }
                          className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                        >
                          <RotateCcw
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          Padrão
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onAddPositionPrizeRow(division.id)}
                          className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          Adicionar posição / faixa
                        </Button>
                      </div>
                    </div>

                    {rows.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border/60 bg-card/30 p-5 text-center text-xs text-muted-foreground">
                        Nenhuma premiação por posição cadastrada para{" "}
                        {division.name}. Clique em{" "}
                        <strong className="text-foreground">
                          Adicionar posição / faixa
                        </strong>{" "}
                        para criar.
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="px-3">
                              Posição / Faixa (De – Até)
                            </TableHead>
                            <TableHead className="px-3 w-28 hidden sm:table-cell">
                              Resumo
                            </TableHead>
                            <TableHead className="px-3 w-56">
                              Prêmio por Clube
                            </TableHead>
                            <TableHead className="px-3 w-12 text-right">
                              <span className="sr-only">Remover</span>
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {rows.map((row, idx) => {
                            const isInvalid = Boolean(
                              divVal?.invalidRowIds.has(row.id),
                            );
                            const isZeroAmount = Boolean(
                              divVal?.zeroAmountRowIds.has(row.id),
                            );
                            const isOutOfBounds = Boolean(
                              divVal?.outOfBoundsRowIds.has(row.id),
                            );
                            const isOverlapping = Boolean(
                              divVal?.overlappingRowIds.has(row.id),
                            );
                            const hasPositionIssue =
                              isInvalid || isOutOfBounds || isOverlapping;
                            const hasRowIssue =
                              hasPositionIssue || isZeroAmount;
                            const slots =
                              row.positionTo >= row.positionFrom
                                ? row.positionTo - row.positionFrom + 1
                                : 0;

                            return (
                              <TableRow
                                key={row.id}
                                className={cn(
                                  "hover:bg-accent/20 hover:text-foreground",
                                  hasRowIssue &&
                                    "bg-destructive/5 even:bg-destructive/5",
                                )}
                              >
                                <TableCell className="px-3 py-2.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <PositionBoundInput
                                      id={`step3-pos-from-${row.id}`}
                                      ariaLabel={`Posição inicial da faixa ${idx + 1} em ${division.name}`}
                                      value={row.positionFrom}
                                      invalid={hasPositionIssue}
                                      describedBy={
                                        hasPositionIssue
                                          ? `step3-pos-error-${row.id}`
                                          : undefined
                                      }
                                      onChange={(positionFrom) =>
                                        onUpdatePositionPrizeRow(
                                          division.id,
                                          row.id,
                                          { positionFrom },
                                        )
                                      }
                                    />
                                    <span
                                      aria-hidden="true"
                                      className="font-mono text-xs text-muted-foreground"
                                    >
                                      até
                                    </span>
                                    <PositionBoundInput
                                      id={`step3-pos-to-${row.id}`}
                                      ariaLabel={`Posição final da faixa ${idx + 1} em ${division.name}`}
                                      value={row.positionTo}
                                      invalid={hasPositionIssue}
                                      describedBy={
                                        hasPositionIssue
                                          ? `step3-pos-error-${row.id}`
                                          : undefined
                                      }
                                      onChange={(positionTo) =>
                                        onUpdatePositionPrizeRow(
                                          division.id,
                                          row.id,
                                          { positionTo },
                                        )
                                      }
                                    />

                                    {isOutOfBounds && (
                                      <span
                                        id={`step3-pos-error-${row.id}`}
                                        role="alert"
                                        className="font-mono text-[10px] font-bold uppercase text-destructive"
                                      >
                                        Acima de {division.clubsCount} times
                                      </span>
                                    )}
                                    {!isOutOfBounds && isInvalid && (
                                      <span
                                        id={`step3-pos-error-${row.id}`}
                                        role="alert"
                                        className="font-mono text-[10px] font-bold uppercase text-destructive"
                                      >
                                        Faixa inválida
                                      </span>
                                    )}
                                    {!isOutOfBounds &&
                                      !isInvalid &&
                                      isOverlapping && (
                                        <span
                                          id={`step3-pos-error-${row.id}`}
                                          role="alert"
                                          className="font-mono text-[10px] font-bold uppercase text-destructive"
                                        >
                                          Posição repetida
                                        </span>
                                      )}
                                  </div>
                                </TableCell>

                                <TableCell className="px-3 py-2.5 hidden sm:table-cell">
                                  <div className="flex flex-col tabular-nums">
                                    <span className="font-heading text-xs font-bold text-foreground">
                                      {formatPositionPrizeRange(
                                        row.positionFrom,
                                        row.positionTo,
                                      )}
                                    </span>
                                    <span className="font-mono text-[10px] text-muted-foreground">
                                      {slots}{" "}
                                      {slots === 1 ? "clube" : "clubes"}
                                    </span>
                                  </div>
                                </TableCell>

                                <TableCell className="px-3 py-2.5">
                                  <div className="space-y-1">
                                    <CurrencyAmountInput
                                      id={`step3-pos-amount-${row.id}`}
                                      ariaLabel={`Prêmio para ${formatPositionPrizeRange(row.positionFrom, row.positionTo)} em ${division.name}`}
                                      value={row.amount}
                                      onChange={(amount) =>
                                        onUpdatePositionPrizeRow(
                                          division.id,
                                          row.id,
                                          { amount },
                                        )
                                      }
                                      currencySymbol={activeSymbol}
                                      prefixSign="+"
                                      invalid={isZeroAmount}
                                      describedBy={
                                        isZeroAmount
                                          ? `step3-pos-amount-error-${row.id}`
                                          : undefined
                                      }
                                      compact
                                    />
                                    {isZeroAmount && (
                                      <p
                                        id={`step3-pos-amount-error-${row.id}`}
                                        role="alert"
                                        className="text-[10px] font-medium text-destructive"
                                      >
                                        Informe valor maior que zero.
                                      </p>
                                    )}
                                  </div>
                                </TableCell>

                                <TableCell className="px-3 py-2.5 text-right">
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    onClick={() =>
                                      onRemovePositionPrizeRow(
                                        division.id,
                                        row.id,
                                      )
                                    }
                                    aria-label={`Remover premiação ${formatPositionPrizeRange(row.positionFrom, row.positionTo)}`}
                                    className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                  >
                                    <Trash2
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                        <TableFooter>
                          <TableRow className="hover:bg-transparent">
                            <TableCell className="px-3 py-2.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                              Total em premiação ({division.name})
                            </TableCell>
                            <TableCell className="hidden sm:table-cell" />
                            <TableCell className="px-3 py-2.5 font-heading font-black text-sm text-primary tabular-nums">
                              {formatCurrencyAmount(
                                divVal?.totalDivisionPrizes ?? 0,
                                activeSymbol,
                              )}
                            </TableCell>
                            <TableCell />
                          </TableRow>
                        </TableFooter>
                      </Table>
                    )}
                  </TabsContent>
                );
              })}
            </Tabs>
          </div>
        )}
      </div>

      {/* Premiação por Copa */}
      <CupPrizesBlock
        config={config}
        cups={cups}
        validation={validation}
        onToggleGlobal={(cupPrizesEnabled) =>
          onUpdateConfig({ cupPrizesEnabled })
        }
        onUpdateCupPrize={onUpdateCupPrize}
        onResetCupPrize={onResetCupPrize}
      />

      {/* Prêmios Individuais (6 prêmios oficiais do MVP — FIN-PRZ-01, A08-07, T04-01) */}
      <div
        id="step3-individual-prizes"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            Prêmios Individuais — Padrão Global (creditados ao clube)
          </span>
          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
            Total individuais:{" "}
            <strong className="text-foreground">
              {formatCompactCurrencyAmount(
                validation.projection.totalIndividualPrizesPool,
                activeSymbol,
              )}
            </strong>
          </span>
        </div>

        {/* Artilheiro */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-topscorer-toggle"
            title="Artilheiro"
            description="Credita prêmio ao clube do maior goleador da competição (requer ao menos Placar + Marcadores na súmula)."
            icon={<Star className="size-5" />}
            accent="secondary"
            checked={config.topScorerPrizeEnabled}
            onCheckedChange={(topScorerPrizeEnabled) =>
              onUpdateConfig({ topScorerPrizeEnabled })
            }
          />
          {config.topScorerPrizeEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-prize-topscorer-amount"
                  className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                >
                  Valor para o clube do artilheiro
                </Label>
                <CurrencyAmountInput
                  id="step3-prize-topscorer-amount"
                  value={config.topScorerPrizeAmount}
                  onChange={(topScorerPrizeAmount) =>
                    onUpdateConfig({ topScorerPrizeAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="secondary"
                  invalid={config.topScorerPrizeAmount <= 0}
                  describedBy={
                    config.topScorerPrizeAmount <= 0
                      ? "step3-prize-topscorer-error"
                      : undefined
                  }
                  compact
                />
                {config.topScorerPrizeAmount <= 0 && (
                  <p
                    id="step3-prize-topscorer-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative este prêmio.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Melhor goleiro */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-goalkeeper-toggle"
            title="Melhor Goleiro (Luva de Ouro)"
            description="Credita prêmio ao clube do goleiro com mais clean sheets e menor média de gols sofridos (excluindo W.O.)."
            icon={<Hand className="size-5" />}
            accent="secondary"
            checked={config.bestGoalkeeperPrizeEnabled}
            onCheckedChange={(bestGoalkeeperPrizeEnabled) =>
              onUpdateConfig({ bestGoalkeeperPrizeEnabled })
            }
          />
          {config.bestGoalkeeperPrizeEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-prize-goalkeeper-amount"
                  className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                >
                  Valor para o clube do melhor goleiro
                </Label>
                <CurrencyAmountInput
                  id="step3-prize-goalkeeper-amount"
                  value={config.bestGoalkeeperPrizeAmount}
                  onChange={(bestGoalkeeperPrizeAmount) =>
                    onUpdateConfig({ bestGoalkeeperPrizeAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="secondary"
                  invalid={config.bestGoalkeeperPrizeAmount <= 0}
                  describedBy={
                    config.bestGoalkeeperPrizeAmount <= 0
                      ? "step3-prize-goalkeeper-error"
                      : undefined
                  }
                  compact
                />
                {config.bestGoalkeeperPrizeAmount <= 0 && (
                  <p
                    id="step3-prize-goalkeeper-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative este prêmio.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Fair play */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-fairplay-toggle"
            title="Fair Play"
            description="Credita prêmio ao clube com menor pontuação disciplinar FIFA (requer súmula Completa com cartões)."
            icon={<ShieldCheck className="size-5" />}
            accent="secondary"
            checked={config.fairPlayPrizeEnabled}
            onCheckedChange={(fairPlayPrizeEnabled) =>
              onUpdateConfig({ fairPlayPrizeEnabled })
            }
          />
          {config.fairPlayPrizeEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-prize-fairplay-amount"
                  className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                >
                  Valor para o clube vencedor do Fair Play
                </Label>
                <CurrencyAmountInput
                  id="step3-prize-fairplay-amount"
                  value={config.fairPlayPrizeAmount}
                  onChange={(fairPlayPrizeAmount) =>
                    onUpdateConfig({ fairPlayPrizeAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="secondary"
                  invalid={config.fairPlayPrizeAmount <= 0}
                  describedBy={
                    config.fairPlayPrizeAmount <= 0
                      ? "step3-prize-fairplay-error"
                      : undefined
                  }
                  compact
                />
                {config.fairPlayPrizeAmount <= 0 && (
                  <p
                    id="step3-prize-fairplay-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative este prêmio.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Líder de Assistências */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-assists-toggle"
            title="Líder de Assistências"
            description="Credita prêmio ao clube do maior garçom da competição (requer súmula Completa no Passo 04)."
            icon={<Share2 className="size-5" />}
            accent="secondary"
            checked={config.topAssisterPrizeEnabled}
            onCheckedChange={(topAssisterPrizeEnabled) =>
              onUpdateConfig({ topAssisterPrizeEnabled })
            }
          />
          {config.topAssisterPrizeEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-prize-assists-amount"
                  className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                >
                  Valor para o clube do líder de assistências
                </Label>
                <CurrencyAmountInput
                  id="step3-prize-assists-amount"
                  value={config.topAssisterPrizeAmount}
                  onChange={(topAssisterPrizeAmount) =>
                    onUpdateConfig({ topAssisterPrizeAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="secondary"
                  invalid={config.topAssisterPrizeAmount <= 0}
                  describedBy={
                    config.topAssisterPrizeAmount <= 0
                      ? "step3-prize-assists-error"
                      : undefined
                  }
                  compact
                />
                {config.topAssisterPrizeAmount <= 0 && (
                  <p
                    id="step3-prize-assists-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative este prêmio.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mais MOTMs */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-motms-toggle"
            title="Mais MOTMs (Craque do Jogo)"
            description="Credita prêmio ao clube do jogador mais vezes eleito Craque da Partida (requer súmula Completa)."
            icon={<Award className="size-5" />}
            accent="secondary"
            checked={config.mostMotmsPrizeEnabled}
            onCheckedChange={(mostMotmsPrizeEnabled) =>
              onUpdateConfig({ mostMotmsPrizeEnabled })
            }
          />
          {config.mostMotmsPrizeEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-prize-motms-amount"
                  className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                >
                  Valor para o clube do líder de MOTMs
                </Label>
                <CurrencyAmountInput
                  id="step3-prize-motms-amount"
                  value={config.mostMotmsPrizeAmount}
                  onChange={(mostMotmsPrizeAmount) =>
                    onUpdateConfig({ mostMotmsPrizeAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="secondary"
                  invalid={config.mostMotmsPrizeAmount <= 0}
                  describedBy={
                    config.mostMotmsPrizeAmount <= 0
                      ? "step3-prize-motms-error"
                      : undefined
                  }
                  compact
                />
                {config.mostMotmsPrizeAmount <= 0 && (
                  <p
                    id="step3-prize-motms-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative este prêmio.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Maior Nota Média */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-avgrating-toggle"
            title="Maior Nota Média (PES 6)"
            description="Credita prêmio ao clube do atleta com maior nota média (5.0–9.0), exigindo corte mínimo de 50% dos jogos e notas obrigatórias no Passo 04."
            icon={<BarChart3 className="size-5" />}
            accent="secondary"
            checked={config.highestAvgRatingPrizeEnabled}
            onCheckedChange={(highestAvgRatingPrizeEnabled) =>
              onUpdateConfig({ highestAvgRatingPrizeEnabled })
            }
          />
          {config.highestAvgRatingPrizeEnabled && (
            <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label
                  htmlFor="step3-prize-avgrating-amount"
                  className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                >
                  Valor para o clube da maior nota média
                </Label>
                <CurrencyAmountInput
                  id="step3-prize-avgrating-amount"
                  value={config.highestAvgRatingPrizeAmount}
                  onChange={(highestAvgRatingPrizeAmount) =>
                    onUpdateConfig({ highestAvgRatingPrizeAmount })
                  }
                  currencySymbol={activeSymbol}
                  prefixSign="+"
                  tone="secondary"
                  invalid={config.highestAvgRatingPrizeAmount <= 0}
                  describedBy={
                    config.highestAvgRatingPrizeAmount <= 0
                      ? "step3-prize-avgrating-error"
                      : undefined
                  }
                  compact
                />
                {config.highestAvgRatingPrizeAmount <= 0 && (
                  <p
                    id="step3-prize-avgrating-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive"
                  >
                    Informe um valor maior que zero ou desative este prêmio.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sobrescrita opcional de prêmios individuais por competição (Ligas herdam / Copas desativadas) */}
        <IndividualPrizeOverridesBlock
          config={config}
          divisions={divisions}
          cups={cups}
          onSetMode={onSetIndividualPrizeMode}
          onUpdateValues={onUpdateIndividualPrizeValues}
          onCopyFromGlobal={onCopyGlobalToIndividualPrize}
        />
      </div>

      {/* Quando pagar */}
      <div className="pt-4 border-t border-border/40">
        <SelectableOptionGroup
          id="step3-prize-payout-timing-label"
          label="Quando Pagar as Premiações"
          labelIcon={<CalendarCheck className="w-3.5 h-3.5" />}
          gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
        >
          {PAYOUT_TIMING_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              selected={config.prizePayoutTiming === option.value}
              onSelect={() =>
                onUpdateConfig({ prizePayoutTiming: option.value })
              }
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>
      </div>
    </SectionCard>
  );
}
