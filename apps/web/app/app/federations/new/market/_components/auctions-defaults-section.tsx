"use client";

import {
  ArrowUpRight,
  Clock,
  EyeOff,
  Gavel,
  Info,
  Tag,
  TimerReset,
  TrendingUp,
} from "lucide-react";
import {
  MAX_AUCTION_ANTI_SNIPING_MINUTES,
  MAX_AUCTION_DURATION_HOURS,
  MAX_AUCTION_INCREMENT_PERCENT,
  MIN_AUCTION_ANTI_SNIPING_MINUTES,
  MIN_AUCTION_DURATION_HOURS,
  MIN_AUCTION_INCREMENT_PERCENT,
} from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { Label } from "@repo/ui/components/ui/label";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import { NumberStepper } from "../../_shared/number-stepper";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import { formatCompactCurrencyAmount } from "../../finances/_components/finances-types";
import type {
  BidIncrementMode,
  OperationFinancesContext,
  OperationSectionId,
  OperationsConfig,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";
import { MarketLockedNotice } from "./market-locked-notice";

interface AuctionsDefaultsSectionProps {
  config: OperationsConfig;
  finances: OperationFinancesContext;
  validation: OperationsValidationSummary;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
  onJumpToSection: (sectionId: OperationSectionId) => void;
}

const INCREMENT_MODE_OPTIONS: ReadonlyArray<{
  value: BidIncrementMode;
  title: string;
  description: string;
}> = [
  {
    value: "fixed_amount",
    title: "Valor fixo",
    description:
      "Cada novo lance precisa superar o anterior em um valor fixo na moeda da federação.",
  },
  {
    value: "percentage",
    title: "Percentual (%) do lance atual",
    description:
      "Calculado sem piso oculto como ceil(valorBase × %) (mín. 1 unidade monetária), escalando naturalmente entre reservas e craques.",
  },
];

export function AuctionsDefaultsSection({
  config,
  finances,
  validation,
  onUpdateConfig,
  onJumpToSection,
}: AuctionsDefaultsSectionProps) {
  const activeSymbol = finances.currencySymbol.trim() || "€";
  const isFixedIncrementInvalid =
    config.auctionMinIncrementMode === "fixed_amount" &&
    config.auctionMinIncrementFixedAmount <= 0;

  const minPriceLabel =
    config.minTransferPriceMode === "none"
      ? "Sem piso mínimo configurado"
      : config.minTransferPriceMode === "fixed_amount"
        ? config.minTransferPriceFixedAmount === 0
          ? "Piso fixo 0 (mercado livre)"
          : `Piso mínimo de ${formatCompactCurrencyAmount(config.minTransferPriceFixedAmount, activeSymbol)}`
        : `Piso mínimo de ${config.minTransferPriceOvrPercent}% do valor de referência (OVR)`;

  return (
    <SectionCard
      id="step4-auctions-defaults"
      title="7. Leilões do Mercado (Padrões da Temporada)"
      description="Rege exclusivamente os leilões do mercado durante a temporada (em horas/minutos — separado do Leilão de Abertura do Draft no Passo 05, em segundos)."
      icon={<Gavel className="w-4 h-4" />}
      accent="secondary"
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-secondary/10 text-secondary border border-secondary/25 tabular-nums">
          {config.auctionDefaultDurationHours}h •{" "}
          {config.auctionMinIncrementMode === "fixed_amount"
            ? `+${formatCompactCurrencyAmount(config.auctionMinIncrementFixedAmount, activeSymbol)}`
            : `+${config.auctionMinIncrementPercent}%`}
        </span>
      }
    >
      {validation.isMarketLocked && (
        <MarketLockedNotice message="estes padrões de leilão ficam pausados durante a temporada e valem caso dono ou admin abra uma Janela de Emergência em /market." />
      )}

      {/* Governança anti-trapaça de sobrescrita (A10-08, MKT-AUT-01) */}
      <div className="flex items-start gap-2.5 rounded-lg border border-secondary/30 bg-secondary/5 px-3.5 py-2.5">
        <Info
          aria-hidden="true"
          className="size-4 text-secondary shrink-0 mt-0.5"
        />
        <p className="text-xs text-muted-foreground leading-relaxed">
          <strong className="text-foreground">
            Sobrescrita restrita a dono e administradores:
          </strong>{" "}
          apenas dono e admins podem sobrescrever duração, incremento ou
          anti-sniping ao abrir um leilão. Técnicos autorizados a listar herdam
          estritamente estes padrões e escolhem apenas o lance inicial.
        </p>
      </div>

      {/* Lance inicial (definido por quem lista + piso mínimo) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-secondary/30 bg-card/40 px-4 py-3.5">
        <div className="flex items-start gap-2.5">
          <Tag
            aria-hidden="true"
            className="size-4 text-secondary shrink-0 mt-0.5"
          />
          <div className="space-y-0.5">
            <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
              Lance Inicial Definido por Quem Lista
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Quem coloca o jogador à venda define o lance inicial ao abrir o
              leilão, respeitando a regra anti-trapaça da Seção 5:{" "}
              <strong className="text-foreground tabular-nums">
                {minPriceLabel}
              </strong>
              .
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onJumpToSection("step4-min-transfer-price")}
          className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider shrink-0 w-fit cursor-pointer"
        >
          Ajustar piso
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
      </div>

      {/* Duração padrão */}
      <div className="flex flex-col gap-2 max-w-sm">
        <Label
          htmlFor="step4-auction-duration"
          className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5"
        >
          <Clock className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
          Duração padrão do leilão
        </Label>
        <NumberStepper
          id="step4-auction-duration"
          label="Duração padrão do leilão em horas"
          value={config.auctionDefaultDurationHours}
          onChange={(auctionDefaultDurationHours) =>
            onUpdateConfig({ auctionDefaultDurationHours })
          }
          min={MIN_AUCTION_DURATION_HOURS}
          max={MAX_AUCTION_DURATION_HOURS}
          suffix="h"
          tone="secondary"
          className="max-w-xs"
        />
        <p className="text-[11px] text-muted-foreground">
          O relógio oficial é sempre controlado pelo servidor; apenas dono e
          admins podem sobrescrever a duração ao abrir um leilão.
        </p>
      </div>

      {/* Incremento mínimo */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <SelectableOptionGroup
          id="step4-auction-increment-mode-label"
          label="Incremento Mínimo entre Lances"
          labelIcon={<TrendingUp className="w-3.5 h-3.5" />}
          accent="secondary"
          gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
        >
          {INCREMENT_MODE_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              accent="secondary"
              selected={config.auctionMinIncrementMode === option.value}
              onSelect={() =>
                onUpdateConfig({ auctionMinIncrementMode: option.value })
              }
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>

        {config.auctionMinIncrementMode === "fixed_amount" ? (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-2 max-w-xs motion-safe:animate-in motion-safe:fade-in duration-150">
            <Label
              htmlFor="step4-auction-increment-fixed"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Valor do incremento mínimo
            </Label>
            <CurrencyAmountInput
              id="step4-auction-increment-fixed"
              value={config.auctionMinIncrementFixedAmount}
              onChange={(auctionMinIncrementFixedAmount) =>
                onUpdateConfig({ auctionMinIncrementFixedAmount })
              }
              currencySymbol={activeSymbol}
              prefixSign="+"
              tone="secondary"
              invalid={isFixedIncrementInvalid}
              describedBy={
                isFixedIncrementInvalid
                  ? "step4-auction-increment-error"
                  : undefined
              }
              compact
            />
            {isFixedIncrementInvalid && (
              <p
                id="step4-auction-increment-error"
                role="alert"
                className="text-[11px] font-medium text-destructive"
              >
                Informe um valor positivo para o incremento mínimo.
              </p>
            )}
          </div>
        ) : (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-2 max-w-xs motion-safe:animate-in motion-safe:fade-in duration-150">
            <Label
              htmlFor="step4-auction-increment-pct"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Percentual mínimo sobre o lance atual (1%–100%)
            </Label>
            <NumberStepper
              id="step4-auction-increment-pct"
              label="Percentual de incremento mínimo no leilão"
              value={config.auctionMinIncrementPercent}
              onChange={(auctionMinIncrementPercent) =>
                onUpdateConfig({ auctionMinIncrementPercent })
              }
              min={MIN_AUCTION_INCREMENT_PERCENT}
              max={MAX_AUCTION_INCREMENT_PERCENT}
              suffix="%"
              tone="secondary"
            />
          </div>
        )}
      </div>

      {/* Reserva oculta (exclusivo dono/admin) */}
      <div className="pt-4 border-t border-border/40">
        <ToggleSettingRow
          id="step4-auction-hidden-reserve"
          title="Reserva Oculta (Exclusivo de Dono e Admin)"
          description="Permite que dono ou admin defina um preço mínimo secreto ao listar um atleta. Se nenhum lance atingir a reserva, o escrow é devolvido e o valor nunca é revelado."
          icon={<EyeOff className="size-5" />}
          accent="secondary"
          checked={config.auctionHiddenReserveEnabled}
          onCheckedChange={(auctionHiddenReserveEnabled) =>
            onUpdateConfig({ auctionHiddenReserveEnabled })
          }
        />
      </div>

      {/* Prorrogação por lance de última hora (anti-sniping) */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <ToggleSettingRow
          id="step4-auction-antisniping-toggle"
          title="Prorrogação por Lance de Última Hora (Anti-Sniping)"
          description="Estende automaticamente o encerramento quando entra um lance nos minutos finais — sem limite máximo de prorrogações."
          icon={<TimerReset className="size-5" />}
          accent="secondary"
          checked={config.auctionAntiSnipingEnabled}
          onCheckedChange={(auctionAntiSnipingEnabled) =>
            onUpdateConfig({ auctionAntiSnipingEnabled })
          }
        />

        {config.auctionAntiSnipingEnabled && (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-2.5 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="step4-antisniping-window"
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Janela final (em minutos)
                </Label>
                <NumberStepper
                  id="step4-antisniping-window"
                  label="Janela final do anti-sniping em minutos"
                  value={config.auctionAntiSnipingWindowMinutes}
                  onChange={(auctionAntiSnipingWindowMinutes) =>
                    onUpdateConfig({ auctionAntiSnipingWindowMinutes })
                  }
                  min={MIN_AUCTION_ANTI_SNIPING_MINUTES}
                  max={MAX_AUCTION_ANTI_SNIPING_MINUTES}
                  suffix="min"
                  tone="secondary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="step4-antisniping-extension"
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Minutos acrescentados
                </Label>
                <NumberStepper
                  id="step4-antisniping-extension"
                  label="Minutos acrescentados no anti-sniping"
                  value={config.auctionAntiSnipingExtensionMinutes}
                  onChange={(auctionAntiSnipingExtensionMinutes) =>
                    onUpdateConfig({ auctionAntiSnipingExtensionMinutes })
                  }
                  min={MIN_AUCTION_ANTI_SNIPING_MINUTES}
                  max={MAX_AUCTION_ANTI_SNIPING_MINUTES}
                  suffix="min"
                  tone="secondary"
                />
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground tabular-nums">
              Sempre que um lance entrar nos últimos{" "}
              <strong className="text-foreground">
                {config.auctionAntiSnipingWindowMinutes}{" "}
                {config.auctionAntiSnipingWindowMinutes === 1
                  ? "minuto"
                  : "minutos"}
              </strong>
              , o leilão ganha{" "}
              <strong className="text-foreground">
                +{config.auctionAntiSnipingExtensionMinutes}{" "}
                {config.auctionAntiSnipingExtensionMinutes === 1
                  ? "minuto"
                  : "minutos"}
              </strong>{" "}
              (sem limite de prorrogações).
            </p>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
