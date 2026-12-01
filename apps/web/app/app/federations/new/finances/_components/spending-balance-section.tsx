"use client";

import { AlertTriangle, Lock, Scale, ShieldAlert } from "lucide-react";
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
      "Impede qualquer lance, compra ou gasto que deixe o saldo do clube abaixo de zero.",
  },
  {
    value: "allow_up_to_limit",
    title: "Permitir até um limite",
    description:
      "Permite operar com saldo negativo até um teto de dívida controlado pela federação.",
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
      description="Configure a proteção de saldo durante disputas de leilão e a tolerância da federação para operações no negativo."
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
        title="Reservar Saldo ao Dar Lance"
        description="Bloqueia imediatamente o valor do lance ativo (escrow) até ser superado ou encerrado, evitando que o clube comprometa o mesmo saldo em vários leilões."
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
          label="Saldo Negativo"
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
                  Saldo mínimo permitido para cada clube:{" "}
                  <strong className="text-destructive">
                    -{formatCurrencyAmount(config.negativeBalanceLimit, activeSymbol)}
                  </strong>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
