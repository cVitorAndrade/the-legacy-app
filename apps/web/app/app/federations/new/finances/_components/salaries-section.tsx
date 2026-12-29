"use client";

import {
  MAX_SALARY_CAP_POINTS_DEDUCTION,
  MIN_SALARY_CAP_POINTS_DEDUCTION,
} from "@repo/contracts";
import {
  AlertTriangle,
  ArrowLeftRight,
  Ban,
  Banknote,
  CalendarClock,
  Gauge,
  Info,
  Plus,
  Receipt,
  RotateCcw,
  Trash2,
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
  type LoanSalaryPayer,
  type OvrSalaryTier,
  type SalaryCapExceedAction,
} from "./finances-types";
import {
  formatOvrRange,
  type FinancesValidationSummary,
} from "./finances-validation";
import { OvrBoundInput, resolveOvrTierBadge } from "./ovr-bound-input";

interface SalariesSectionProps {
  config: FinancesConfig;
  loansEnabled: boolean;
  validation: FinancesValidationSummary;
  onUpdateConfig: (patch: Partial<FinancesConfig>) => void;
  onAddOvrTier: () => void;
  onUpdateOvrTier: (
    tierId: string,
    patch: Partial<Omit<OvrSalaryTier, "id">>,
  ) => void;
  onRemoveOvrTier: (tierId: string) => void;
  onResetOvrTiers: () => void;
}

const LOAN_PAYER_OPTIONS: ReadonlyArray<{
  value: LoanSalaryPayer;
  title: string;
  description: string;
}> = [
  {
    value: "receiving_club",
    title: "Clube que recebe",
    description:
      "O clube que contrata o atleta por empréstimo assume o salário durante o vínculo.",
  },
  {
    value: "origin_club",
    title: "Clube de origem",
    description:
      "O clube dono dos direitos continua arcando com o salário do jogador emprestado.",
  },
];

const SALARY_CAP_ACTION_OPTIONS: ReadonlyArray<{
  value: SalaryCapExceedAction;
  title: string;
  description: string;
}> = [
  {
    value: "block_signings",
    title: "Bloquear contratações",
    description:
      "Impede lances e compras que fariam a folha ultrapassar o teto (tanto no Leilão de Abertura quanto no Mercado pós-draft).",
  },
  {
    value: "fine",
    title: "Multa por rodada",
    description:
      "Permite ultrapassar o teto, mas debita automaticamente uma multa compulsória a cada rodada fechada acima do limite.",
  },
  {
    value: "points_deduction",
    title: "Perda de pontos",
    description:
      "Desconta pontos na tabela da liga 1× por temporada após o prazo de enquadramento/fechamento de janela.",
  },
];

export function SalariesSection({
  config,
  loansEnabled,
  validation,
  onUpdateConfig,
  onAddOvrTier,
  onUpdateOvrTier,
  onRemoveOvrTier,
  onResetOvrTiers,
}: SalariesSectionProps) {
  const activeSymbol = config.currencySymbol.trim() || "€";
  const tiers = config.ovrSalaryTiers;

  return (
    <SectionCard
      id="step3-salaries"
      title="3. Salários"
      description="Defina se os atletas possuem custo salarial recorrente, as faixas contínuas de OVR (1–99), o modelo de contrato vigente e o teto salarial global da federação."
      icon={<Banknote className="w-4 h-4" />}
      headingLevel="h2"
      badge={
        <span
          className={cn(
            "font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm border",
            config.salariesEnabled
              ? "bg-primary/10 text-primary border-primary/25"
              : "bg-muted text-muted-foreground border-border",
          )}
        >
          {config.salariesEnabled
            ? `${tiers.length} ${tiers.length === 1 ? "faixa" : "faixas"} de OVR`
            : "Desativado"}
        </span>
      }
    >
      <ToggleSettingRow
        id="step3-salaries-enabled"
        title="Jogadores Têm Salário"
        description="Quando ativado, cada jogador gera custo salarial baseado na sua faixa de Overall na assinatura do contrato e libera todas as regras salariais abaixo."
        icon={<Banknote className="size-5" />}
        checked={config.salariesEnabled}
        onCheckedChange={(salariesEnabled) =>
          onUpdateConfig({ salariesEnabled })
        }
      />

      {!config.salariesEnabled ? (
        <div className="flex items-start gap-3 rounded-lg border border-dashed border-border/60 bg-card/30 px-4 py-3.5">
          <Info
            className="size-4 text-muted-foreground shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-xs text-muted-foreground leading-relaxed">
            Folha salarial desativada. Ative o controle acima para configurar a
            tabela contínua de salários por OVR (1–99) e o teto salarial da
            federação.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-200">
          {/* Tabela de faixas de OVR (1..99 contínua, sem buracos — FIN-SAL-01, A08-02) */}
          <div
            id="step3-ovr-table"
            className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                  <Receipt
                    className="w-3.5 h-3.5 text-primary"
                    aria-hidden="true"
                  />
                  Tabela de Faixas de OVR → Salário por Rodada
                </span>
                <p className="text-xs text-muted-foreground">
                  Personalize os intervalos contínuos de OVR ({MIN_PES_OVERALL}–
                  {MAX_PES_OVERALL}) sem buracos nem sobreposição e o salário
                  cobrado por rodada em cada faixa.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetOvrTiers}
                  className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Restaurar padrão
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={onAddOvrTier}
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
                  <TableHead className="px-3 w-32">Nível</TableHead>
                  <TableHead className="px-3">
                    Faixa de OVR (Mín – Máx)
                  </TableHead>
                  <TableHead className="px-3 w-64">
                    Salário por Rodada
                  </TableHead>
                  <TableHead className="px-3 w-14 text-right">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tiers.map((tier, index) => {
                  const badgeStyle = resolveOvrTierBadge(
                    tier.minOverall,
                    tier.maxOverall,
                  );
                  const isInvalid = validation.invalidOvrTierIds.has(tier.id);
                  const isOverlapping = validation.overlappingOvrTierIds.has(
                    tier.id,
                  );
                  const hasIssue = isInvalid || isOverlapping;

                  return (
                    <TableRow
                      key={tier.id}
                      className={cn(
                        "hover:bg-accent/20 hover:text-foreground",
                        hasIssue && "bg-destructive/5 even:bg-destructive/5",
                      )}
                    >
                      <TableCell className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-2 rounded-full shrink-0",
                              hasIssue ? "bg-destructive" : badgeStyle.dot,
                            )}
                          />
                          <span
                            className={cn(
                              "font-heading text-xs font-bold uppercase tracking-wider",
                              hasIssue ? "text-destructive" : badgeStyle.text,
                            )}
                          >
                            {badgeStyle.label}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <OvrBoundInput
                            id={`step3-ovr-min-${tier.id}`}
                            ariaLabel={`OVR mínimo da faixa ${index + 1}`}
                            value={tier.minOverall}
                            invalid={hasIssue}
                            describedBy={
                              hasIssue
                                ? `step3-ovr-error-${tier.id}`
                                : undefined
                            }
                            onChange={(minOverall) =>
                              onUpdateOvrTier(tier.id, { minOverall })
                            }
                          />
                          <span
                            aria-hidden="true"
                            className="font-mono text-xs text-muted-foreground"
                          >
                            até
                          </span>
                          <OvrBoundInput
                            id={`step3-ovr-max-${tier.id}`}
                            ariaLabel={`OVR máximo da faixa ${index + 1}`}
                            value={tier.maxOverall}
                            invalid={hasIssue}
                            describedBy={
                              hasIssue
                                ? `step3-ovr-error-${tier.id}`
                                : undefined
                            }
                            onChange={(maxOverall) =>
                              onUpdateOvrTier(tier.id, { maxOverall })
                            }
                          />
                          {isInvalid && (
                            <span
                              id={`step3-ovr-error-${tier.id}`}
                              role="alert"
                              className="font-mono text-[10px] font-bold uppercase text-destructive"
                            >
                              Intervalo inválido
                            </span>
                          )}
                          {!isInvalid && isOverlapping && (
                            <span
                              id={`step3-ovr-error-${tier.id}`}
                              role="alert"
                              className="font-mono text-[10px] font-bold uppercase text-destructive"
                            >
                              Sobreposta
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="px-3 py-2.5">
                        <CurrencyAmountInput
                          id={`step3-ovr-salary-${tier.id}`}
                          ariaLabel={`Salário por rodada para ${formatOvrRange(tier.minOverall, tier.maxOverall)}`}
                          value={tier.salaryPerRound}
                          onChange={(salaryPerRound) =>
                            onUpdateOvrTier(tier.id, { salaryPerRound })
                          }
                          currencySymbol={activeSymbol}
                          suffix="/rod."
                          compact
                        />
                      </TableCell>

                      <TableCell className="px-3 py-2.5 text-right">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={tiers.length <= 1}
                          onClick={() => onRemoveOvrTier(tier.id)}
                          aria-label={`Remover faixa ${formatOvrRange(tier.minOverall, tier.maxOverall)}`}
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

            {validation.poolOvrGapSummary.uncoveredPlayerCount > 0 ? (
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
                    Bloqueante — buraco frente ao pool:
                  </strong>{" "}
                  {validation.poolOvrGapSummary.uncoveredPlayerCount}{" "}
                  {validation.poolOvrGapSummary.uncoveredPlayerCount === 1
                    ? "atleta da pool"
                    : "atletas da pool"}{" "}
                  em{" "}
                  <strong className="text-foreground">
                    {validation.poolOvrGapSummary.uncoveredRanges
                      .map((gap) => formatOvrRange(gap.min, gap.max))
                      .join(", ")}
                  </strong>{" "}
                  estão sem faixa salarial cadastrada.
                </span>
              </div>
            ) : (
              validation.ovrCoverageGaps.length > 0 &&
              validation.invalidOvrTierIds.size === 0 &&
              validation.overlappingOvrTierIds.size === 0 && (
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
                      {validation.ovrCoverageGaps
                        .map((gap) => formatOvrRange(gap.min, gap.max))
                        .join(", ")}
                    </strong>
                    . Toda a escala OVR 1–99 deve estar coberta sem buracos.
                  </span>
                </div>
              )
            )}
          </div>

          {/* Cobrança padronizada exclusivamente por rodada fechada da divisão (`FIN-SAL-01`, `A08-05`) */}
          <div className="pt-4 border-t border-border/40">
            <div className="flex items-start gap-3 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3">
              <CalendarClock
                className="size-4 text-primary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                  Cobrança Automática a Cada Rodada Fechada da Divisão
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A folha salarial incide automaticamente após cada rodada
                  encerrada da liga/divisão do clube (nunca em rodadas de copa),
                  sincronizada com receita fixa e multa de saldo negativo. O
                  contrato de cada atleta permanece estável durante a temporada
                  e é renovado pelo novo OVR na virada de temporada (ou em nova
                  contratação no mercado).
                </p>
              </div>
            </div>
          </div>

          {/* Empréstimo: quem paga o salário (condicional a Operação & Mercado aberto + empréstimos ativos) */}
          {loansEnabled && (
            <div className="pt-4 border-t border-border/40 flex flex-col gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="sr-only">
                  Configuração condicional de empréstimos
                </span>
                <span className="font-mono text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm bg-secondary/10 text-secondary border border-secondary/30 inline-flex items-center gap-1.5">
                  <ArrowLeftRight className="size-3" aria-hidden="true" />
                  Empréstimos ativos em Operação &amp; Mercado
                </span>
              </div>

              <SelectableOptionGroup
                id="step3-loan-salary-payer-label"
                label="Empréstimo: Quem Paga o Salário"
                labelIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
                accent="secondary"
                gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
              >
                {LOAN_PAYER_OPTIONS.map((option) => (
                  <SelectableOptionCard
                    key={option.value}
                    compact
                    accent="secondary"
                    selected={config.loanSalaryPayer === option.value}
                    onSelect={() =>
                      onUpdateConfig({ loanSalaryPayer: option.value })
                    }
                    title={option.title}
                    description={option.description}
                  />
                ))}
              </SelectableOptionGroup>
            </div>
          )}

          {/* Teto salarial global opcional (`FIN-CAP-01`) */}
          <div
            id="step3-salary-cap"
            className="pt-4 border-t border-border/40 flex flex-col gap-4 scroll-mt-4"
          >
            <ToggleSettingRow
              id="step3-salary-cap-toggle"
              title="Teto Salarial da Federação"
              description="Limite global opcional para a folha salarial por rodada de cada clube (desativado por padrão) e sanção aplicável ao ultrapassar."
              icon={<Gauge className="size-5" />}
              checked={config.salaryCapEnabled}
              onCheckedChange={(salaryCapEnabled) =>
                onUpdateConfig({ salaryCapEnabled })
              }
            />

            {config.salaryCapEnabled && (
              <div className="pl-4 border-l-2 border-quaternary/50 flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
                <div className="flex flex-col gap-2 max-w-sm">
                  <Label
                    htmlFor="step3-salary-cap-amount"
                    className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                  >
                    Valor do Teto Salarial da Federação (por rodada)
                  </Label>
                  <CurrencyAmountInput
                    id="step3-salary-cap-amount"
                    value={config.salaryCapAmount}
                    onChange={(salaryCapAmount) =>
                      onUpdateConfig({ salaryCapAmount })
                    }
                    currencySymbol={activeSymbol}
                    suffix="/rod."
                    tone="primary"
                    invalid={config.salaryCapAmount <= 0}
                    describedBy={
                      config.salaryCapAmount <= 0
                        ? "step3-salary-cap-amount-error"
                        : undefined
                    }
                  />
                  {config.salaryCapAmount <= 0 && (
                    <p
                      id="step3-salary-cap-amount-error"
                      role="alert"
                      className="text-[11px] font-medium text-destructive"
                    >
                      Informe um valor maior que zero para o teto salarial.
                    </p>
                  )}
                </div>

                <SelectableOptionGroup
                  id="step3-salary-cap-action-label"
                  label="Ao Ultrapassar o Teto"
                  labelIcon={<Ban className="w-3.5 h-3.5" />}
                  gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
                >
                  {SALARY_CAP_ACTION_OPTIONS.map((option) => (
                    <SelectableOptionCard
                      key={option.value}
                      compact
                      selected={config.salaryCapExceedAction === option.value}
                      onSelect={() =>
                        onUpdateConfig({ salaryCapExceedAction: option.value })
                      }
                      title={option.title}
                      description={option.description}
                    />
                  ))}
                </SelectableOptionGroup>

                {config.salaryCapExceedAction === "fine" && (
                  <div className="flex flex-col gap-2 max-w-sm motion-safe:animate-in motion-safe:fade-in duration-150">
                    <Label
                      htmlFor="step3-salary-cap-fine"
                      className="text-[10px] font-bold text-destructive uppercase tracking-widest"
                    >
                      Valor da Multa por Rodada
                    </Label>
                    <CurrencyAmountInput
                      id="step3-salary-cap-fine"
                      value={config.salaryCapFineAmount}
                      onChange={(salaryCapFineAmount) =>
                        onUpdateConfig({ salaryCapFineAmount })
                      }
                      currencySymbol={activeSymbol}
                      prefixSign="-"
                      tone="destructive"
                      invalid={config.salaryCapFineAmount <= 0}
                      describedBy={
                        config.salaryCapFineAmount <= 0
                          ? "step3-salary-cap-fine-error"
                          : undefined
                      }
                    />
                    {config.salaryCapFineAmount <= 0 ? (
                      <p
                        id="step3-salary-cap-fine-error"
                        role="alert"
                        className="text-[11px] font-medium text-destructive"
                      >
                        Informe um valor positivo para a multa.
                      </p>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        Multa compulsória debitada na cobrança da rodada
                        enquanto o clube exceder o teto.
                      </p>
                    )}
                  </div>
                )}

                {config.salaryCapExceedAction === "points_deduction" && (
                  <div className="flex flex-col gap-2 max-w-xs motion-safe:animate-in motion-safe:fade-in duration-150">
                    <Label
                      htmlFor="step3-salary-cap-points"
                      className="text-[10px] font-bold text-tertiary uppercase tracking-widest"
                    >
                      Pontos Descontados (1× por temporada)
                    </Label>
                    <NumberStepper
                      id="step3-salary-cap-points"
                      label="Pontos descontados ao ultrapassar teto"
                      value={config.salaryCapPointsDeduction}
                      onChange={(salaryCapPointsDeduction) =>
                        onUpdateConfig({ salaryCapPointsDeduction })
                      }
                      min={MIN_SALARY_CAP_POINTS_DEDUCTION}
                      max={MAX_SALARY_CAP_POINTS_DEDUCTION}
                      suffix="pts"
                      tone="tertiary"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Pontos subtraídos uma única vez por temporada após o prazo
                      de enquadramento / fechamento de janela.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </SectionCard>
  );
}
