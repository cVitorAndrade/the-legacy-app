"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarCheck,
  Hand,
  Medal,
  Plus,
  RotateCcw,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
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
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
  type CupPrizeConfig,
  type DivisionPositionPrizeTier,
  type FinancesConfig,
  type PrizePayoutTiming,
  type WizardCupContext,
  type WizardDivisionContext,
} from "./finances-types";
import {
  formatPositionPrizeRange,
  type FinancesValidationSummary,
} from "./finances-validation";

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
  onUpdateCupPrize: (cupId: string, patch: Partial<CupPrizeConfig>) => void;
  onResetCupPrize: (cupId: string) => void;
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
  onChange: (value: number) => void;
}

function PositionBoundInput({
  id,
  ariaLabel,
  value,
  invalid,
  onChange,
}: PositionBoundInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(() => String(value));

  const commit = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(99, Math.max(1, parsed));
    onChange(clamped);
    setDraft(String(clamped));
  };

  return (
    <Input
      id={id}
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      value={isEditing ? draft : String(value)}
      onFocus={() => {
        setDraft(String(value));
        setIsEditing(true);
      }}
      onBlur={() => {
        setIsEditing(false);
        commit(draft);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        if (!/^\d{0,2}$/.test(raw)) return;
        setDraft(raw);
        const parsed = Number.parseInt(raw, 10);
        if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 99) {
          onChange(parsed);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          commit(draft);
          setIsEditing(false);
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setDraft(String(value));
          setIsEditing(false);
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
  onUpdateCupPrize,
  onResetCupPrize,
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
      description="Defina prêmios por colocação final em cada divisão, premiações individuais por copa, prêmios individuais de desempenho e o momento do pagamento."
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
                          <AlertTriangle
                            className="size-3.5 text-destructive shrink-0"
                            aria-label="Possui erro de configuração"
                          />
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

                      <div className="flex items-center gap-2">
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
                            const isOutOfBounds = Boolean(
                              divVal?.outOfBoundsRowIds.has(row.id),
                            );
                            const isOverlapping = Boolean(
                              divVal?.overlappingRowIds.has(row.id),
                            );
                            const hasIssue =
                              isInvalid || isOutOfBounds || isOverlapping;
                            const slots =
                              row.positionTo >= row.positionFrom
                                ? row.positionTo - row.positionFrom + 1
                                : 0;

                            return (
                              <TableRow
                                key={row.id}
                                className={cn(
                                  "hover:bg-accent/20 hover:text-foreground",
                                  hasIssue &&
                                    "bg-destructive/5 even:bg-destructive/5",
                                )}
                              >
                                <TableCell className="px-3 py-2.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <PositionBoundInput
                                      id={`step3-pos-from-${row.id}`}
                                      ariaLabel={`Posição inicial da faixa ${idx + 1} em ${division.name}`}
                                      value={row.positionFrom}
                                      invalid={hasIssue}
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
                                      invalid={hasIssue}
                                      onChange={(positionTo) =>
                                        onUpdatePositionPrizeRow(
                                          division.id,
                                          row.id,
                                          { positionTo },
                                        )
                                      }
                                    />

                                    {isOutOfBounds && (
                                      <span className="font-mono text-[10px] font-bold uppercase text-destructive">
                                        Acima de {division.clubsCount} times
                                      </span>
                                    )}
                                    {!isOutOfBounds && isInvalid && (
                                      <span className="font-mono text-[10px] font-bold uppercase text-destructive">
                                        Faixa inválida
                                      </span>
                                    )}
                                    {!isOutOfBounds &&
                                      !isInvalid &&
                                      isOverlapping && (
                                        <span className="font-mono text-[10px] font-bold uppercase text-destructive">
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
                                    compact
                                  />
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
                            <TableCell
                              colSpan={2}
                              className="px-3 py-2.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
                            >
                              Total em premiação ({division.name})
                            </TableCell>
                            <TableCell
                              colSpan={2}
                              className="px-3 py-2.5 font-heading font-black text-sm text-primary tabular-nums"
                            >
                              {formatCurrencyAmount(
                                divVal?.totalDivisionPrizes ?? 0,
                                activeSymbol,
                              )}
                            </TableCell>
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

      {/* Prêmios Individuais */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
          <Star className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
          Prêmios Individuais (creditados ao clube do premiado)
        </span>

        {/* Artilheiro */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-topscorer-toggle"
            title="Artilheiro"
            description="Credita prêmio ao clube do maior goleador da competição."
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
                  compact
                />
              </div>
            </div>
          )}
        </div>

        {/* Melhor goleiro */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-goalkeeper-toggle"
            title="Melhor Goleiro"
            description="Credita prêmio ao clube do goleiro com menos gols sofridos / mais clean sheets."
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
                  compact
                />
              </div>
            </div>
          )}
        </div>

        {/* Fair play */}
        <div className="flex flex-col gap-2.5">
          <ToggleSettingRow
            id="step3-prize-fairplay-toggle"
            title="Fair Play"
            description="Credita prêmio ao clube com melhor índice disciplinar (menor número de cartões)."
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
                  compact
                />
              </div>
            </div>
          )}
        </div>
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
