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
import { MAX_OVR, MAX_SQUAD_SIZE, MIN_OVR, MIN_SQUAD_SIZE } from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { Label } from "@repo/ui/components/ui/label";
import { MonetaryInput } from "@repo/ui/components/ui/monetary-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import { getPlayerPositionStyle } from "../../../../../../lib/utils";
import {
  formatFinanceCompact,
  formatFinanceCurrency,
  formatSignedFinanceCurrency,
  PROJECTION_SCENARIO_META,
  resolveEffectiveDivisionIndividualPrizes,
  resolveEffectiveDivisionMatchBonuses,
  resolvePolicySalaryCapAmount,
  type ClubPayrollSummary,
  type CupProjectionStage,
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
  activeDivisionId: string | null;
  divisionClubsCount: number;
  projectionScenario: ProjectionScenarioId;
  onProjectionScenarioChange: (scenario: ProjectionScenarioId) => void;
  projectedFinalPosition: number;
  onProjectedFinalPositionChange: (pos: number) => void;
  projectedCupStagesByCupId: Record<string, CupProjectionStage>;
  onProjectedCupStageForCupChange: (
    cupId: string,
    stage: CupProjectionStage,
  ) => void;
  seasonProjection: SeasonProjectionResult;
  simIncludeIncomingPlayer: boolean;
  onSimIncludeIncomingPlayerChange: (include: boolean) => void;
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
  activeDivisionId,
  divisionClubsCount,
  projectionScenario,
  onProjectionScenarioChange,
  projectedFinalPosition,
  onProjectedFinalPositionChange,
  projectedCupStagesByCupId,
  onProjectedCupStageForCupChange,
  seasonProjection,
  simIncludeIncomingPlayer,
  onSimIncludeIncomingPlayerChange,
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
  const loansEnabled = policy.loansEnabled ?? true;
  const effectiveSalaryCap = resolvePolicySalaryCapAmount(policy);
  const taxPercent =
    typeof policy.marketPurchaseTaxPercent === "number"
      ? policy.marketPurchaseTaxPercent
      : policy.marketPurchaseTaxPct;
  const refundPercent =
    typeof policy.playerReleaseRefundPercent === "number"
      ? policy.playerReleaseRefundPercent
      : policy.playerReleaseRefundPct;

  const effectiveDivisionBonuses = resolveEffectiveDivisionMatchBonuses(
    policy,
    activeDivisionId,
  );
  const divisionBonusOverride = activeDivisionId
    ? policy.matchBonusOverridesByCompetition?.[activeDivisionId]
    : undefined;

  const effectiveIndividualPrizes = resolveEffectiveDivisionIndividualPrizes(
    policy,
    activeDivisionId,
  );
  const divisionIndividualPrizeOverride = activeDivisionId
    ? policy.individualPrizeOverridesByCompetition?.[activeDivisionId]
    : undefined;

  const hasAnyMatchOrRoundRule =
    effectiveDivisionBonuses.winBonusEnabled ||
    effectiveDivisionBonuses.drawBonusEnabled ||
    effectiveDivisionBonuses.goalScoredBonusEnabled ||
    effectiveDivisionBonuses.cleanSheetBonusEnabled ||
    effectiveDivisionBonuses.lossPenaltyEnabled ||
    (policy.woFineEnabled && policy.woFineAmount > 0) ||
    policy.fixedRoundRevenueEnabled;

  const enabledCups = policy.cupPrizesEnabled
    ? policy.cupPrizes.filter((cup) => cup.config.enabled)
    : [];

  const positionOptions = Array.from(
    { length: Math.max(2, divisionClubsCount) },
    (_, idx) => idx + 1,
  );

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

  const activeIndividualPrizes: Array<{
    key: string;
    label: string;
    amount: number;
    tone: string;
  }> = [
    effectiveIndividualPrizes.topScorerPrizeEnabled
      ? {
          key: "top-scorer",
          label: "Artilheiro da Temporada",
          amount: effectiveIndividualPrizes.topScorerPrizeAmount,
          tone: "text-quaternary",
        }
      : null,
    effectiveIndividualPrizes.bestGoalkeeperPrizeEnabled
      ? {
          key: "best-gk",
          label: "Luva de Ouro (Melhor Goleiro)",
          amount: effectiveIndividualPrizes.bestGoalkeeperPrizeAmount,
          tone: "text-secondary",
        }
      : null,
    effectiveIndividualPrizes.fairPlayPrizeEnabled
      ? {
          key: "fair-play",
          label: "Prêmio Fair Play",
          amount: effectiveIndividualPrizes.fairPlayPrizeAmount,
          tone: "text-primary",
        }
      : null,
    effectiveIndividualPrizes.topAssisterPrizeEnabled
      ? {
          key: "top-assister",
          label: "Líder de Assistências",
          amount: effectiveIndividualPrizes.topAssisterPrizeAmount,
          tone: "text-secondary",
        }
      : null,
    effectiveIndividualPrizes.mostMotmsPrizeEnabled
      ? {
          key: "most-motms",
          label: "Mais MOTMs (Craque da Partida)",
          amount: effectiveIndividualPrizes.mostMotmsPrizeAmount,
          tone: "text-quaternary",
        }
      : null,
    effectiveIndividualPrizes.highestAvgRatingPrizeEnabled
      ? {
          key: "highest-rating",
          label: "Maior Nota Média",
          amount: effectiveIndividualPrizes.highestAvgRatingPrizeAmount,
          tone: "text-primary",
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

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
                Simule lances em leilão, contratações (incluindo agente livre
                por 0), vendas ou dispensas e valide todas as regras antes de
                operar no mercado.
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserPlus
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                    1. Simular Chegada / Lance de Reforço
                  </h3>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <Checkbox
                    checked={simIncludeIncomingPlayer}
                    onCheckedChange={(checked) =>
                      onSimIncludeIncomingPlayerChange(checked === true)
                    }
                    aria-label="Incluir chegada de reforço ou agente livre na simulação"
                  />
                  <span className="font-sans text-[11px] font-medium text-foreground">
                    Incluir reforço (aceita valor 0 / agente livre)
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label
                    htmlFor="sim-purchase-price"
                    className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    Valor da Compra / Lance (0 = Agente Livre)
                  </Label>
                  <MonetaryInput
                    id="sim-purchase-price"
                    currencySymbol={symbol}
                    value={simPurchasePrice}
                    onChange={onSimPurchasePriceChange}
                    disabled={!simIncludeIncomingPlayer}
                    tone="primary"
                    aria-label="Valor simulado da compra ou lance"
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
                    disabled={!simIncludeIncomingPlayer}
                    value={loansEnabled ? simAcquisitionType : "buy"}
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
                      <SelectItem value="buy">
                        Definitivo / Leilão / Livre
                      </SelectItem>
                      {loansEnabled && (
                        <SelectItem value="loan_in">Empréstimo</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  {!loansEnabled && (
                    <p className="font-mono text-[10px] text-muted-foreground">
                      Empréstimos desativados na federação.
                    </p>
                  )}
                </div>
              </div>

              {/* Regra: Premissa #10 / A15-05 — escala OVR completa 1..99 sem piso 60 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <Label
                    htmlFor="sim-target-ovr"
                    className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    Overall (OVR) do Alvo PES 6 ({MIN_OVR}–{MAX_OVR})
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
                  min={MIN_OVR}
                  max={MAX_OVR}
                  step={1}
                  disabled={!simIncludeIncomingPlayer}
                  value={simTargetOverall}
                  onChange={(e) =>
                    onSimTargetOverallChange(Number.parseInt(e.target.value, 10))
                  }
                  className="h-2 w-full cursor-pointer rounded-md accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                />
                <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                  <span>{MIN_OVR} (Mín.)</span>
                  <span>50 (Base)</span>
                  <span>75 (Titular)</span>
                  <span>90 (Craque)</span>
                  <span>{MAX_OVR} (Lenda)</span>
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
                    2. Simular Venda ou Dispensa de Atletas (
                    {simDepartingIds.length})
                  </h3>
                </div>
                {policy.playerReleaseRefundMode === "percentage" && (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    Dispensa devolve {refundPercent}% da base válida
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
                    const isRestrictedLoan =
                      player.isOnLoan || player.isLoanedOut;
                    const isChecked =
                      !isRestrictedLoan && departingSet.has(player.playerId);
                    const posStyle = getPlayerPositionStyle(player.position);
                    const action =
                      simDepartureActionById[player.playerId] ?? "sell";
                    // Regra: FIN-VAL-01 / A15-05 — inicia venda em 0 quando tabela OVR desligada e sem custo de aquisição
                    const defaultSalePrice = player.resolvedMarketValue ?? 0;
                    const salePrice =
                      simCustomSalePriceById[player.playerId] ??
                      defaultSalePrice;

                    return (
                      <div
                        key={player.playerId}
                        className={cn(
                          "rounded-lg border p-2.5 transition-colors",
                          isRestrictedLoan
                            ? "border-border/55 bg-background/40 opacity-70"
                            : isChecked
                              ? "border-secondary/55 bg-secondary/10"
                              : "border-border/65 bg-card/45",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            className={cn(
                              "flex min-w-0 items-center gap-2.5",
                              isRestrictedLoan
                                ? "cursor-not-allowed"
                                : "cursor-pointer",
                            )}
                          >
                            <Checkbox
                              checked={isChecked}
                              disabled={isRestrictedLoan}
                              onCheckedChange={() => {
                                if (!isRestrictedLoan) {
                                  onToggleSimDepartingPlayer(player.playerId);
                                }
                              }}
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

                          {isRestrictedLoan ? (
                            <span className="rounded-sm border border-quaternary/45 bg-quaternary/10 px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider text-quaternary">
                              {player.isLoanedOut
                                ? "Cedido • Inegociável"
                                : "Emprestado • Inegociável"}
                            </span>
                          ) : (
                            isChecked && (
                              <div className="flex flex-wrap items-center gap-2">
                                <div
                                  role="group"
                                  aria-label={`Ação de saída para ${player.name}`}
                                  className="flex items-center gap-1"
                                >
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

                                {action === "sell" ? (
                                  <MonetaryInput
                                    compact
                                    currencySymbol={symbol}
                                    value={salePrice}
                                    onChange={(val) =>
                                      onSetSimCustomSalePrice(
                                        player.playerId,
                                        val,
                                      )
                                    }
                                    aria-label={`Preço simulado de venda de ${player.name}`}
                                    className="w-36"
                                  />
                                ) : (
                                  player.resolvedMarketValue === null && (
                                    <span className="font-mono text-[10px] text-muted-foreground">
                                      Reembolso: 0 (Livre)
                                    </span>
                                  )
                                )}
                              </div>
                            )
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
                      ? `(+ ${taxPercent}% taxa)`
                      : ""}
                  </dt>
                  <dd className="font-mono font-bold text-tertiary">
                    -
                    {formatFinanceCurrency(
                      transferSimulation.purchaseTotalCost,
                      symbol,
                    )}
                  </dd>
                </div>

                {transferSimulation.totalInflow > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">
                      Receita de vendas / dispensas
                    </dt>
                    <dd className="font-mono font-bold text-primary">
                      +
                      {formatFinanceCurrency(
                        transferSimulation.totalInflow,
                        symbol,
                      )}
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
                    {effectiveSalaryCap !== null
                      ? ` (${transferSimulation.projectedSalaryCapUsagePercent}% teto)`
                      : ""}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Variação na Folha</dt>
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
                    Elenco Projetado (PES 6)
                  </dt>
                  <dd
                    className={cn(
                      "font-mono font-bold",
                      transferSimulation.projectedSquadCount > MAX_SQUAD_SIZE
                        ? "text-tertiary"
                        : transferSimulation.projectedSquadCount <
                            MIN_SQUAD_SIZE
                          ? "text-quaternary"
                          : "text-foreground",
                    )}
                  >
                    {transferSimulation.projectedSquadCount} / {MAX_SQUAD_SIZE}{" "}
                    atletas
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

            {/* Meta de Posição (1..division.clubsCount) + Todas as Copas Reais */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="proj-position-select"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Colocação Projetada na Divisão (1º ao {positionOptions.length}
                  º)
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
                    {positionOptions.map((pos) => (
                      <SelectItem key={pos} value={String(pos)}>
                        {pos}º lugar na divisão
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {enabledCups.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {enabledCups.map((cup) => {
                    const currentStage =
                      projectedCupStagesByCupId[cup.cupId] ?? "none";
                    const canPickSemi =
                      cup.hasSemifinals &&
                      cup.config.semifinalistAmount !== null;
                    const canPickRunnerUp = cup.config.runnerUpAmount !== null;
                    const selectId = `proj-cup-select-${cup.cupId}`;

                    return (
                      <div key={cup.cupId} className="space-y-1.5">
                        <Label
                          htmlFor={selectId}
                          className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                        >
                          Campanha — {cup.cupName}
                        </Label>
                        <Select
                          value={currentStage}
                          onValueChange={(val) =>
                            onProjectedCupStageForCupChange(
                              cup.cupId,
                              val as CupProjectionStage,
                            )
                          }
                        >
                          <SelectTrigger
                            id={selectId}
                            className="h-9 border-border/80 bg-background/85 text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                            <SelectItem value="none">
                              Sem premiação / eliminação precoce
                            </SelectItem>
                            {canPickSemi && (
                              <SelectItem value="semifinalist">
                                Semifinalista (
                                {formatFinanceCompact(
                                  cup.config.semifinalistAmount ?? 0,
                                  symbol,
                                )}
                                )
                              </SelectItem>
                            )}
                            {canPickRunnerUp && (
                              <SelectItem value="runner_up">
                                Vice-Campeão (
                                {formatFinanceCompact(
                                  cup.config.runnerUpAmount ?? 0,
                                  symbol,
                                )}
                                )
                              </SelectItem>
                            )}
                            <SelectItem value="champion">
                              Campeão (
                              {formatFinanceCompact(
                                cup.config.championAmount,
                                symbol,
                              )}
                              )
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-border/75 bg-background/50 px-3 py-2 font-sans text-[11px] text-muted-foreground">
                  Nenhuma copa com premiação financeira ativa nesta temporada.
                </p>
              )}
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
                  Bônus / penalidades de partidas
                </dt>
                <dd
                  className={cn(
                    "font-mono font-bold",
                    seasonProjection.projectedMatchBonuses >= 0
                      ? "text-primary"
                      : "text-tertiary",
                  )}
                >
                  {formatSignedFinanceCurrency(
                    seasonProjection.projectedMatchBonuses,
                    symbol,
                  )}
                </dd>
              </div>
              {seasonProjection.projectedFixedRevenue > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (+) Receita fixa ({seasonProjection.remainingRounds} rod.)
                  </dt>
                  <dd className="font-mono font-bold text-primary">
                    +
                    {formatFinanceCurrency(
                      seasonProjection.projectedFixedRevenue,
                      symbol,
                    )}
                  </dd>
                </div>
              )}
              {seasonProjection.projectedPositionPrize > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (+) Prêmio por {projectedFinalPosition}º na Liga
                  </dt>
                  <dd className="font-mono font-bold text-secondary">
                    +
                    {formatFinanceCurrency(
                      seasonProjection.projectedPositionPrize,
                      symbol,
                    )}
                  </dd>
                </div>
              )}
              {seasonProjection.projectedCupPrize > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (+) Premiação de Copas
                  </dt>
                  <dd className="font-mono font-bold text-secondary">
                    +
                    {formatFinanceCurrency(
                      seasonProjection.projectedCupPrize,
                      symbol,
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">
                  (-) Folha salarial restante
                </dt>
                <dd className="font-mono font-bold text-tertiary">
                  -
                  {formatFinanceCurrency(
                    seasonProjection.projectedPayrollCost,
                    symbol,
                  )}
                </dd>
              </div>
              {seasonProjection.projectedSalaryCapFines > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (-) Multas por excesso de teto salarial (
                    {seasonProjection.remainingRounds} rod.)
                  </dt>
                  <dd className="font-mono font-bold text-tertiary">
                    -
                    {formatFinanceCurrency(
                      seasonProjection.projectedSalaryCapFines,
                      symbol,
                    )}
                  </dd>
                </div>
              )}
              {seasonProjection.projectedNegativeFines > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">
                    (-) Multas por saldo contábil negativo (rodada a rodada)
                  </dt>
                  <dd className="font-mono font-bold text-tertiary">
                    -
                    {formatFinanceCurrency(
                      seasonProjection.projectedNegativeFines,
                      symbol,
                    )}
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
            {/* Bônus por Partida (respeitando overrides da divisão + lossPenalty + woFine) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Por Partida &amp; Rodada
                </h3>
                {divisionBonusOverride?.mode === "custom" && (
                  <span className="rounded-sm border border-secondary/45 bg-secondary/12 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-secondary">
                    Override da Divisão
                  </span>
                )}
                {divisionBonusOverride?.mode === "disabled" && (
                  <span className="rounded-sm border border-border/80 bg-muted/60 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-muted-foreground">
                    Bônus desativados nesta divisão
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {effectiveDivisionBonuses.winBonusEnabled && (
                  <div className="rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Vitória
                    </span>
                    <p className="font-mono font-bold text-primary">
                      +
                      {formatFinanceCompact(
                        effectiveDivisionBonuses.winBonusAmount,
                        symbol,
                      )}
                    </p>
                  </div>
                )}
                {effectiveDivisionBonuses.drawBonusEnabled && (
                  <div className="rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Empate
                    </span>
                    <p className="font-mono font-bold text-secondary">
                      +
                      {formatFinanceCompact(
                        effectiveDivisionBonuses.drawBonusAmount,
                        symbol,
                      )}
                    </p>
                  </div>
                )}
                {effectiveDivisionBonuses.goalScoredBonusEnabled && (
                  <div className="rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Por Gol Marcado
                    </span>
                    <p className="font-mono font-bold text-primary">
                      +
                      {formatFinanceCompact(
                        effectiveDivisionBonuses.goalScoredBonusAmount,
                        symbol,
                      )}
                    </p>
                  </div>
                )}
                {effectiveDivisionBonuses.cleanSheetBonusEnabled && (
                  <div className="rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Clean Sheet (0 gols)
                    </span>
                    <p className="font-mono font-bold text-secondary">
                      +
                      {formatFinanceCompact(
                        effectiveDivisionBonuses.cleanSheetBonusAmount,
                        symbol,
                      )}
                    </p>
                  </div>
                )}
                {effectiveDivisionBonuses.lossPenaltyEnabled && (
                  <div className="rounded-lg border border-tertiary/40 bg-tertiary/8 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Penalidade por Derrota
                    </span>
                    <p className="font-mono font-bold text-tertiary">
                      -
                      {formatFinanceCompact(
                        effectiveDivisionBonuses.lossPenaltyAmount,
                        symbol,
                      )}
                    </p>
                  </div>
                )}
                {policy.woFineEnabled && policy.woFineAmount > 0 && (
                  <div className="rounded-lg border border-tertiary/40 bg-tertiary/8 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Multa por W.O. (compulsória)
                    </span>
                    <p className="font-mono font-bold text-tertiary">
                      -{formatFinanceCompact(policy.woFineAmount, symbol)}
                    </p>
                  </div>
                )}
                {policy.fixedRoundRevenueEnabled && (
                  <div className="col-span-2 flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2">
                    <span className="text-[10px] text-muted-foreground">
                      Receita Fixa / Cota de TV por Rodada
                    </span>
                    <span className="font-mono font-bold text-primary">
                      +
                      {formatFinanceCurrency(
                        policy.fixedRoundRevenueAmount,
                        symbol,
                      )}
                    </span>
                  </div>
                )}
                {!hasAnyMatchOrRoundRule && (
                  <p className="col-span-2 rounded-lg border border-dashed border-border/75 bg-background/50 px-3 py-2 font-sans text-[11px] text-muted-foreground">
                    Nenhum bônus, penalidade ou cota fixa por partida ativo
                    nesta divisão.
                  </p>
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

            {/* Copas (todas as fases reais) e Todos os 6 Prêmios Individuais (respeitando overrides por divisão) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h3 className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Award className="size-3 text-quaternary" aria-hidden="true" />
                  <span>Copas &amp; Prêmios Individuais</span>
                </h3>
                {divisionIndividualPrizeOverride?.mode === "custom" && (
                  <span className="rounded-sm border border-secondary/45 bg-secondary/12 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-secondary">
                    Override da Divisão
                  </span>
                )}
                {divisionIndividualPrizeOverride?.mode === "disabled" && (
                  <span className="rounded-sm border border-border/80 bg-muted/60 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-muted-foreground">
                    Prêmios individuais desativados nesta divisão
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {enabledCups.map((cup) => (
                  <div
                    key={cup.cupId}
                    className="space-y-1 rounded-lg border border-border/65 bg-background/60 px-3 py-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-sans font-medium text-foreground">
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
                    {cup.config.runnerUpAmount !== null && (
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Vice-Campeão {cup.cupName}</span>
                        <span className="font-mono font-semibold text-secondary">
                          +
                          {formatFinanceCompact(
                            cup.config.runnerUpAmount,
                            symbol,
                          )}
                        </span>
                      </div>
                    )}
                    {cup.hasSemifinals &&
                      cup.config.semifinalistAmount !== null && (
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>Semifinalista {cup.cupName}</span>
                          <span className="font-mono font-semibold text-quaternary">
                            +
                            {formatFinanceCompact(
                              cup.config.semifinalistAmount,
                              symbol,
                            )}
                          </span>
                        </div>
                      )}
                  </div>
                ))}

                {activeIndividualPrizes.map((prize) => (
                  <div
                    key={prize.key}
                    className="flex items-center justify-between rounded-lg border border-border/65 bg-background/60 px-3 py-2"
                  >
                    <span className="text-muted-foreground">{prize.label}</span>
                    <span className={cn("font-mono font-bold", prize.tone)}>
                      +{formatFinanceCompact(prize.amount, symbol)}
                    </span>
                  </div>
                ))}

                {enabledCups.length === 0 &&
                  activeIndividualPrizes.length === 0 && (
                    <p className="font-sans text-[11px] text-muted-foreground">
                      Nenhuma premiação de copa ou prêmio individual ativo nesta
                      temporada.
                    </p>
                  )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
