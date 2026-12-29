"use client";

import { useState } from "react";
import Link from "next/link";
import { hasCupSemifinals } from "@repo/contracts";
import {
  AlertTriangle,
  ArrowUpRight,
  Crown,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Label } from "@repo/ui/components/ui/label";
import { Switch } from "@repo/ui/components/ui/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/ui/tabs";
import { cn } from "@repo/ui/lib/utils";
import {
  CurrencyAmountInput,
  OptionalCurrencyAmountInput,
} from "../../_shared/currency-amount-input";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import {
  CUP_CATEGORY_LABELS,
  CUP_FORMAT_LABELS,
} from "../../competitions/_components/types";
import {
  createDefaultCupPrizeConfig,
  formatCurrencyAmount,
  type CupPrizeConfig,
  type FinancesConfig,
  type WizardCupContext,
} from "./finances-types";
import {
  computeCupPrizeTotal,
  type FinancesValidationSummary,
} from "./finances-validation";

interface CupPrizesBlockProps {
  config: FinancesConfig;
  cups: readonly WizardCupContext[];
  validation: FinancesValidationSummary;
  onToggleGlobal: (enabled: boolean) => void;
  onUpdateCupPrize: (cupId: string, patch: Partial<CupPrizeConfig>) => void;
  onResetCupPrize: (cupId: string) => void;
}

export function CupPrizesBlock({
  config,
  cups,
  validation,
  onToggleGlobal,
  onUpdateCupPrize,
  onResetCupPrize,
}: CupPrizesBlockProps) {
  const [selectedCupId, setSelectedCupId] = useState<string>(
    () => cups[0]?.id ?? "",
  );

  const activeSymbol = config.currencySymbol.trim() || "€";
  const activeCupId = cups.some((cup) => cup.id === selectedCupId)
    ? selectedCupId
    : (cups[0]?.id ?? "");

  return (
    <div
      id="step3-cup-prizes"
      className="pt-4 border-t border-border/40 flex flex-col gap-4 scroll-mt-4"
    >
      <ToggleSettingRow
        id="step3-cup-prizes-toggle"
        title="Premiação por Copa"
        description={
          cups.length > 0
            ? `Define premiações individuais (campeão, vice e semifinalistas opcionais quando a chave eliminatória tiver 4+ clubes) para cada uma das ${cups.length} ${cups.length === 1 ? "copa criada" : "copas criadas"} no Passo 02.`
            : "Configure premiações individuais para cada copa criada no Passo 02."
        }
        icon={<Crown className="size-5" />}
        accent="secondary"
        checked={config.cupPrizesEnabled}
        onCheckedChange={onToggleGlobal}
      />

      {config.cupPrizesEnabled && (
        <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
          {cups.length === 0 ? (
            <div className="rounded-lg border border-dashed border-secondary/35 bg-card/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Trophy
                  className="size-5 text-secondary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                    Nenhuma Copa Configurada no Passo 02
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Assim que você criar uma ou mais copas em Competições &amp;
                    Formatos, cada copa aparecerá aqui com sua própria aba de
                    premiação.
                  </p>
                </div>
              </div>
              <Button
                asChild
                variant="secondary"
                size="sm"
                className="font-heading text-xs font-bold uppercase tracking-wider shrink-0"
              >
                <Link href={WIZARD_ROUTES.competitions}>
                  Ir para Competições
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : (
            <Tabs
              value={activeCupId}
              onValueChange={setSelectedCupId}
              className="w-full"
            >
              <TabsList className="h-auto flex flex-wrap justify-start gap-1.5 bg-card/60 border border-border/60 p-1 mb-3">
                {cups.map((cup) => {
                  const cupVal = validation.cupPrizeValidations[cup.id];
                  const prize =
                    config.cupPrizesByCup[cup.id] ??
                    createDefaultCupPrizeConfig(cup);
                  const hasCupError = Boolean(
                    cupVal &&
                      (cupVal.hasChampionZeroError ||
                        cupVal.hasRunnerUpZeroError ||
                        cupVal.hasSemifinalistZeroError),
                  );

                  return (
                    <TabsTrigger
                      key={cup.id}
                      value={cup.id}
                      className="gap-2 px-3 py-1.5 text-xs font-heading font-bold uppercase tracking-wider cursor-pointer data-[state=active]:bg-background data-[state=active]:text-secondary"
                    >
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: cup.color }}
                      />
                      <span className={cn(!prize.enabled && "opacity-60")}>
                        {cup.name}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        ({cup.totalSlots})
                      </span>
                      {hasCupError && (
                        <>
                          <AlertTriangle
                            className="size-3.5 text-destructive shrink-0"
                            aria-hidden="true"
                          />
                          <span className="sr-only">Possui valor zerado</span>
                        </>
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>

              {cups.map((cup) => {
                const prize =
                  config.cupPrizesByCup[cup.id] ??
                  createDefaultCupPrizeConfig(cup);
                const cupTotal = computeCupPrizeTotal(cup, prize);
                // Regra: FIN-PRZ-01, A06-12, T02-06 — usa chave eliminatória efetiva (>= 4)
                const cupHasSemifinals = hasCupSemifinals(cup);
                const cupVal = validation.cupPrizeValidations[cup.id];

                return (
                  <TabsContent
                    key={cup.id}
                    value={cup.id}
                    className="mt-0 rounded-lg border border-border/60 bg-card/40 p-4 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/40">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="size-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cup.color }}
                        />
                        <span className="font-heading font-bold text-sm text-foreground">
                          {cup.name}
                        </span>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm bg-secondary/10 text-secondary border border-secondary/30">
                          {CUP_CATEGORY_LABELS[cup.category]}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {CUP_FORMAT_LABELS[cup.cupFormat]} • {cup.totalSlots}{" "}
                          times
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <label
                          htmlFor={`step3-cup-enable-${cup.id}`}
                          className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground cursor-pointer"
                        >
                          <span>Premiar esta copa</span>
                          <Switch
                            id={`step3-cup-enable-${cup.id}`}
                            checked={prize.enabled}
                            onCheckedChange={(enabled) =>
                              onUpdateCupPrize(cup.id, { enabled })
                            }
                            className="border border-border/80 data-[state=unchecked]:bg-muted data-[state=checked]:bg-secondary data-[state=checked]:border-secondary"
                          />
                        </label>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onResetCupPrize(cup.id)}
                          className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                        >
                          <RotateCcw
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          Padrão
                        </Button>
                      </div>
                    </div>

                    {!prize.enabled ? (
                      <p className="text-xs text-muted-foreground py-2">
                        Premiação desativada para{" "}
                        <strong className="text-foreground">{cup.name}</strong>.
                        Ative o controle acima para definir valores de campeão e
                        fases finais.
                      </p>
                    ) : (
                      <>
                        <div
                          className={cn(
                            "grid grid-cols-1 gap-4",
                            cupHasSemifinals
                              ? "md:grid-cols-3"
                              : "md:grid-cols-2",
                          )}
                        >
                          <div className="flex flex-col gap-2">
                            <Label
                              htmlFor={`step3-cup-champion-${cup.id}`}
                              className="text-[10px] font-bold text-secondary uppercase tracking-widest"
                            >
                              Campeão
                            </Label>
                            <CurrencyAmountInput
                              id={`step3-cup-champion-${cup.id}`}
                              value={prize.championAmount}
                              onChange={(championAmount) =>
                                onUpdateCupPrize(cup.id, { championAmount })
                              }
                              currencySymbol={activeSymbol}
                              prefixSign="+"
                              tone="secondary"
                              invalid={Boolean(cupVal?.hasChampionZeroError)}
                              describedBy={
                                cupVal?.hasChampionZeroError
                                  ? `step3-cup-champion-error-${cup.id}`
                                  : undefined
                              }
                              compact
                            />
                            {cupVal?.hasChampionZeroError && (
                              <p
                                id={`step3-cup-champion-error-${cup.id}`}
                                role="alert"
                                className="text-[11px] text-destructive"
                              >
                                Informe um valor positivo para o campeão.
                              </p>
                            )}
                          </div>

                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <Label
                                htmlFor={`step3-cup-runnerup-${cup.id}`}
                                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                              >
                                Vice-Campeão
                              </Label>
                              <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                                Opcional
                              </span>
                            </div>
                            <OptionalCurrencyAmountInput
                              id={`step3-cup-runnerup-${cup.id}`}
                              value={prize.runnerUpAmount}
                              onChange={(runnerUpAmount) =>
                                onUpdateCupPrize(cup.id, { runnerUpAmount })
                              }
                              currencySymbol={activeSymbol}
                              prefixSign="+"
                              placeholder="Sem prêmio para vice"
                              invalid={Boolean(cupVal?.hasRunnerUpZeroError)}
                              describedBy={
                                cupVal?.hasRunnerUpZeroError
                                  ? `step3-cup-runnerup-error-${cup.id}`
                                  : undefined
                              }
                              clearLabel={`Limpar prêmio de vice em ${cup.name}`}
                              compact
                            />
                            {cupVal?.hasRunnerUpZeroError && (
                              <p
                                id={`step3-cup-runnerup-error-${cup.id}`}
                                role="alert"
                                className="text-[11px] text-destructive"
                              >
                                Informe um valor positivo ou limpe o campo.
                              </p>
                            )}
                          </div>

                          {cupHasSemifinals && (
                            <div className="flex flex-col gap-2">
                              <div className="flex items-center justify-between gap-2">
                                <Label
                                  htmlFor={`step3-cup-semi-${cup.id}`}
                                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                                >
                                  Semifinalistas (×2)
                                </Label>
                                <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                                  Opcional
                                </span>
                              </div>
                              <OptionalCurrencyAmountInput
                                id={`step3-cup-semi-${cup.id}`}
                                value={prize.semifinalistAmount}
                                onChange={(semifinalistAmount) =>
                                  onUpdateCupPrize(cup.id, {
                                    semifinalistAmount,
                                  })
                                }
                                currencySymbol={activeSymbol}
                                prefixSign="+"
                                placeholder="Sem prêmio na semi"
                                invalid={Boolean(
                                  cupVal?.hasSemifinalistZeroError,
                                )}
                                describedBy={
                                  cupVal?.hasSemifinalistZeroError
                                    ? `step3-cup-semi-error-${cup.id}`
                                    : undefined
                                }
                                clearLabel={`Limpar prêmio de semifinalistas em ${cup.name}`}
                                compact
                              />
                              {cupVal?.hasSemifinalistZeroError && (
                                <p
                                  id={`step3-cup-semi-error-${cup.id}`}
                                  role="alert"
                                  className="text-[11px] text-destructive"
                                >
                                  Informe um valor positivo ou limpe o campo.
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/40 text-xs tabular-nums">
                          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                            Total em premiação ({cup.name})
                          </span>
                          <span className="font-heading font-black text-sm text-secondary">
                            {formatCurrencyAmount(cupTotal, activeSymbol)}
                          </span>
                        </div>
                      </>
                    )}
                  </TabsContent>
                );
              })}
            </Tabs>
          )}
        </div>
      )}
    </div>
  );
}
