"use client";

import { AlertTriangle, Info, Lock, Scale, ShieldAlert } from "lucide-react";
import { Label } from "@repo/ui/components/ui/label";
import { CurrencyAmountInput } from "../../_shared/currency-amount-input";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import {
  formatCurrencyAmount,
  type FinancesConfig,
  type NegativeBalanceMode,
} from "./finances-types";

interface SpendingBalanceSectionProps {
  config: FinancesConfig;
  onUpdateConfig: (patch: Partial<FinancesConfig>) => void;
}

const NEGATIVE_BALANCE_OPTIONS: ReadonlyArray<{
  value: NegativeBalanceMode;
  title: string;
  description: string;
}> = [
  {
    value: "block",
    title: "Bloquear",
    description:
      "Impede gastos voluntários (lances e compras no mercado) que deixem o saldo do clube abaixo de zero.",
  },
  {
    value: "allow_up_to_limit",
    title: "Permitir até um limite",
    description:
      "Permite gastos voluntários no mercado da temporada até um teto de dívida controlado pela federação.",
  },
];

export function SpendingBalanceSection({
  config,
  onUpdateConfig,
}: SpendingBalanceSectionProps) {
  const activeSymbol = config.currencySymbol.trim() || "€";
  const isNegativeLimitInvalid =
    config.negativeBalanceMode === "allow_up_to_limit" &&
    config.negativeBalanceLimit <= 0;

  return (
    <SectionCard
      id="step3-spending"
      title="2. Gastos e Saldo"
      description="Configure a proteção de saldo (escrow) em disputas de mercado e a tolerância da federação para operações voluntárias no negativo."
      icon={<Scale className="w-4 h-4" />}
      accent="secondary"
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-secondary/10 text-secondary border border-secondary/25">
          {config.negativeBalanceMode === "block"
            ? "Caixa Blindado"
            : `Limite: -${formatCurrencyAmount(config.negativeBalanceLimit, activeSymbol)}`}
        </span>
      }
    >
      <ToggleSettingRow
        id="step3-reserve-balance-bid"
        title="Reservar Saldo ao Dar Lance (Mercado)"
        description="Bloqueia imediatamente o valor do lance ativo (escrow) nos leilões do mercado até ser superado ou encerrado. No Leilão de Abertura e em propostas aceitas aguardando aprovação admin, o escrow permanece sempre obrigatório."
        icon={<Lock className="size-5" />}
        accent="secondary"
        checked={config.reserveBalanceOnBid}
        onCheckedChange={(reserveBalanceOnBid) =>
          onUpdateConfig({ reserveBalanceOnBid })
        }
      />

      <div className="pt-4 border-t border-border/40 flex flex-col gap-4">
        <SelectableOptionGroup
          id="step3-negative-balance-label"
          label="Saldo Negativo (Gastos Voluntários)"
          labelIcon={<ShieldAlert className="w-3.5 h-3.5" />}
          accent="secondary"
          gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
        >
          {NEGATIVE_BALANCE_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              accent="secondary"
              selected={config.negativeBalanceMode === option.value}
              onSelect={() =>
                onUpdateConfig({ negativeBalanceMode: option.value })
              }
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>

        {config.negativeBalanceMode === "allow_up_to_limit" && (
          <div className="pl-4 border-l-2 border-destructive/50 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <div className="flex flex-col gap-2 max-w-sm">
              <Label
                htmlFor="step3-negative-balance-limit"
                className="text-[10px] font-bold text-destructive uppercase tracking-widest flex items-center gap-1.5"
              >
                <AlertTriangle className="size-3.5" aria-hidden="true" />
                Limite Máximo de Saldo Negativo
              </Label>
              <CurrencyAmountInput
                id="step3-negative-balance-limit"
                value={config.negativeBalanceLimit}
                onChange={(negativeBalanceLimit) =>
                  onUpdateConfig({ negativeBalanceLimit })
                }
                currencySymbol={activeSymbol}
                prefixSign="-"
                tone="destructive"
                invalid={isNegativeLimitInvalid}
                describedBy={
                  isNegativeLimitInvalid
                    ? "step3-negative-balance-limit-error"
                    : undefined
                }
              />
              {isNegativeLimitInvalid ? (
                <p
                  id="step3-negative-balance-limit-error"
                  role="alert"
                  className="text-[11px] font-medium text-destructive"
                >
                  Informe um valor positivo para o limite de saldo negativo.
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Saldo mínimo permitido em compras no mercado:{" "}
                  <strong className="text-destructive">
                    -
                    {formatCurrencyAmount(
                      config.negativeBalanceLimit,
                      activeSymbol,
                    )}
                  </strong>
                </p>
              )}
            </div>
          </div>
        )}

        {/* Nota FIN-CAP-01 / FIN-ESC-01: separação entre gastos voluntários e débitos compulsórios */}
        <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-card/40 px-3.5 py-2.5 text-xs text-muted-foreground">
          <Info
            className="size-4 text-secondary shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Esta regra restringe apenas{" "}
            <strong className="text-foreground">gastos voluntários</strong> no
            mercado (lances e compras diretas; no Leilão de Abertura o saldo
            mínimo é sempre{" "}
            <strong className="text-foreground">{activeSymbol} 0</strong>).
            Obrigações e penalidades automáticas (folha salarial, multas de W.O.,
            derrota, teto salarial e rebaixamento) são{" "}
            <strong className="text-foreground">débitos compulsórios</strong>{" "}
            no ledger e incidem normalmente.
          </p>
        </div>
      </div>
    </SectionCard>
  );
}
