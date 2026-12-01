"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Info,
  Percent,
  Plus,
  RotateCcw,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Undo2,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/ui/table";
import { cn } from "@repo/ui/lib/utils";
import { getRating } from "../../../../../../lib/utils";
import type { PlayerRating } from "../../../../../../types/players";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  MAX_PES_OVERALL,
  MIN_PES_OVERALL,
  type DynamicMarketVolatility,
  type FinancesConfig,
  type OvrReferenceValueTier,
  type PlayerReleaseRefundMode,
} from "./finances-types";
import {
  formatOvrRange,
  type FinancesValidationSummary,
} from "./finances-validation";

interface ExtraEconomySectionProps {
  config: FinancesConfig;
  validation: FinancesValidationSummary;
  onUpdateConfig: (patch: Partial<FinancesConfig>) => void;
  onAddOvrReferenceTier: () => void;
  onUpdateOvrReferenceTier: (
    tierId: string,
    patch: Partial<Omit<OvrReferenceValueTier, "id">>,
  ) => void;
  onRemoveOvrReferenceTier: (tierId: string) => void;
  onResetOvrReferenceTiers: () => void;
}

const RELEASE_REFUND_OPTIONS: ReadonlyArray<{
  value: PlayerReleaseRefundMode;
  title: string;
  description: string;
}> = [
  {
    value: "none",
    title: "Sem reembolso (padrão)",
    description:
      "Dispensar um jogador apenas libera vaga e folha salarial, sem devolver dinheiro ao caixa.",
  },
  {
    value: "percentage",
    title: "Reembolso parcial (%)",
    description:
      "Devolve ao clube uma porcentagem do valor pago ou do valor de referência do atleta.",
  },
];

const VOLATILITY_OPTIONS: ReadonlyArray<{
  value: DynamicMarketVolatility;
  title: string;
  description: string;
}> = [
  {
    value: "conservative",
    title: "Conservador",
    description: "Variação suave (±5%) baseada em média de notas e gols.",
  },
  {
    value: "moderate",
    title: "Moderado",
    description:
      "Oscilação equilibrada (±12%) conforme desempenho e leilões recentes.",
  },
  {
    value: "aggressive",
    title: "Agressivo",
    description:
      "Alta sensibilidade (±25%) para mercados muito ativos e especulativos.",
  },
];

const RATING_DOT: Record<PlayerRating, { label: string; dot: string; text: string }> = {
  elite: { label: "Elite", dot: "bg-rating-elite", text: "text-rating-elite" },
  great: { label: "Destaque", dot: "bg-rating-great", text: "text-rating-great" },
  good: { label: "Titular", dot: "bg-rating-good", text: "text-rating-good" },
  common: { label: "Base", dot: "bg-rating-common", text: "text-rating-common" },
};

interface RefOvrBoundInputProps {
  id: string;
  ariaLabel: string;
  value: number;
  invalid: boolean;
  onChange: (value: number) => void;
}

function RefOvrBoundInput({
  id,
  ariaLabel,
  value,
  invalid,
  onChange,
}: RefOvrBoundInputProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(() => String(value));

  const commit = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(MAX_PES_OVERALL, Math.max(MIN_PES_OVERALL, parsed));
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
        if (raw.length === 2) {
          const parsed = Number.parseInt(raw, 10);
          if (parsed >= MIN_PES_OVERALL && parsed <= MAX_PES_OVERALL) {
            onChange(parsed);
          }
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

export function ExtraEconomySection({
  config,
  validation,
  onUpdateConfig,
  onAddOvrReferenceTier,
  onUpdateOvrReferenceTier,
  onRemoveOvrReferenceTier,
  onResetOvrReferenceTiers,
}: ExtraEconomySectionProps) {
  const activeSymbol = config.currencySymbol.trim() || "€";
  const activeExtrasCount = [
    config.marketPurchaseTaxEnabled,
    config.playerReleaseRefundMode === "percentage",
    config.ovrReferenceValueEnabled,
    config.fixedRoundRevenueEnabled,
    config.negativeBalanceRoundFineEnabled,
    config.dynamicMarketValueEnabled,
  ].filter(Boolean).length;

  return (
    <SectionCard
      id="step3-extra-economy"
      title="7. Regras Adicionais de Economia"
      description="Ajustes avançados para controlar inflação, liquidez do mercado, valorização dos atletas e disciplina financeira ao longo da temporada."
      icon={<Sparkles className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-muted text-muted-foreground border border-border tabular-nums">
          {activeExtrasCount} de 6 ativos
        </span>
      }
    >
      {/* Taxa de mercado sobre compras */}
      <div className="flex flex-col gap-3">
        <ToggleSettingRow
          id="step3-market-tax-toggle"
          title="Taxa de Mercado sobre Compras"
          description="Cobra uma alíquota percentual adicional sobre compras em leilão e transferências diretas para enxugar inflação."
          icon={<Percent className="size-5" />}
          checked={config.marketPurchaseTaxEnabled}
          onCheckedChange={(marketPurchaseTaxEnabled) =>
            onUpdateConfig({ marketPurchaseTaxEnabled })
          }
        />

        {config.marketPurchaseTaxEnabled && (
          <div className="pl-4 border-l-2 border-primary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex flex-col gap-2 max-w-xs">
              <Label
                htmlFor="step3-market-tax-pct"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Percentual da taxa sobre compras
              </Label>
              <NumberStepper
                id="step3-market-tax-pct"
                label="Taxa percentual sobre compras"
                value={config.marketPurchaseTaxPct}
                onChange={(marketPurchaseTaxPct) =>
                  onUpdateConfig({ marketPurchaseTaxPct })
                }
                min={1}
                max={50}
                suffix="%"
                tone="primary"
              />
            </div>
          </div>
        )}
      </div>

      {/* Reembolso ao liberar jogador (padrão: sem reembolso) */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <SelectableOptionGroup
          id="step3-release-refund-label"
          label="Reembolso ao Liberar Jogador"
          labelIcon={<Undo2 className="w-3.5 h-3.5" />}
          gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
        >
          {RELEASE_REFUND_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              selected={config.playerReleaseRefundMode === option.value}
              onSelect={() =>
                onUpdateConfig({ playerReleaseRefundMode: option.value })
              }
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>

        {config.playerReleaseRefundMode === "percentage" && (
          <div className="pl-4 border-l-2 border-primary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex flex-col gap-2 max-w-xs">
              <Label
                htmlFor="step3-release-refund-pct"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Percentual reembolsado na dispensa
              </Label>
              <NumberStepper
                id="step3-release-refund-pct"
                label="Percentual de reembolso ao liberar jogador"
                value={config.playerReleaseRefundPct}
                onChange={(playerReleaseRefundPct) =>
                  onUpdateConfig({ playerReleaseRefundPct })
                }
                min={5}
                max={100}
                step={5}
                suffix="%"
                tone="primary"
              />
            </div>
          </div>
        )}
      </div>

      {/* Valor de referência por faixa de OVR */}
      <div
        id="step3-ovr-reference-table"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step3-ovr-reference-toggle"
          title="Valor de Referência por Faixa de OVR"
          description="Estabelece o preço-base dos jogadores por faixa de Overall (usado como referência para lances mínimos, empréstimos e reembolsos)."
          icon={<Tag className="size-5" />}
          checked={config.ovrReferenceValueEnabled}
          onCheckedChange={(ovrReferenceValueEnabled) =>
            onUpdateConfig({ ovrReferenceValueEnabled })
          }
        />

        {config.ovrReferenceValueEnabled && (
          <div className="pl-4 border-l-2 border-primary/40 space-y-3 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Tabela de Valor-Base (OVR 60–99)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetOvrReferenceTiers}
                  className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Padrão
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={onAddOvrReferenceTier}
                  className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Adicionar faixa
                </Button>
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-3 w-28">Nível</TableHead>
                  <TableHead className="px-3">Faixa de OVR</TableHead>
                  <TableHead className="px-3 w-60">Valor de Referência</TableHead>
                  <TableHead className="px-3 w-12 text-right">
                    <span className="sr-only">Remover</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {config.ovrReferenceValueTiers.map((tier, idx) => {
                  const rating = getRating(tier.minOverall);
                  const style = RATING_DOT[rating];
                  const isInvalid = validation.invalidReferenceTierIds.has(
                    tier.id,
                  );
                  const isOverlapping =
                    validation.overlappingReferenceTierIds.has(tier.id);
                  const hasIssue = isInvalid || isOverlapping;

                  return (
                    <TableRow
                      key={tier.id}
                      className={cn(
                        "hover:bg-accent/20 hover:text-foreground",
                        hasIssue && "bg-destructive/5 even:bg-destructive/5",
                      )}
                    >
                      <TableCell className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-2 rounded-full shrink-0",
                              hasIssue ? "bg-destructive" : style.dot,
                            )}
                          />
                          <span
                            className={cn(
                              "font-heading text-xs font-bold uppercase tracking-wider",
                              hasIssue ? "text-destructive" : style.text,
                            )}
                          >
                            {style.label}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <RefOvrBoundInput
                            id={`step3-ref-min-${tier.id}`}
                            ariaLabel={`OVR mínimo de referência ${idx + 1}`}
                            value={tier.minOverall}
                            invalid={hasIssue}
                            onChange={(minOverall) =>
                              onUpdateOvrReferenceTier(tier.id, { minOverall })
                            }
                          />
                          <span
                            aria-hidden="true"
                            className="font-mono text-xs text-muted-foreground"
                          >
                            até
                          </span>
                          <RefOvrBoundInput
                            id={`step3-ref-max-${tier.id}`}
                            ariaLabel={`OVR máximo de referência ${idx + 1}`}
                            value={tier.maxOverall}
                            invalid={hasIssue}
                            onChange={(maxOverall) =>
                              onUpdateOvrReferenceTier(tier.id, { maxOverall })
                            }
                          />
                          {isInvalid && (
                            <span className="font-mono text-[10px] font-bold uppercase text-destructive">
                              Inválida
                            </span>
                          )}
                          {!isInvalid && isOverlapping && (
                            <span className="font-mono text-[10px] font-bold uppercase text-destructive">
                              Sobreposta
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <CurrencyAmountInput
                          id={`step3-ref-val-${tier.id}`}
                          ariaLabel={`Valor de referência para ${formatOvrRange(tier.minOverall, tier.maxOverall)}`}
                          value={tier.referenceValue}
                          onChange={(referenceValue) =>
                            onUpdateOvrReferenceTier(tier.id, {
                              referenceValue,
                            })
                          }
                          currencySymbol={activeSymbol}
                          compact
                        />
                      </TableCell>
                      <TableCell className="px-3 py-2 text-right">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={config.ovrReferenceValueTiers.length <= 1}
                          onClick={() => onRemoveOvrReferenceTier(tier.id)}
                          aria-label={`Remover faixa de referência ${formatOvrRange(tier.minOverall, tier.maxOverall)}`}
                          className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer disabled:opacity-35"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Receita fixa por rodada */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <ToggleSettingRow
          id="step3-fixed-round-revenue-toggle"
          title="Receita Fixa por Rodada"
          description="Credita uma cota fixa de bilheteria/patrocínio a todos os clubes ao fechamento de cada rodada."
          icon={<Banknote className="size-5" />}
          checked={config.fixedRoundRevenueEnabled}
          onCheckedChange={(fixedRoundRevenueEnabled) =>
            onUpdateConfig({ fixedRoundRevenueEnabled })
          }
        />

        {config.fixedRoundRevenueEnabled && (
          <div className="pl-4 border-l-2 border-primary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex flex-col gap-2 max-w-xs">
              <Label
                htmlFor="step3-fixed-round-revenue-amount"
                className="text-[10px] font-bold text-primary uppercase tracking-widest"
              >
                Valor creditado por rodada fechada
              </Label>
              <CurrencyAmountInput
                id="step3-fixed-round-revenue-amount"
                value={config.fixedRoundRevenueAmount}
                onChange={(fixedRoundRevenueAmount) =>
                  onUpdateConfig({ fixedRoundRevenueAmount })
                }
                currencySymbol={activeSymbol}
                prefixSign="+"
                suffix="/rod."
                tone="primary"
                compact
              />
            </div>
          </div>
        )}
      </div>

      {/* Multa por rodada em saldo negativo */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <ToggleSettingRow
          id="step3-negative-round-fine-toggle"
          title="Multa por Rodada em Saldo Negativo"
          description="Cobra juros/multa fixa a cada rodada encerrada enquanto o clube permanecer com o caixa no vermelho."
          icon={<AlertTriangle className="size-5" />}
          accent="secondary"
          checked={config.negativeBalanceRoundFineEnabled}
          onCheckedChange={(negativeBalanceRoundFineEnabled) =>
            onUpdateConfig({ negativeBalanceRoundFineEnabled })
          }
        />

        {config.negativeBalanceRoundFineEnabled && (
          <div className="pl-4 border-l-2 border-destructive/50 space-y-2.5 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex flex-col gap-2 max-w-xs">
              <Label
                htmlFor="step3-negative-round-fine-amount"
                className="text-[10px] font-bold text-destructive uppercase tracking-widest"
              >
                Multa por rodada no negativo
              </Label>
              <CurrencyAmountInput
                id="step3-negative-round-fine-amount"
                value={config.negativeBalanceRoundFineAmount}
                onChange={(negativeBalanceRoundFineAmount) =>
                  onUpdateConfig({ negativeBalanceRoundFineAmount })
                }
                currencySymbol={activeSymbol}
                prefixSign="-"
                suffix="/rod."
                tone="destructive"
                compact
              />
            </div>

            {config.negativeBalanceMode === "block" && (
              <div className="flex items-start gap-2 rounded-md border border-border/60 bg-card/40 px-3 py-2 text-[11px] text-muted-foreground">
                <Info
                  className="size-3.5 text-secondary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  O saldo negativo para lances está bloqueado, mas esta multa
                  ainda atuará caso um clube fique negativo por cobrança de
                  salários ou penalidades.
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Valor de mercado dinâmico */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <ToggleSettingRow
          id="step3-dynamic-market-toggle"
          title="Valor de Mercado Dinâmico"
          description="Atualiza automaticamente o valor de mercado dos atletas ao longo da temporada conforme desempenho em campo e demanda nos leilões."
          icon={<TrendingUp className="size-5" />}
          accent="secondary"
          checked={config.dynamicMarketValueEnabled}
          onCheckedChange={(dynamicMarketValueEnabled) =>
            onUpdateConfig({ dynamicMarketValueEnabled })
          }
        />

        {config.dynamicMarketValueEnabled && (
          <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
            <SelectableOptionGroup
              id="step3-dynamic-volatility-label"
              label="Sensibilidade da Oscilação"
              accent="secondary"
              gridClassName="grid-cols-1 md:grid-cols-3 gap-2.5"
            >
              {VOLATILITY_OPTIONS.map((option) => (
                <SelectableOptionCard
                  key={option.value}
                  compact
                  accent="secondary"
                  selected={config.dynamicMarketVolatility === option.value}
                  onSelect={() =>
                    onUpdateConfig({ dynamicMarketVolatility: option.value })
                  }
                  title={option.title}
                  description={option.description}
                />
              ))}
            </SelectableOptionGroup>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
