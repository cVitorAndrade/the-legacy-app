"use client";

import {
  MAX_MARKET_PURCHASE_TAX_PERCENT,
  MAX_PLAYER_RELEASE_REFUND_PERCENT,
  MIN_MARKET_PURCHASE_TAX_PERCENT,
  MIN_PLAYER_RELEASE_REFUND_PERCENT,
} from "@repo/contracts";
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
  Undo2,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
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
  type FinancesConfig,
  type OvrReferenceValueTier,
  type PlayerReleaseRefundMode,
} from "./finances-types";
import {
  formatOvrRange,
  type FinancesValidationSummary,
} from "./finances-validation";
import { OvrBoundInput, resolveOvrTierBadge } from "./ovr-bound-input";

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
      "Devolve ao clube uma porcentagem do custo de aquisição (ou da Tabela OVR, se ativa; caso contrário, 0).",
  },
];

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
  ].filter(Boolean).length;

  const isFixedRevenueZero =
    config.fixedRoundRevenueEnabled && config.fixedRoundRevenueAmount <= 0;
  const isNegativeRoundFineZero =
    config.negativeBalanceRoundFineEnabled &&
    config.negativeBalanceRoundFineAmount <= 0;

  // Copy condicional fiel aos débitos compulsórios ativos sob `negativeBalanceMode === "block"` (`A08-12`)
  const activeCompulsorySources: string[] = [];
  if (config.salariesEnabled) activeCompulsorySources.push("folha salarial");
  if (config.lossPenaltyEnabled)
    activeCompulsorySources.push("penalidade por derrota");
  if (
    config.divisionMovementAdjustmentEnabled &&
    config.relegationPenalty > 0
  ) {
    activeCompulsorySources.push("penalidade de rebaixamento");
  }
  activeCompulsorySources.push("multas de W.O./regulamentares ou ajustes admin");

  return (
    <SectionCard
      id="step3-extra-economy"
      title="7. Regras Adicionais de Economia"
      description="Ajustes avançados para controlar inflação, liquidez do mercado, tabela opcional de referência por OVR e disciplina financeira ao longo da temporada."
      icon={<Sparkles className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-muted text-muted-foreground border border-border tabular-nums">
          {activeExtrasCount} de 5 ativos
        </span>
      }
    >
      {/* Taxa de mercado sobre compras */}
      <div id="step3-market-tax" className="flex flex-col gap-3 scroll-mt-4">
        <ToggleSettingRow
          id="step3-market-tax-toggle"
          title="Taxa de Mercado sobre Compras"
          description="Cobra uma alíquota percentual inteira adicional sobre compras em leilão e transferências diretas para enxugar inflação."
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
                value={config.marketPurchaseTaxPercent}
                onChange={(marketPurchaseTaxPercent) =>
                  onUpdateConfig({ marketPurchaseTaxPercent })
                }
                min={MIN_MARKET_PURCHASE_TAX_PERCENT}
                max={MAX_MARKET_PURCHASE_TAX_PERCENT}
                suffix="%"
                tone="primary"
              />
            </div>
          </div>
        )}
      </div>

      {/* Reembolso ao liberar jogador (padrão: sem reembolso) */}
      <div
        id="step3-release-refund"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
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
          <div className="pl-4 border-l-2 border-primary/40 space-y-2.5 motion-safe:animate-in motion-safe:fade-in duration-150">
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
                value={config.playerReleaseRefundPercent}
                onChange={(playerReleaseRefundPercent) =>
                  onUpdateConfig({ playerReleaseRefundPercent })
                }
                min={MIN_PLAYER_RELEASE_REFUND_PERCENT}
                max={MAX_PLAYER_RELEASE_REFUND_PERCENT}
                step={5}
                suffix="%"
                tone="primary"
              />
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Base de cálculo (<code>FIN-VAL-01</code>): usa o{" "}
              <strong className="text-foreground">preço de aquisição</strong>{" "}
              quando maior que zero; em atletas sem custo (sorteio/draft
              gratuito), usa a{" "}
              <strong className="text-foreground">
                Tabela de Referência por OVR
              </strong>{" "}
              {config.ovrReferenceValueEnabled
                ? "(ativa abaixo)"
                : "(atualmente desativada → reembolso 0 para atletas sem custo)"}
              .
            </p>
          </div>
        )}
      </div>

      {/* Valor de referência por faixa de OVR (opcional, default OFF — FIN-VAL-01, A08-02/03) */}
      <div
        id="step3-ovr-reference-table"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step3-ovr-reference-toggle"
          title="Valor de Referência por Faixa de OVR"
          description="Opcional (padrão desligado — mercado livre). Quando ativa, serve como fonte única de preço-base na escala OVR 1–99 para vitrine, piso % OVR no mercado, reembolso de dispensa e fator % no Leilão de Abertura."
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
                Tabela de Valor-Base (OVR {MIN_PES_OVERALL}–{MAX_PES_OVERALL})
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
                  Restaurar padrão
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
                  <TableHead className="px-3 w-60">
                    Valor de Referência
                  </TableHead>
                  <TableHead className="px-3 w-12 text-right">
                    <span className="sr-only">Remover</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {config.ovrReferenceValueTiers.map((tier, idx) => {
                  const style = resolveOvrTierBadge(
                    tier.minOverall,
                    tier.maxOverall,
                  );
                  const isInvalid = validation.invalidReferenceTierIds.has(
                    tier.id,
                  );
                  const isOverlapping =
                    validation.overlappingReferenceTierIds.has(tier.id);
                  const isValueZero = tier.referenceValue <= 0;
                  const hasRangeIssue =
                    tier.minOverall < MIN_PES_OVERALL ||
                    tier.maxOverall > MAX_PES_OVERALL ||
                    tier.minOverall > tier.maxOverall ||
                    isOverlapping;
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
                          <OvrBoundInput
                            id={`step3-ref-min-${tier.id}`}
                            ariaLabel={`OVR mínimo de referência ${idx + 1}`}
                            value={tier.minOverall}
                            invalid={hasRangeIssue}
                            describedBy={
                              hasRangeIssue
                                ? `step3-ref-range-error-${tier.id}`
                                : undefined
                            }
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
                          <OvrBoundInput
                            id={`step3-ref-max-${tier.id}`}
                            ariaLabel={`OVR máximo de referência ${idx + 1}`}
                            value={tier.maxOverall}
                            invalid={hasRangeIssue}
                            describedBy={
                              hasRangeIssue
                                ? `step3-ref-range-error-${tier.id}`
                                : undefined
                            }
                            onChange={(maxOverall) =>
                              onUpdateOvrReferenceTier(tier.id, { maxOverall })
                            }
                          />
                          {hasRangeIssue && !isOverlapping && (
                            <span
                              id={`step3-ref-range-error-${tier.id}`}
                              role="alert"
                              className="font-mono text-[10px] font-bold uppercase text-destructive"
                            >
                              Inválida
                            </span>
                          )}
                          {isOverlapping && (
                            <span
                              id={`step3-ref-range-error-${tier.id}`}
                              role="alert"
                              className="font-mono text-[10px] font-bold uppercase text-destructive"
                            >
                              Sobreposta
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <div className="space-y-1">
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
                            invalid={isValueZero}
                            describedBy={
                              isValueZero
                                ? `step3-ref-val-error-${tier.id}`
                                : undefined
                            }
                            compact
                          />
                          {isValueZero && (
                            <p
                              id={`step3-ref-val-error-${tier.id}`}
                              role="alert"
                              className="text-[10px] font-medium text-destructive"
                            >
                              Informe valor maior que zero.
                            </p>
                          )}
                        </div>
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

            {validation.referenceCoverageGaps.length > 0 &&
              validation.invalidReferenceTierIds.size === 0 &&
              validation.overlappingReferenceTierIds.size === 0 && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-md border border-destructive/45 bg-destructive/10 px-3.5 py-2.5 text-xs"
                >
                  <AlertTriangle
                    className="size-4 text-destructive shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="text-foreground/90">
                    <strong className="text-destructive font-heading uppercase tracking-wider text-[11px]">
                      Bloqueante — cobertura incompleta ({MIN_PES_OVERALL}–
                      {MAX_PES_OVERALL}):
                    </strong>{" "}
                    faltam faixas para{" "}
                    <strong className="text-foreground">
                      {validation.referenceCoverageGaps
                        .map((gap) => formatOvrRange(gap.min, gap.max))
                        .join(", ")}
                    </strong>
                    .
                  </span>
                </div>
              )}
          </div>
        )}
      </div>

      {/* Receita fixa por rodada */}
      <div
        id="step3-fixed-round-revenue"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step3-fixed-round-revenue-toggle"
          title="Receita Fixa por Rodada"
          description="Credita uma cota fixa de bilheteria/patrocínio a todos os clubes ao fechamento de cada rodada da divisão."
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
                invalid={isFixedRevenueZero}
                describedBy={
                  isFixedRevenueZero
                    ? "step3-fixed-round-revenue-error"
                    : undefined
                }
                compact
              />
              {isFixedRevenueZero && (
                <p
                  id="step3-fixed-round-revenue-error"
                  role="alert"
                  className="text-[11px] font-medium text-destructive"
                >
                  Informe um valor maior que zero ou desative a receita fixa.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Multa por rodada em saldo negativo */}
      <div
        id="step3-negative-round-fine"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <ToggleSettingRow
          id="step3-negative-round-fine-toggle"
          title="Multa por Rodada em Saldo Negativo"
          description="Cobra multa compulsória a cada rodada encerrada enquanto o saldo contábil (accountingBalance) permanecer negativo."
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
                invalid={isNegativeRoundFineZero}
                describedBy={
                  isNegativeRoundFineZero
                    ? "step3-negative-round-fine-error"
                    : undefined
                }
                compact
              />
              {isNegativeRoundFineZero && (
                <p
                  id="step3-negative-round-fine-error"
                  role="alert"
                  className="text-[11px] font-medium text-destructive"
                >
                  Informe um valor maior que zero ou desative a multa.
                </p>
              )}
            </div>

            {config.negativeBalanceMode === "block" && (
              <div className="flex items-start gap-2 rounded-md border border-border/60 bg-card/40 px-3 py-2 text-[11px] text-muted-foreground">
                <Info
                  className="size-3.5 text-secondary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  O saldo negativo para gastos voluntários está bloqueado, mas
                  esta multa ainda atuará caso o saldo contábil fique negativo
                  por débitos compulsórios ({activeCompulsorySources.join(", ")}
                  ).
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}
