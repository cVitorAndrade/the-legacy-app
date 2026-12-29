"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Clock,
  Coins,
  Gavel,
  Percent,
  ShieldAlert,
  Shuffle,
  Timer,
} from "lucide-react";
import {
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MIN_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
} from "@repo/contracts";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  MAX_OPENING_BID_OVR_PERCENT,
  MAX_PICK_TIMER_SECONDS,
  MIN_OPENING_BID_OVR_PERCENT,
  MIN_PICK_TIMER_SECONDS,
  type DraftConfig,
  type DraftTimeoutPolicy,
} from "./draft-types";
import {
  resolveEffectiveOpeningBidMode,
  type DraftFinancesValidationContext,
} from "./draft-validation";

interface DraftTurnRulesSectionProps {
  config: DraftConfig;
  finances: DraftFinancesValidationContext;
  onUpdateConfig: (patch: Partial<DraftConfig>) => void;
}

const TIMEOUT_OPTIONS: ReadonlyArray<{
  value: DraftTimeoutPolicy;
  title: string;
  description: string;
  auctionDescription: string;
}> = [
  {
    value: "auto_pick_best_fit",
    title: "Auto-pick Inteligente",
    description:
      "Seleciona automaticamente o maior OVR disponível que respeita as cotas pendentes do clube.",
    auctionDescription:
      "Nomeia automaticamente o maior OVR disponível elegível pelo piso mínimo para abrir o lote sem travar a sala.",
  },
  {
    value: "auto_pick_random_fit",
    title: "Auto-pick Aleatório",
    description:
      "Sorteia um atleta válido dentre os elegíveis para manter o andamento da sala.",
    auctionDescription:
      "Sorteia um atleta elegível para abrir o lote automaticamente caso o técnico não nomeie dentro do prazo.",
  },
];

export function DraftTurnRulesSection({
  config,
  finances,
  onUpdateConfig,
}: DraftTurnRulesSectionProps) {
  if (config.draftMode === "balanced_auto") {
    return null;
  }

  const isAuctionMode = config.draftMode === "opening_auction";
  const openingBidMode = resolveEffectiveOpeningBidMode(config);
  const fixedOpeningBid = config.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID;
  const openingBidOvrPercent =
    config.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT;
  const minBidIncrement = config.minBidIncrement ?? DEFAULT_MIN_BID_INCREMENT;
  const auctionLotTimerSeconds =
    config.auctionLotTimerSeconds ?? DEFAULT_AUCTION_LOT_TIMER_SECONDS;
  const antiSnipingWindowSec =
    config.auctionAntiSnipingWindowSec ??
    DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC;
  const antiSnipingExtensionSec =
    config.auctionAntiSnipingExtensionSec ??
    DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC;
  const currencySymbol = finances.currencySymbol.trim() || "€";

  return (
    <SectionCard
      id="step5-turn-rules"
      headingLevel="h2"
      title={
        isAuctionMode
          ? "3. Regras de Nomeação, Lote & Piso do Leilão de Abertura"
          : "3. Regras de Turno & Relógio do Draft"
      }
      description={
        isAuctionMode
          ? "O servidor controla autoritativamente os relógios de nomeação e de cada lote, o anti-sniping, o incremento mínimo e o escrow obrigatório de lances."
          : "O servidor controla o relógio autoritativo de cada turno e aplica a ação de contingência caso o tempo expire."
      }
      icon={<Timer className="size-4" />}
      accent="secondary"
      badge={
        <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
          Modo Ao Vivo
        </span>
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/40 px-4 py-3">
        <div className="space-y-0.5">
          <label
            htmlFor="draft-pick-timer-seconds"
            className="font-heading text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5"
          >
            <Clock className="size-3.5 text-secondary" aria-hidden="true" />
            {isAuctionMode
              ? "Tempo limite de nomeação"
              : "Tempo limite por escolha (pick)"}
          </label>
          <p
            id="draft-pick-timer-seconds-desc"
            className="font-sans text-xs tabular-nums text-muted-foreground"
          >
            {isAuctionMode
              ? `Prazo para o técnico da vez indicar o próximo atleta a ir a lote (${MIN_PICK_TIMER_SECONDS}s a ${MAX_PICK_TIMER_SECONDS}s).`
              : `Cronômetro controlado pelo servidor (${MIN_PICK_TIMER_SECONDS}s a ${MAX_PICK_TIMER_SECONDS}s).`}
          </p>
        </div>

        <NumberStepper
          id="draft-pick-timer-seconds"
          describedBy="draft-pick-timer-seconds-desc"
          value={config.pickTimerSeconds}
          onChange={(value) => onUpdateConfig({ pickTimerSeconds: value })}
          min={MIN_PICK_TIMER_SECONDS}
          max={MAX_PICK_TIMER_SECONDS}
          step={15}
          suffix="s"
          tone="secondary"
          label={
            isAuctionMode
              ? "Tempo limite de nomeação em segundos"
              : "Tempo limite por escolha em segundos"
          }
        />
      </div>

      <SelectableOptionGroup
        id="draft-timeout-policy-group"
        label={
          isAuctionMode
            ? "Ação ao Esgotar o Tempo de Nomeação"
            : "Ação ao Esgotar o Tempo"
        }
        accent="secondary"
        gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
      >
        {TIMEOUT_OPTIONS.map((option) => (
          <SelectableOptionCard
            key={option.value}
            selected={config.timeoutPolicy === option.value}
            onSelect={() => onUpdateConfig({ timeoutPolicy: option.value })}
            title={option.title}
            description={
              isAuctionMode ? option.auctionDescription : option.description
            }
            compact
            accent="secondary"
            icon={
              option.value === "auto_pick_best_fit" ? (
                <Bot className="size-4" aria-hidden="true" />
              ) : (
                <Shuffle className="size-4" aria-hidden="true" />
              )
            }
          />
        ))}
      </SelectableOptionGroup>

      {isAuctionMode ? (
        <div className="space-y-4 pt-3 border-t border-border/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-xs font-bold uppercase tracking-widest text-secondary flex items-center gap-1.5">
              <Gavel className="size-3.5" aria-hidden="true" />
              Parâmetros do Lote &amp; Piso do Leilão de Abertura
            </h3>
            <span className="rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
              Escrow Obrigatório • Piso ≥ 1
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Tempo base por lote */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/40 px-4 py-3">
              <div className="space-y-0.5">
                <label
                  htmlFor="draft-auction-lot-timer"
                  className="font-heading text-xs font-bold uppercase tracking-wider text-foreground block"
                >
                  Tempo base por lote
                </label>
                <p
                  id="draft-auction-lot-timer-desc"
                  className="font-sans text-xs tabular-nums text-muted-foreground"
                >
                  Duração inicial de cada disputa de lances (
                  {MIN_OPENING_AUCTION_LOT_TIMER_SECONDS}s a{" "}
                  {MAX_OPENING_AUCTION_LOT_TIMER_SECONDS}s).
                </p>
              </div>
              <NumberStepper
                id="draft-auction-lot-timer"
                describedBy="draft-auction-lot-timer-desc"
                value={auctionLotTimerSeconds}
                onChange={(value) =>
                  onUpdateConfig({ auctionLotTimerSeconds: value })
                }
                min={MIN_OPENING_AUCTION_LOT_TIMER_SECONDS}
                max={MAX_OPENING_AUCTION_LOT_TIMER_SECONDS}
                step={5}
                suffix="s"
                tone="secondary"
                label="Tempo base por lote em segundos"
              />
            </div>

            {/* Incremento mínimo */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/40 px-4 py-3">
              <div className="space-y-0.5">
                <label
                  htmlFor="draft-auction-min-increment"
                  className="font-heading text-xs font-bold uppercase tracking-wider text-foreground block"
                >
                  Incremento mínimo de lance
                </label>
                <p
                  id="draft-auction-min-increment-desc"
                  className="font-sans text-xs text-muted-foreground"
                >
                  Valor inteiro mínimo (≥ 1) acima do lance vigente.
                </p>
              </div>
              <CurrencyAmountInput
                id="draft-auction-min-increment"
                value={minBidIncrement}
                onChange={(value) =>
                  onUpdateConfig({ minBidIncrement: Math.max(1, value) })
                }
                currencySymbol={currencySymbol}
                max={MAX_MONETARY_ENTRY_AMOUNT_NUMBER}
                tone="secondary"
                compact
                invalid={minBidIncrement < 1}
                describedBy="draft-auction-min-increment-desc"
                ariaLabel="Incremento mínimo de lance no leilão de abertura"
                className="w-full sm:w-44 shrink-0"
              />
            </div>

            {/* Anti-sniping janela */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/40 px-4 py-3">
              <div className="space-y-0.5">
                <label
                  htmlFor="draft-auction-sniping-window"
                  className="font-heading text-xs font-bold uppercase tracking-wider text-foreground block"
                >
                  Janela de anti-sniping
                </label>
                <p
                  id="draft-auction-sniping-window-desc"
                  className="font-sans text-xs tabular-nums text-muted-foreground"
                >
                  Lances nos últimos segundos acionam extensão (
                  {MIN_OPENING_AUCTION_ANTI_SNIPING_SEC}s a{" "}
                  {MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s).
                </p>
              </div>
              <NumberStepper
                id="draft-auction-sniping-window"
                describedBy="draft-auction-sniping-window-desc"
                value={antiSnipingWindowSec}
                onChange={(value) =>
                  onUpdateConfig({ auctionAntiSnipingWindowSec: value })
                }
                min={MIN_OPENING_AUCTION_ANTI_SNIPING_SEC}
                max={MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}
                step={5}
                suffix="s"
                tone="secondary"
                label="Janela de anti-sniping em segundos"
              />
            </div>

            {/* Anti-sniping extensão */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/40 px-4 py-3">
              <div className="space-y-0.5">
                <label
                  htmlFor="draft-auction-sniping-extension"
                  className="font-heading text-xs font-bold uppercase tracking-wider text-foreground block"
                >
                  Extensão do anti-sniping
                </label>
                <p
                  id="draft-auction-sniping-extension-desc"
                  className="font-sans text-xs tabular-nums text-muted-foreground"
                >
                  Tempo adicionado ao relógio do lote ao receber lance final (
                  {MIN_OPENING_AUCTION_ANTI_SNIPING_SEC}s a{" "}
                  {MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s).
                </p>
              </div>
              <NumberStepper
                id="draft-auction-sniping-extension"
                describedBy="draft-auction-sniping-extension-desc"
                value={antiSnipingExtensionSec}
                onChange={(value) =>
                  onUpdateConfig({ auctionAntiSnipingExtensionSec: value })
                }
                min={MIN_OPENING_AUCTION_ANTI_SNIPING_SEC}
                max={MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}
                step={5}
                suffix="s"
                tone="secondary"
                label="Extensão do anti-sniping em segundos"
              />
            </div>
          </div>

          {/* Piso do Lance Inicial */}
          <div className="space-y-3 rounded-lg border border-border/60 bg-card/35 p-4">
            <SelectableOptionGroup
              id="draft-opening-bid-mode-group"
              label="Regra do Piso de Lance Inicial"
              labelIcon={<Coins className="size-3.5" />}
              accent="secondary"
              gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
            >
              <SelectableOptionCard
                selected={openingBidMode === "fixed"}
                focusable={!finances.ovrReferenceValueEnabled}
                onSelect={() =>
                  onUpdateConfig({
                    openingBidMode: "fixed",
                    openingBidByOvrReference: false,
                  })
                }
                title="Piso Fixo por Atleta"
                description="Define um valor mínimo inteiro (≥ 1) uniforme para abrir qualquer lote do leilão de abertura."
                compact
                accent="secondary"
                icon={<Coins className="size-4" aria-hidden="true" />}
              />

              <SelectableOptionCard
                selected={openingBidMode === "ovr_reference_pct"}
                onSelect={() =>
                  onUpdateConfig({
                    openingBidMode: "ovr_reference_pct",
                    openingBidByOvrReference: true,
                  })
                }
                disabled={!finances.ovrReferenceValueEnabled}
                lockedHint={
                  !finances.ovrReferenceValueEnabled
                    ? "Ative a Tabela de Valor por OVR no Passo 03 (Finanças)"
                    : undefined
                }
                title="% da Tabela de Valor por OVR"
                description="Calcula o piso inicial de cada atleta como um percentual inteiro (10% a 100%, mínimo efetivo 1) sobre a Tabela OVR do Passo 03."
                compact
                accent="secondary"
                icon={<Percent className="size-4" aria-hidden="true" />}
              />
            </SelectableOptionGroup>

            {openingBidMode === "fixed" ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border border-border/50 bg-background/50 px-4 py-3">
                <div className="space-y-0.5">
                  <label
                    htmlFor="draft-fixed-opening-bid"
                    className="font-heading text-xs font-bold uppercase tracking-wider text-foreground block"
                  >
                    Valor do piso fixo inicial
                  </label>
                  <p
                    id="draft-fixed-opening-bid-desc"
                    className="font-sans text-xs text-muted-foreground"
                  >
                    Usado também na reserva mínima por vaga restante
                    (inteiro ≥ 1).
                  </p>
                </div>
                <CurrencyAmountInput
                  id="draft-fixed-opening-bid"
                  value={fixedOpeningBid}
                  onChange={(value) =>
                    onUpdateConfig({ fixedOpeningBid: value })
                  }
                  currencySymbol={currencySymbol}
                  max={MAX_MONETARY_ENTRY_AMOUNT_NUMBER}
                  tone="secondary"
                  compact
                  invalid={fixedOpeningBid < 1}
                  describedBy="draft-fixed-opening-bid-desc"
                  ariaLabel="Valor do piso fixo de lance inicial"
                  className="w-full sm:w-44 shrink-0"
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                {!finances.ovrReferenceValueEnabled && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/45 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ShieldAlert
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      A Tabela de Valor por OVR está desativada no Passo 03.
                      Ative-a ou alterne para Piso Fixo.
                    </span>
                    <Link
                      href={`${WIZARD_ROUTES.finances}#step3-additional`}
                      className="inline-flex items-center gap-1 rounded-xs font-heading text-[10px] font-bold uppercase tracking-widest underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Abrir Passo 03
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    </Link>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border border-border/50 bg-background/50 px-4 py-3">
                  <div className="space-y-0.5">
                    <label
                      htmlFor="draft-opening-bid-ovr-pct"
                      className="font-heading text-xs font-bold uppercase tracking-wider text-foreground block"
                    >
                      Percentual sobre a Tabela OVR
                    </label>
                    <p
                      id="draft-opening-bid-ovr-pct-desc"
                      className="font-sans text-xs tabular-nums text-muted-foreground"
                    >
                      Fator inteiro ({MIN_OPENING_BID_OVR_PERCENT}% a{" "}
                      {MAX_OPENING_BID_OVR_PERCENT}%, padrão 50%) arredondado
                      half-up, sempre com piso efetivo ≥ 1.
                    </p>
                  </div>
                  <NumberStepper
                    id="draft-opening-bid-ovr-pct"
                    describedBy="draft-opening-bid-ovr-pct-desc"
                    value={openingBidOvrPercent}
                    onChange={(value) =>
                      onUpdateConfig({ openingBidOvrPercent: value })
                    }
                    min={MIN_OPENING_BID_OVR_PERCENT}
                    max={MAX_OPENING_BID_OVR_PERCENT}
                    step={5}
                    suffix="%"
                    tone="secondary"
                    label="Percentual sobre a Tabela OVR"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </SectionCard>
  );
}
