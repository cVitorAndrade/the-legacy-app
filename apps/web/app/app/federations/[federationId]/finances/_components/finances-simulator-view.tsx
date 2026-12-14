"use client";

import {
  AlertTriangle,
  Award,
  Calculator,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import { getPlayerPositionStyle } from "../../../../../../lib/utils";
import { CurrencyAmountInput } from "../../../new/_shared/currency-amount-input";
import {
  formatFinanceCompact,
  formatFinanceCurrency,
  formatSignedFinanceCurrency,
  PROJECTION_SCENARIO_META,
  type ClubPayrollSummary,
  type DepartureActionType,
  type FederationFinancePolicy,
  type LedgerBalanceSummary,
  type ProjectionScenarioId,
  type SeasonProjectionResult,
  type TransferAcquisitionType,
  type TransferSimulationResult,
} from "./finance-engine";

interface FinancesSimulatorViewProps {
  policy: FederationFinancePolicy;
  balances: LedgerBalanceSummary;
  payroll: ClubPayrollSummary;
  projectionScenario: ProjectionScenarioId;
  onProjectionScenarioChange: (scenario: ProjectionScenarioId) => void;
  projectedFinalPosition: number;
  onProjectedFinalPositionChange: (pos: number) => void;
  projectedCupStage: "none" | "semifinalist" | "runner_up" | "champion";
  onProjectedCupStageChange: (
    stage: "none" | "semifinalist" | "runner_up" | "champion",
  ) => void;
  seasonProjection: SeasonProjectionResult;
  simPurchasePrice: number;
  onSimPurchasePriceChange: (amount: number) => void;
  simTargetOverall: number;
  onSimTargetOverallChange: (ovr: number) => void;
  simAcquisitionType: TransferAcquisitionType;
  onSimAcquisitionTypeChange: (type: TransferAcquisitionType) => void;
  simDepartingIds: string[];
  simDepartureActionById: Record<string, DepartureActionType>;
  simCustomSalePriceById: Record<string, number>;
  onToggleSimDepartingPlayer: (playerId: string) => void;
  onSetSimDepartureAction: (
    playerId: string,
    action: DepartureActionType,
  ) => void;
  onSetSimCustomSalePrice: (playerId: string, price: number) => void;
  onResetSimulator: () => void;
  transferSimulation: TransferSimulationResult;
}

export function FinancesSimulatorView({
  policy,
  balances,
  payroll,
  projectionScenario,
  onProjectionScenarioChange,
  projectedFinalPosition,
  onProjectedFinalPositionChange,
  projectedCupStage,
  onProjectedCupStageChange,
  seasonProjection,
  simPurchasePrice,
  onSimPurchasePriceChange,
  simTargetOverall,
  onSimTargetOverallChange,
  simAcquisitionType,
  onSimAcquisitionTypeChange,
  simDepartingIds,
  simDepartureActionById,
  simCustomSalePriceById,
  onToggleSimDepartingPlayer,
  onSetSimDepartureAction,
  onSetSimCustomSalePrice,
  onResetSimulator,
  transferSimulation,
}: FinancesSimulatorViewProps) {
  const symbol = policy.currencySymbol;
  const departingSet = new Set(simDepartingIds);

  const verdictStyle =
    transferSimulation.verdict === "viable"
      ? {
          border: "border-primary/50 bg-primary/10",
          badge: "border-primary/50 bg-primary/15 text-primary",
          label: "Operação Viável",
          Icon: CheckCircle2,
        }
      : transferSimulation.verdict === "caution"
        ? {
            border: "border-quaternary/55 bg-quaternary/10",
            badge: "border-quaternary/55 bg-quaternary/15 text-quaternary",
            label: "Viável com Atenção",
            Icon: AlertTriangle,
          }
        : {
            border: "border-tertiary/60 bg-tertiary/12",
            badge: "border-tertiary/60 bg-tertiary/15 text-tertiary",
            label: "Bloqueado pelo Regulamento",
            Icon: ShieldAlert,
          };

  const VerdictIcon = verdictStyle.Icon;

  return (
    <div className="flex flex-col gap-5">
      {/* Bloco 1: Simulador Interativo "E se?" de Mercado & Teto */}
      <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 bg-card/65 px-5 py-4">
          <div className="flex items-start gap-2.5">
            <Calculator
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Simulador &ldquo;Posso Contratar?&rdquo; (Sem Alterar o Ledger)
              </h2>
              <p className="mt-0.5 font-sans text-xs text-muted-foreground">
                Simule lances em leilão, contratações, vendas ou dispensas e
                valide todas as regras da federação antes de operar no mercado.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetSimulator}
            className="h-8 cursor-pointer gap-1.5 border-border/80 bg-background/70 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:border-border hover:text-foreground"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            <span>Zerar Simulação</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.9fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.9fr)]">
          {/* Coluna Esquerda: Controles de Entrada + Saídas */}
          <div className="space-y-5">
            {/* Chegada de Reforço */}
            <div className="space-y-4 rounded-xl border border-border/75 bg-background/60 p-4">
              <div className="flex items-center gap-2">
                <UserPlus
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                  1. Simular Chegada / Lance de Reforço
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label
                    htmlFor="sim-purchase-price"
                    className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    Valor da Compra / Lance
                  </Label>
                  <CurrencyAmountInput
                    id="sim-purchase-price"
                    currencySymbol={symbol}
                    value={simPurchasePrice}
                    onChange={onSimPurchasePriceChange}
                    tone="primary"
                    ariaLabel="Valor simulado da compra ou lance"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="sim-acquisition-type"
                    className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    Modalidade
                  </Label>
                  <Select
                    value={simAcquisitionType}
                    onValueChange={(val) =>
                      onSimAcquisitionTypeChange(val as TransferAcquisitionType)
                    }
                  >
                    <SelectTrigger
                      id="sim-acquisition-type"
                      className="h-10 border-border/80 bg-card text-xs"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                      <SelectItem value="buy">Definitivo / Leilão</SelectItem>
                      <SelectItem value="loan_in">Empréstimo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <Label
                    htmlFor="sim-target-ovr"
                    className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    Overall (OVR) do Alvo PES 6
                  </Label>
                  <span className="font-mono text-xs font-bold text-primary">
                    OVR {simTargetOverall} →{" "}
                    {formatFinanceCurrency(
                      transferSimulation.targetPlayerRoundSalary,
                      symbol,
                    )}
                    /rod.
                  </span>
                </div>
                <input
                  id="sim-target-ovr"
                  type="range"
                  min={60}
                  max={99}
                  step={1}
                  value={simTargetOverall}
                  onChange={(e) =>
                    onSimTargetOverallChange(Number.parseInt(e.target.value, 10))
                  }
                  className="h-2 w-full cursor-pointer rounded-md accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                  <span>60 (Base)</span>
                  <span>80 (Titular)</span>
                  <span>90 (Craque)</span>
                  <span>99 (Lenda)</span>
                </div>
              </div>
            </div>

            {/* Alívio de Caixa / Folha via Saídas */}
            <div className="space-y-3 rounded-xl border border-border/75 bg-background/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserMinus
                    className="size-4 text-secondary"
                    aria-hidden="true"
                  />
                  <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                    2. Simular Venda ou Dispensa de Atletas ({simDepartingIds.length})
                  </h3>
                </div>
                {policy.playerReleaseRefundMode === "percentage" && (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    Dispensa devolve {policy.playerReleaseRefundPct}% do valor
                  </span>
                )}
              </div>

              <div className="max-h-64 space-y-2 overflow-y-auto pr-1 scrollbar-thin">
                {payroll.players.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border/75 bg-card/40 px-4 py-6 text-center font-sans text-xs text-muted-foreground">
                    Nenhum atleta vinculado ao elenco para simular vendas ou
                    dispensas.
                  </p>
                ) : (
                  payroll.players.map((player) => {
                  const isChecked = departingSet.has(player.playerId);
                  const posStyle = getPlayerPositionStyle(player.position);
                  const action =
                    simDepartureActionById[player.playerId] ?? "sell";
                  const salePrice =
                    simCustomSalePriceById[player.playerId] ??
                    player.marketValue;

                  return (
                    <div
                      key={player.playerId}
                      className={cn(
                        "rounded-lg border p-2.5 transition-colors",
                        isChecked
                          ? "border-secondary/55 bg-secondary/10"
                          : "border-border/65 bg-card/45",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={() =>
                              onToggleSimDepartingPlayer(player.playerId)
                            }
                            aria-label={`Simular saída de ${player.name}`}
                          />
                          <span
                            className={cn(
                              "rounded-sm border px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase",
                              posStyle.bg,
                              posStyle.border,
                              posStyle.text,
                            )}
                          >
                            {player.position}
                          </span>
                          <span className="truncate font-heading text-xs font-black uppercase text-foreground">
                            {player.name}
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                            OVR {player.overall} •{" "}
                            {formatFinanceCompact(player.roundSalary, symbol)}
                            /rod.
                          </span>
                        </label>

                        {isChecked && (
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1">
                              {(
                                [
                                  { id: "sell", label: "Vender" },
                                  { id: "release", label: "Dispensar" },
                                ] as const
                              ).map((mode) => (
                                <button
                                  key={mode.id}
                                  type="button"
                                  aria-pressed={action === mode.id}
                                  onClick={() =>
                                    onSetSimDepartureAction(
                                      player.playerId,
                                      mode.id,
                                    )
                                  }
                                  className={cn(
                                    "cursor-pointer rounded-sm border px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    action === mode.id
                                      ? "border-secondary/60 bg-secondary/15 text-secondary"
                                      : "border-border/75 bg-background/70 text-muted-foreground",
                                  )}
                                >
                                  {mode.label}
                                </button>
                              ))}
                            </div>

                            {action === "sell" && (
                              <CurrencyAmountInput
                                compact
                                currencySymbol={symbol}
                                value={salePrice}
                                onChange={(val) =>
                                  onSetSimCustomSalePrice(player.playerId, val)
                                }
                                ariaLabel={`Preço simulado de venda de ${player.name}`}
                                className="w-36"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
                )}
              </div>
            </div>
          </div>

          {/* Coluna Direita: Veredito em Tempo Real */}
          <div className="flex flex-col gap-4">
            <div
              aria-live="polite"
              className={cn(
                "space-y-4 rounded-2xl border p-5",
                verdictStyle.border,
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-heading text-[10px] font-black uppercase tracking-widest",
                    verdictStyle.badge,
                  )}
                >
                  <VerdictIcon className="size-3.5" aria-hidden="true" />
                  <span>{verdictStyle.label}</span>
                </span>
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  Dry-Run
                </span>
              </div>

              <dl className="space-y-2.5 text-xs tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    Custo compra{" "}
                    {transferSimulation.marketTaxAmount > 0
                      ? `(+ ${policy.marketPurchaseTaxPct}% taxa)`
                      : ""}
                  </dt>
                  <dd className="font-mono font-bold text-tertiary">
                    -{formatFinanceCurrency(transferSimulation.purchaseTotalCost, symbol)}
                  </dd>
                </div>

                {transferSimulation.totalInflow > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">
                      Receita de vendas / dispensas
                    </dt>
                    <dd className="font-mono font-bold text-primary">
                      +{formatFinanceCurrency(transferSimulation.totalInflow, symbol)}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                  <dt className="font-heading font-bold uppercase tracking-wider text-foreground">
                    Novo Caixa Livre
                  </dt>
                  <dd
                    className={cn(
                      "font-heading text-lg font-black",
                      transferSimulation.projectedAvailableBalance >= 0
                        ? "text-primary"
                        : "text-tertiary",
                    )}
                  >
                    {formatFinanceCurrency(
                      transferSimulation.projectedAvailableBalance,
                      symbol,
                    )}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    Nova Folha / Rodada
                  </dt>
                  <dd className="font-mono font-bold text-foreground">
                    {formatFinanceCurrency(
                      transferSimulation.projectedRoundSalary,
                      symbol,
                    )}
                    {policy.salaryCapEnabled
                      ? ` (${transferSimulation.projectedSalaryCapUsagePercent}% teto)`
                      : ""}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    Variação na Folha
                  </dt>
                  <dd
                    className={cn(
                      "font-mono font-bold",
                      transferSimulation.netRoundSalaryDelta <= 0
                        ? "text-primary"
                        : "text-quaternary",
                    )}
                  >
                    {formatSignedFinanceCurrency(
                      transferSimulation.netRoundSalaryDelta,
                      symbol,
                    )}
                    /rod.
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    Cobertura de Folha Após
                  </dt>
                  <dd className="font-mono font-bold text-secondary">
                    {transferSimulation.projectedPayrollCoverageRounds === null
                      ? "—"
                      : `~${transferSimulation.projectedPayrollCoverageRounds} rodadas`}
                  </dd>
                </div>
              </dl>

              <ul className="space-y-1.5 border-t border-border/60 pt-3">
                {transferSimulation.reasons.map((reason) => (
                  <li
                    key={reason}
                    className="flex items-start gap-2 font-sans text-[11px] leading-relaxed text-foreground/90"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-current"
                    />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Bloco 2: Projeção de Fechamento + Mapa de Bônus/Premiações */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* Projeção da Temporada */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-secondary" aria-hidden="true" />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Projeção de Fechamento ({seasonProjection.remainingRounds} rod.
                restantes)
              </h2>
            </div>
            <span className="font-mono text-[10px] text-muted-foreground">
              Aproveit. est. {seasonProjection.expectedWinRatePct}%
            </span>
          </div>

          <div className="space-y-4 p-5">
            {/* Seletor de Cenário */}
            <div
              role="group"
              aria-label="Selecionar cenário de projeção da temporada"
              className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              {PROJECTION_SCENARIO_META.map((item) => {
                const isActive = projectionScenario === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onProjectionScenarioChange(item.id)}
                    className={cn(
                      "cursor-pointer rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "border-primary/60 bg-primary/14"
                        : "border-border/75 bg-background/60 hover:border-border",
                    )}
                  >
                    <p
                      className={cn(
                        "font-heading text-xs font-black uppercase tracking-wider",
                        isActive ? "text-primary" : "text-foreground",
                      )}
                    >
                      {item.label}
                    </p>
                    <p className="mt-0.5 font-sans text-[11px] leading-snug text-muted-foreground">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Meta de Posição + Copa */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="proj-position-select"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Colocação Projetada na Divisão
                </Label>
                <Select
                  value={String(projectedFinalPosition)}
                  onValueChange={(val) =>
                    onProjectedFinalPositionChange(Number.parseInt(val, 10))
                  }
                >
                  <SelectTrigger
                    id="proj-position-select"
                    className="h-9 border-border/80 bg-background/85 text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((pos) => (
                      <SelectItem key={pos} value={String(pos)}>
                        {pos}º lugar na divisão
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="proj-cup-select"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Campanha na Copa
                </Label>
                <Select
                  value={projectedCupStage}
                  onValueChange={(val) =>
                    onProjectedCupStageChange(
                      val as "none" | "semifinalist" | "runner_up" | "champion",
                    )
                  }
                >
                  <SelectTrigger
                    id="proj-cup-select"
                    className="h-9 border-border/80 bg-background/85 text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                    <SelectItem value="none">Eliminação precoce</SelectItem>
                    <SelectItem value="semifinalist">Semifinalista</SelectItem>
                    <SelectItem value="runner_up">Vice-Campeão</SelectItem>
                    <SelectItem value="champion">Campeão da Copa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* DRE Projetado */}
            <dl className="space-y-2 rounded-xl border border-border/75 bg-background/65 p-4 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Caixa Livre Atual</dt>
                <dd className="font-mono font-bold text-foreground">
                  {formatFinanceCurrency(balances.availableBalance, symbol)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">
                  (+) Bônus estimados de partidas
                </dt>
                <dd className="font-mono font-bold text-primary">
                  +{formatFinanceCurrency(seasonProjection.projectedMatchBonuses, symbol)}
                </dd>
              </div>
              {seasonProjection.projectedFixedRevenue > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (+) Receita fixa ({seasonProjection.remainingRounds} rod.)
                  </dt>
                  <dd className="font-mono font-bold text-primary">
                    +{formatFinanceCurrency(seasonProjection.projectedFixedRevenue, symbol)}
                  </dd>
                </div>
              )}
              {seasonProjection.projectedPositionPrize > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (+) Prêmio por {projectedFinalPosition}º na Liga
                  </dt>
                  <dd className="font-mono font-bold text-secondary">
                    +{formatFinanceCurrency(seasonProjection.projectedPositionPrize, symbol)}
                  </dd>
                </div>
              )}
              {seasonProjection.projectedCupPrize > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (+) Premiação de Copa
                  </dt>
                  <dd className="font-mono font-bold text-secondary">
                    +{formatFinanceCurrency(seasonProjection.projectedCupPrize, symbol)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">
                  (-) Folha salarial restante
                </dt>
                <dd className="font-mono font-bold text-tertiary">
                  -{formatFinanceCurrency(seasonProjection.projectedPayrollCost, symbol)}
                </dd>
              </div>
              {seasonProjection.projectedNegativeFines > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (-) Multas estimadas por saldo negativo
                  </dt>
                  <dd className="font-mono font-bold text-tertiary">
                    -{formatFinanceCurrency(seasonProjection.projectedNegativeFines, symbol)}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                <dt className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                  Saldo Projetado no Fechamento
                </dt>
                <dd
                  className={cn(
                    "font-heading text-xl font-black",
                    seasonProjection.projectedEndBalance >= 0
                      ? "text-primary"
                      : "text-tertiary",
                  )}
                >
                  {formatFinanceCurrency(
                    seasonProjection.projectedEndBalance,
                    symbol,
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Tabela de Bônus e Premiações da Federação */}
        <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-border/75 bg-card/60 px-5 py-4">
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-quaternary" aria-hidden="true" />
              <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Bônus &amp; Premiações da Federação
              </h2>
            </div>
            <span className="font-mono text-[10px] text-muted-foreground">
              {policy.prizePayoutTiming === "on_competition_end"
                ? "Pago ao fim da competição"
                : "Pago no fechamento"}
            </span>
          </div>

          <div className="space-y-4 p-5 text-xs tabular-nums">
            {/* Bônus por Partida */}
            <div className="space-y-2">
              <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Por Partida &amp; Rodada
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {policy.winBonusEnabled && (
                  <div className="rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Vitória
                    </span>
                    <p className="font-mono font-bold text-primary">
                      +{formatFinanceCompact(policy.winBonusAmount, symbol)}
                    </p>
                  </div>
                )}
                {policy.drawBonusEnabled && (
                  <div className="rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Empate
                    </span>
                    <p className="font-mono font-bold text-secondary">
                      +{formatFinanceCompact(policy.drawBonusAmount, symbol)}
                    </p>
                  </div>
                )}
                {policy.goalScoredBonusEnabled && (
                  <div className="rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Por Gol Marcado
                    </span>
                    <p className="font-mono font-bold text-primary">
                      +{formatFinanceCompact(policy.goalScoredBonusAmount, symbol)}
                    </p>
                  </div>
                )}
                {policy.cleanSheetBonusEnabled && (
                  <div className="rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Clean Sheet (0 gols)
                    </span>
                    <p className="font-mono font-bold text-secondary">
                      +{formatFinanceCompact(policy.cleanSheetBonusAmount, symbol)}
                    </p>
                  </div>
                )}
                {policy.fixedRoundRevenueEnabled && (
                  <div className="col-span-2 flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Receita Fixa / Cota de TV por Rodada
                    </span>
                    <span className="font-mono font-bold text-primary">
                      +{formatFinanceCurrency(policy.fixedRoundRevenueAmount, symbol)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Premiações de Liga */}
            {policy.positionPrizesEnabled &&
              policy.divisionPositionPrizes.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Classificação Final da Divisão
                  </h3>
                  <div className="space-y-1.5">
                    {policy.divisionPositionPrizes.map((tier) => (
                      <div
                        key={tier.id}
                        className="flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2"
                      >
                        <span className="font-heading text-[11px] font-bold uppercase text-foreground">
                          {tier.positionFrom === tier.positionTo
                            ? `${tier.positionFrom}º Lugar`
                            : `${tier.positionFrom}º ao ${tier.positionTo}º Lugar`}
                        </span>
                        <span className="font-mono font-bold text-quaternary">
                          +{formatFinanceCurrency(tier.amount, symbol)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Copas e Individuais */}
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Award className="size-3 text-quaternary" aria-hidden="true" />
                <span>Copas &amp; Prêmios Individuais</span>
              </h3>
              <div className="space-y-1.5">
                {policy.cupPrizesEnabled &&
                  policy.cupPrizes
                    .filter((c) => c.config.enabled)
                    .map((cup) => (
                      <div
                        key={cup.cupId}
                        className="flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2"
                      >
                        <span className="font-sans text-foreground">
                          Campeão {cup.cupName}
                        </span>
                        <span className="font-mono font-bold text-primary">
                          +
                          {formatFinanceCompact(
                            cup.config.championAmount,
                            symbol,
                          )}
                        </span>
                      </div>
                    ))}
                {policy.topScorerPrizeEnabled && (
                  <div className="flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-muted-foreground">
                      Artilheiro da Temporada
                    </span>
                    <span className="font-mono font-bold text-quaternary">
                      +{formatFinanceCompact(policy.topScorerPrizeAmount, symbol)}
                    </span>
                  </div>
                )}
                {policy.bestGoalkeeperPrizeEnabled && (
                  <div className="flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-muted-foreground">
                      Luva de Ouro (Melhor Goleiro)
                    </span>
                    <span className="font-mono font-bold text-secondary">
                      +
                      {formatFinanceCompact(
                        policy.bestGoalkeeperPrizeAmount,
                        symbol,
                      )}
                    </span>
                  </div>
                )}
                {policy.fairPlayPrizeEnabled && (
                  <div className="flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-muted-foreground">
                      Prêmio Fair Play
                    </span>
                    <span className="font-mono font-bold text-primary">
                      +{formatFinanceCompact(policy.fairPlayPrizeAmount, symbol)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
