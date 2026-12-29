"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Clock,
  Gavel,
  Handshake,
  Info,
  Lock,
  Repeat,
  ShieldCheck,
  Tag,
} from "lucide-react";
import {
  MAX_DIRECT_PROPOSAL_RESPONSE_HOURS,
  MAX_TRANSFER_PRICE_OVR_PERCENT,
  MIN_DIRECT_PROPOSAL_RESPONSE_HOURS,
  MIN_TRANSFER_PRICE_OVR_PERCENT,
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
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import {
  AUCTION_OPENER_LABELS,
  type AuctionOpenerRole,
  type DirectProposalApprovalMode,
  type MinTransferPriceMode,
  type OperationFinancesContext,
  type OperationQuickFixAction,
  type OperationsConfig,
} from "./operations-types";
import type { OperationsValidationSummary } from "./operations-validation";
import { MarketLockedNotice } from "./market-locked-notice";

interface ProposalsListingSectionProps {
  config: OperationsConfig;
  finances: OperationFinancesContext;
  validation: OperationsValidationSummary;
  onUpdateConfig: (patch: Partial<OperationsConfig>) => void;
  onApplyQuickFix: (fix: OperationQuickFixAction) => void;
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
      "Apenas dono e administradores abrem leilões de agentes livres, Pool do Admin ou atletas listados.",
  },
  {
    value: "members_with_approval",
    title: "Membros, com aprovação",
    description:
      "Técnicos listam os próprios jogadores para leilão; dono ou administrador aprova antes de abrir (comissários não aprovam negócios de terceiros).",
  },
  {
    value: "members_without_approval",
    title: "Membros, sem aprovação",
    description:
      "Técnicos abrem leilões dos próprios jogadores diretamente (herdando os padrões da federação e respeitando o piso mínimo).",
  },
];

const DIRECT_APPROVAL_OPTIONS: ReadonlyArray<{
  value: DirectProposalApprovalMode;
  title: string;
  description: string;
}> = [
  {
    value: "admin_after_accept",
    title: "Admin aprova depois do aceite",
    description:
      "Após os dois clubes aceitarem, dono ou administrador valida o negócio antes de efetivar (bloqueando auto-aprovação quando um admin for parte).",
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
      "Mercado livre: quem lista ou negocia escolhe qualquer valor (sujeito a revisão administrativa se ativa).",
  },
  {
    value: "fixed_amount",
    title: "Valor fixo mínimo",
    description:
      "Nenhuma listagem em leilão nem venda direta em dinheiro pode ficar abaixo do valor mínimo configurado (0 mantém livre).",
  },
  {
    value: "ovr_reference_pct",
    title: "% do valor de referência (OVR)",
    description:
      "Calcula o piso mínimo por jogador a partir da tabela de Valor de Referência por OVR do Passo 03.",
  },
];

export function ProposalsListingSection({
  config,
  finances,
  validation,
  onUpdateConfig,
  onApplyQuickFix,
}: ProposalsListingSectionProps) {
  const activeSymbol = finances.currencySymbol.trim() || "€";
  const isFixedMinInvalid =
    config.minTransferPriceMode === "fixed_amount" &&
    (!Number.isInteger(config.minTransferPriceFixedAmount) ||
      config.minTransferPriceFixedAmount < 0);

  return (
    <SectionCard
      id="step4-proposals-listing"
      title="5. Propostas e Listagem"
      description="Defina quem abre leilões, as regras de propostas diretas e trocas N×M entre clubes e o piso mínimo anti-trapaça para leilões e vendas em dinheiro."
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
        <MarketLockedNotice message="estas configurações ficam pausadas durante a temporada e servem de regra padrão caso dono ou admin abra uma Janela de Emergência nativa em /market." />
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
          description="Permite enviar ofertas diretas por jogadores de outros elencos com janela aberta. Desligar também desativa empréstimos entre clubes na Seção 8."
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

            {config.directProposalApprovalMode === "admin_after_accept" && (
              <div className="flex items-start gap-2.5 rounded-lg border border-secondary/30 bg-secondary/5 px-3.5 py-2.5">
                <Lock
                  aria-hidden="true"
                  className="size-4 text-secondary shrink-0 mt-0.5"
                />
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">
                    Escrow obrigatório pós-aceite:
                  </strong>{" "}
                  enquanto a proposta aceita aguarda aprovação de dono ou
                  administrador, o saldo ofertado e os atletas envolvidos ficam
                  sempre reservados até a decisão (independente da opção de
                  escrow de leilões do Passo 03).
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
                min={MIN_DIRECT_PROPOSAL_RESPONSE_HOURS}
                max={MAX_DIRECT_PROPOSAL_RESPONSE_HOURS}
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
                description="O clube vendedor pode responder com novos valores ou condições na mesma cadeia de negociação."
                icon={<Repeat className="size-5" />}
                accent="secondary"
                checked={config.allowCounterProposals}
                onCheckedChange={(allowCounterProposals) =>
                  onUpdateConfig({ allowCounterProposals })
                }
              />

              <ToggleSettingRow
                id="step4-player-swaps-toggle"
                title="Troca com Jogadores (N×M)"
                description="Permite trocas N×M (múltiplos jogadores de cada lado), puras ou combinadas com dinheiro."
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
          label="Piso Mínimo Anti-Trapaça (Leilões e Vendas em Dinheiro)"
          labelIcon={<Tag className="w-3.5 h-3.5" />}
          accent="secondary"
          gridClassName="grid-cols-1 md:grid-cols-3 gap-3"
        >
          {MIN_PRICE_OPTIONS.map((option) => {
            const isOvrDisabled =
              option.value === "ovr_reference_pct" &&
              !finances.ovrReferenceValueEnabled;
            const needsKeyboardFallback =
              validation.missingOvrReferenceTable && option.value === "none";

            return (
              <SelectableOptionCard
                key={option.value}
                compact
                accent="secondary"
                disabled={isOvrDisabled}
                focusable={needsKeyboardFallback}
                lockedHint={
                  isOvrDisabled ? "Ative a Tabela OVR no Passo 03" : undefined
                }
                selected={config.minTransferPriceMode === option.value}
                onSelect={() =>
                  onUpdateConfig({ minTransferPriceMode: option.value })
                }
                title={option.title}
                description={option.description}
              />
            );
          })}
        </SelectableOptionGroup>

        <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
          <Info
            aria-hidden="true"
            className="size-3.5 text-secondary shrink-0 mt-0.5"
          />
          <span>
            Incide sobre lances iniciais de leilões e vendas diretas em
            dinheiro; trocas puras e empréstimos não exigem piso em dinheiro.
          </span>
        </p>

        {config.minTransferPriceMode === "fixed_amount" && (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-2 max-w-sm motion-safe:animate-in motion-safe:fade-in duration-150">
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
              className="max-w-xs"
            />
            {isFixedMinInvalid ? (
              <p
                id="step4-min-price-fixed-error"
                role="alert"
                className="text-[11px] font-medium text-destructive"
              >
                Informe um valor inteiro maior ou igual a zero.
              </p>
            ) : config.minTransferPriceFixedAmount === 0 ? (
              <p className="text-[11px] text-muted-foreground">
                Valor 0 mantém o mercado livre sem piso mínimo obrigatório.
              </p>
            ) : null}
          </div>
        )}

        {config.minTransferPriceMode === "ovr_reference_pct" && (
          <div className="pl-4 border-l-2 border-secondary/40 flex flex-col gap-3 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex flex-col gap-2 max-w-sm">
              <Label
                htmlFor="step4-min-price-ovr-pct"
                className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
              >
                Percentual mínimo sobre o valor de referência (1%–100%)
              </Label>
              <NumberStepper
                id="step4-min-price-ovr-pct"
                label="Percentual mínimo sobre o valor de referência por OVR"
                value={config.minTransferPriceOvrPercent}
                onChange={(minTransferPriceOvrPercent) =>
                  onUpdateConfig({ minTransferPriceOvrPercent })
                }
                min={MIN_TRANSFER_PRICE_OVR_PERCENT}
                max={MAX_TRANSFER_PRICE_OVR_PERCENT}
                step={5}
                suffix="%"
                tone={
                  validation.missingOvrReferenceTable
                    ? "tertiary"
                    : "secondary"
                }
                invalid={validation.missingOvrReferenceTable}
                describedBy={
                  validation.missingOvrReferenceTable
                    ? "step4-min-price-ovr-error"
                    : undefined
                }
                className="max-w-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                A tabela de valores por faixa de OVR (1–99) permanece
                configurada nas Finanças (Passo 03).
              </p>
            </div>

            {validation.missingOvrReferenceTable && (
              <div
                id="step4-min-price-ovr-error"
                role="alert"
                className="flex flex-col gap-3 rounded-lg border border-destructive/45 bg-destructive/10 px-4 py-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    aria-hidden="true"
                    className="size-4 text-destructive shrink-0 mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <p className="font-heading text-xs font-bold uppercase tracking-wider text-destructive">
                      Tabela de Valor por OVR Desativada no Passo 03 (Bloqueante)
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      O piso percentual depende da tabela de Valor de Referência
                      por OVR nas Finanças. Ative-a no Passo 03 (suas edições
                      aqui já estão salvas automaticamente) ou troque o modo do
                      piso abaixo.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onApplyQuickFix("set_min_price_none")}
                    className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Usar sem piso mínimo
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onApplyQuickFix("set_min_price_fixed")}
                    className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Usar valor fixo
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 text-[11px] font-heading font-bold uppercase tracking-wider shrink-0 w-fit"
                  >
                    <Link
                      href={`${WIZARD_ROUTES.finances}#step3-ovr-reference-table`}
                    >
                      Abrir no Passo 03
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}
