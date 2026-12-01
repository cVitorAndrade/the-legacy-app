"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Clock,
  Gavel,
  Handshake,
  Lock,
  Repeat,
  ShieldCheck,
  Tag,
} from "lucide-react";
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
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import {
  AUCTION_OPENER_LABELS,
  type AuctionOpenerRole,
  type DirectProposalApprovalMode,
  type MinTransferPriceMode,
  type OperationFinancesContext,
  type OperationsConfig,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";
import { MarketLockedNotice } from "./market-locked-notice";

interface ProposalsListingSectionProps {
  config: OperationsConfig;
  finances: OperationFinancesContext;
  validation: OperationsValidationSummary;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
}

const AUCTION_OPENER_OPTIONS: ReadonlyArray<{
  value: AuctionOpenerRole;
  title: string;
  description: string;
}> = [
  {
    value: "admin_only",
    title: "Só admin",
    description:
      "Apenas a administração abre leilões de agentes livres ou jogadores colocados no mercado.",
  },
  {
    value: "members_with_approval",
    title: "Membros, com aprovação",
    description:
      "Técnicos listam os próprios jogadores para leilão, mas admin ou moderador aprova antes de abrir.",
  },
  {
    value: "members_without_approval",
    title: "Membros, sem aprovação",
    description:
      "Técnicos podem colocar os próprios jogadores em leilão diretamente, respeitando o piso mínimo.",
  },
];

const DIRECT_APPROVAL_OPTIONS: ReadonlyArray<{
  value: DirectProposalApprovalMode;
  title: string;
  description: string;
}> = [
  {
    value: "admin_or_moderator_after_accept",
    title: "Admin ou moderador aprova depois do aceite",
    description:
      "Após os dois clubes aceitarem, admin ou moderador valida o negócio antes de efetivar.",
  },
  {
    value: "auto_on_accept",
    title: "Automática ao aceitar",
    description:
      "A transferência é liquidada no ato em que o clube vendedor aceita a proposta.",
  },
];

const MIN_PRICE_OPTIONS: ReadonlyArray<{
  value: MinTransferPriceMode;
  title: string;
  description: string;
}> = [
  {
    value: "none",
    title: "Sem piso mínimo",
    description:
      "Quem lista ou negocia escolhe qualquer valor livremente (depende de revisão se houver aprovação).",
  },
  {
    value: "fixed_amount",
    title: "Valor fixo mínimo",
    description:
      "Nenhuma listagem em leilão nem venda direta pode ficar abaixo de um valor mínimo único.",
  },
  {
    value: "ovr_reference_pct",
    title: "% do valor de referência (OVR)",
    description:
      "Calcula o piso mínimo por jogador usando a tabela de Valor de Referência por OVR do Passo 03.",
  },
];

export function ProposalsListingSection({
  config,
  finances,
  validation,
  onUpdateConfig,
}: ProposalsListingSectionProps) {
  const activeSymbol = finances.currencySymbol.trim() || "€";
  const isFixedMinInvalid =
    validation.isMarketEffectivelyActive &&
    config.minTransferPriceMode === "fixed_amount" &&
    config.minTransferPriceFixedAmount <= 0;

  return (
    <SectionCard
      id="step4-proposals-listing"
      title="5. Propostas e Listagem"
      description="Defina quem pode abrir leilões, as regras de negociações diretas entre clubes e o piso mínimo anti-trapaça para listagens e vendas."
      icon={<Handshake className="w-4 h-4" />}
      accent="secondary"
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-secondary/10 text-secondary border border-secondary/25">
          {AUCTION_OPENER_LABELS[config.auctionOpenerRole]}
        </span>
      }
    >
      {validation.isMarketLocked && (
        <MarketLockedNotice
          emergencyWindowEnabled={config.emergencyWindowEnabled}
          emergencyMessage="estas configurações ficam salvas e só entram em vigor se o admin abrir uma janela de emergência."
          closedMessage="com o regime Fechado e sem janela de emergência, estas regras ficam inativas durante a temporada."
        />
      )}

      {/* Quem abre leilão */}
      <SelectableOptionGroup
        id="step4-auction-opener-label"
        label="Quem Abre Leilão"
        labelIcon={<Gavel className="w-3.5 h-3.5" />}
        accent="secondary"
        gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
      >
        {AUCTION_OPENER_OPTIONS.map((option) => (
          <SelectableOptionCard
            key={option.value}
            compact
            accent="secondary"
            selected={config.auctionOpenerRole === option.value}
            onSelect={() => onUpdateConfig({ auctionOpenerRole: option.value })}
            title={option.title}
            description={option.description}
          />
        ))}
      </SelectableOptionGroup>

      {/* Propostas diretas entre clubes */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-4">
        <ToggleSettingRow
          id="step4-direct-proposals-toggle"
          title="Propostas Diretas entre Clubes"
          description="Permite que técnicos enviem ofertas diretas por jogadores de outros elencos durante as janelas abertas."
          icon={<Handshake className="size-5" />}
          accent="secondary"
          checked={config.directProposalsEnabled}
          onCheckedChange={(directProposalsEnabled) =>
            onUpdateConfig({ directProposalsEnabled })
          }
        />

        {config.directProposalsEnabled && (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
            <SelectableOptionGroup
              id="step4-direct-approval-label"
              label="Aprovação das Propostas"
              labelIcon={<ShieldCheck className="w-3.5 h-3.5" />}
              accent="secondary"
              gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
            >
              {DIRECT_APPROVAL_OPTIONS.map((option) => (
                <SelectableOptionCard
                  key={option.value}
                  compact
                  accent="secondary"
                  selected={config.directProposalApprovalMode === option.value}
                  onSelect={() =>
                    onUpdateConfig({ directProposalApprovalMode: option.value })
                  }
                  title={option.title}
                  description={option.description}
                />
              ))}
            </SelectableOptionGroup>

            {config.directProposalApprovalMode ===
              "admin_or_moderator_after_accept" && (
              <div className="flex items-start gap-2.5 rounded-lg border border-secondary/30 bg-secondary/5 px-3.5 py-2.5">
                <Lock
                  aria-hidden="true"
                  className="size-4 text-secondary shrink-0 mt-0.5"
                />
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">
                    Reserva de saldo (escrow):
                  </strong>{" "}
                  enquanto a proposta aceita aguarda aprovação do admin ou
                  moderador, o valor ofertado (e jogadores envolvidos em troca)
                  permanece reservado para evitar gasto duplicado.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2 max-w-sm">
              <Label
                htmlFor="step4-direct-proposal-hours"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5"
              >
                <Clock
                  className="w-3.5 h-3.5 text-secondary"
                  aria-hidden="true"
                />
                Prazo de resposta da proposta
              </Label>
              <NumberStepper
                id="step4-direct-proposal-hours"
                label="Prazo de resposta de proposta em horas"
                value={config.directProposalResponseHours}
                onChange={(directProposalResponseHours) =>
                  onUpdateConfig({ directProposalResponseHours })
                }
                min={1}
                max={168}
                suffix="h"
                tone="secondary"
                className="max-w-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Sem resposta dentro de{" "}
                <strong className="text-foreground">
                  {config.directProposalResponseHours}h
                </strong>
                , a proposta é recusada automaticamente.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ToggleSettingRow
                id="step4-counter-proposals-toggle"
                title="Contraproposta"
                description="O clube vendedor pode responder com novos valores ou condições na mesma negociação."
                icon={<Repeat className="size-5" />}
                accent="secondary"
                checked={config.allowCounterProposals}
                onCheckedChange={(allowCounterProposals) =>
                  onUpdateConfig({ allowCounterProposals })
                }
              />

              <ToggleSettingRow
                id="step4-player-swaps-toggle"
                title="Troca com Jogadores"
                description="Permite incluir atletas como parte do pagamento (troca direta ou jogador + dinheiro)."
                icon={<ArrowLeftRight className="size-5" />}
                accent="secondary"
                checked={config.allowPlayerSwaps}
                onCheckedChange={(allowPlayerSwaps) =>
                  onUpdateConfig({ allowPlayerSwaps })
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* Piso mínimo anti-trapaça */}
      <div
        id="step4-min-transfer-price"
        className="pt-4 border-t border-border/40 flex flex-col gap-3 scroll-mt-4"
      >
        <SelectableOptionGroup
          id="step4-min-price-mode-label"
          label="Piso Mínimo Anti-Trapaça (Listagens e Vendas Diretas)"
          labelIcon={<Tag className="w-3.5 h-3.5" />}
          accent="secondary"
          gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
        >
          {MIN_PRICE_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              accent="secondary"
              selected={config.minTransferPriceMode === option.value}
              onSelect={() =>
                onUpdateConfig({ minTransferPriceMode: option.value })
              }
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>

        {config.minTransferPriceMode === "fixed_amount" && (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-2 max-w-xs motion-safe:animate-in motion-safe:fade-in duration-150">
            <Label
              htmlFor="step4-min-price-fixed"
              className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
            >
              Valor mínimo obrigatório
            </Label>
            <CurrencyAmountInput
              id="step4-min-price-fixed"
              value={config.minTransferPriceFixedAmount}
              onChange={(minTransferPriceFixedAmount) =>
                onUpdateConfig({ minTransferPriceFixedAmount })
              }
              currencySymbol={activeSymbol}
              tone="secondary"
              invalid={isFixedMinInvalid}
              describedBy={
                isFixedMinInvalid ? "step4-min-price-fixed-error" : undefined
              }
              compact
            />
            {isFixedMinInvalid && (
              <p
                id="step4-min-price-fixed-error"
                aria-live="polite"
                className="text-[11px] font-medium text-destructive"
              >
                Informe um valor positivo para o piso mínimo.
              </p>
            )}
          </div>
        )}

        {config.minTransferPriceMode === "ovr_reference_pct" && (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-3 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex flex-col gap-2 max-w-sm">
              <Label
                htmlFor="step4-min-price-ovr-pct"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Percentual mínimo sobre o valor de referência (OVR)
              </Label>
              <NumberStepper
                id="step4-min-price-ovr-pct"
                label="Percentual mínimo sobre o valor de referência por OVR"
                value={config.minTransferPriceOvrPct}
                onChange={(minTransferPriceOvrPct) =>
                  onUpdateConfig({ minTransferPriceOvrPct })
                }
                min={10}
                max={200}
                step={5}
                suffix="%"
                tone={
                  validation.missingOvrReferenceTable
                    ? "quaternary"
                    : "secondary"
                }
                describedBy={
                  validation.missingOvrReferenceTable
                    ? "step4-min-price-ovr-warning"
                    : undefined
                }
                className="max-w-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                A tabela de valores por faixa de OVR permanece configurada nas
                Finanças (Passo 03); aqui definimos o piso percentual aplicado
                pelo mercado.
              </p>
            </div>

            {validation.missingOvrReferenceTable && (
              <div
                id="step4-min-price-ovr-warning"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-quaternary/40 bg-quaternary/5 px-3.5 py-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    aria-hidden="true"
                    className="size-4 text-quaternary shrink-0 mt-0.5"
                  />
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    A opção{" "}
                    <strong className="text-foreground">
                      Valor de Referência por Faixa de OVR
                    </strong>{" "}
                    está desativada no Passo 03. Ative-a nas Finanças para usar
                    este piso percentual.
                  </p>
                </div>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider border-quaternary/40 text-quaternary hover:bg-quaternary/10 hover:text-quaternary shrink-0 w-fit"
                >
                  <Link
                    href={`${WIZARD_ROUTES.finances}#step3-ovr-reference-table`}
                  >
                    Abrir no Passo 03
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}
