"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Loader2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MAX_OVR,
  MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MIN_OVR,
  type OvrReferenceValueTier,
} from "@repo/contracts";
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  MAX_OPENING_BID_OVR_PERCENT,
  MIN_OPENING_BID_OVR_PERCENT,
  checkOpeningAuctionFinancialFeasibility,
  formatDraftCurrency,
  getTotalTargetPlayers,
  resolveDraftPositionCategory,
  resolveRoomOpeningBidPolicy,
  type DraftRoomState,
  type OpeningAuctionClubDeficit,
  type OpeningAuctionFinancialFeasibilityResult,
  type OpeningBidMode,
  type PositionCategory,
} from "@repo/draft-core";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { Input } from "@repo/ui/components/ui/input";
import { MonetaryInput } from "@repo/ui/components/ui/monetary-input";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import { Switch } from "@repo/ui/components/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import type { UpdateLobbyAuctionConfigPayload } from "../../../../../../types/draft";
import type { PendingDraftAction } from "./use-federation-draft-room";

interface DraftLobbyAuctionConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roomState: DraftRoomState;
  feasibility: OpeningAuctionFinancialFeasibilityResult | null;
  pendingAction: PendingDraftAction | null;
  onSave: (
    payload: UpdateLobbyAuctionConfigPayload,
    onSettled?: (ok: boolean, errorMessages?: string[]) => void,
  ) => void;
}

interface EditableOvrTier {
  id: string;
  minOverall: number;
  maxOverall: number;
  referenceValue: number;
}

function validateOvrTiers(tiers: readonly EditableOvrTier[]): string | null {
  if (tiers.length === 0) {
    return "Adicione ao menos uma faixa cobrindo continuamente OVR 1–99.";
  }
  const sorted = [...tiers].sort((a, b) =>
    a.minOverall !== b.minOverall
      ? a.minOverall - b.minOverall
      : a.maxOverall - b.maxOverall,
  );
  if (sorted[0]!.minOverall !== MIN_OVR) {
    return `A tabela de OVR deve começar exatamente em ${MIN_OVR}.`;
  }
  for (let i = 0; i < sorted.length; i += 1) {
    const tier = sorted[i]!;
    if (
      !Number.isInteger(tier.minOverall) ||
      !Number.isInteger(tier.maxOverall) ||
      tier.minOverall < MIN_OVR ||
      tier.maxOverall > MAX_OVR ||
      tier.minOverall > tier.maxOverall
    ) {
      return `Faixa inválida (${tier.minOverall}–${tier.maxOverall}): use inteiros entre ${MIN_OVR} e ${MAX_OVR}.`;
    }
    if (
      !Number.isSafeInteger(tier.referenceValue) ||
      tier.referenceValue < 1 ||
      tier.referenceValue > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
    ) {
      return `O valor de referência da faixa ${tier.minOverall}–${tier.maxOverall} deve ser inteiro positivo (>= 1).`;
    }
    if (i > 0) {
      const prev = sorted[i - 1]!;
      if (tier.minOverall <= prev.maxOverall) {
        return `Há sobreposição entre as faixas ${prev.minOverall}–${prev.maxOverall} e ${tier.minOverall}–${tier.maxOverall}.`;
      }
      if (tier.minOverall !== prev.maxOverall + 1) {
        return `Há lacuna entre as faixas ${prev.minOverall}–${prev.maxOverall} e ${tier.minOverall}–${tier.maxOverall}.`;
      }
    }
  }
  if (sorted[sorted.length - 1]!.maxOverall !== MAX_OVR) {
    return `A tabela de OVR deve terminar exatamente em ${MAX_OVR}.`;
  }
  return null;
}

function buildInitialTiers(roomState: DraftRoomState): EditableOvrTier[] {
  const existing = roomState.config.ovrReferenceValueTiers ?? [];
  if (existing.length > 0) {
    return existing.map((tier, idx) => ({
      id: tier.id ?? `ovr-tier-${idx + 1}`,
      minOverall: tier.minOverall,
      maxOverall: tier.maxOverall,
      referenceValue: tier.referenceValue,
    }));
  }
  return [
    {
      id: "ovr-tier-1",
      minOverall: MIN_OVR,
      maxOverall: MAX_OVR,
      referenceValue: Math.max(
        1,
        roomState.config.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID,
      ),
    },
  ];
}

function buildInitialBudgets(roomState: DraftRoomState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const club of roomState.clubs) {
    map[club.id] = Math.max(
      0,
      Math.trunc(club.availableBalance ?? club.remainingBudget),
    );
  }
  return map;
}

function parseIntField(raw: string, fallback: number): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

/**
 * Regra: DRF-FIN-01 / FIN-VAL-01 / FIN-LED-03 (A14-02) — modal administrativo no Lobby
 * para ajustar piso fixo (`>= 1`), modo `% OVR` (`10%–100%`), tabela OVR (`1–99`),
 * temporizadores do leilão e aportes/orçamentos por clube antes de iniciar a sala.
 */
function DraftLobbyAuctionConfigForm({
  roomState,
  feasibility,
  pendingAction,
  onClose,
  onSave,
}: Omit<DraftLobbyAuctionConfigDialogProps, "open" | "onOpenChange"> & {
  onClose: () => void;
}) {
  const resolvedPolicy = resolveRoomOpeningBidPolicy(roomState.config);
  const symbol = roomState.config.currencySymbol;
  const isSubmitting = pendingAction?.kind === "lobby_config";

  const [ovrReferenceValueEnabled, setOvrReferenceValueEnabled] = useState(
    roomState.config.ovrReferenceValueEnabled === true,
  );
  const [openingBidMode, setOpeningBidMode] = useState<OpeningBidMode>(
    resolvedPolicy.policy.openingBidMode,
  );
  const [fixedOpeningBid, setFixedOpeningBid] = useState<number>(
    Math.max(
      1,
      roomState.config.fixedOpeningBid ??
        roomState.config.minReservePerRemainingSlot ??
        DEFAULT_FIXED_OPENING_BID,
    ),
  );
  const [openingBidOvrPercent, setOpeningBidOvrPercent] = useState<number>(
    roomState.config.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT,
  );
  const [minBidIncrement, setMinBidIncrement] = useState<number>(
    Math.max(1, roomState.config.minBidIncrement ?? DEFAULT_MIN_BID_INCREMENT),
  );
  const [auctionLotTimerSeconds, setAuctionLotTimerSeconds] = useState<number>(
    roomState.config.auctionLotTimerSeconds ??
      DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  );
  const [auctionAntiSnipingWindowSec, setAuctionAntiSnipingWindowSec] =
    useState<number>(
      roomState.config.auctionAntiSnipingWindowSec ??
        DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
    );
  const [auctionAntiSnipingExtensionSec, setAuctionAntiSnipingExtensionSec] =
    useState<number>(
      roomState.config.auctionAntiSnipingExtensionSec ??
        DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
    );
  const [ovrTiers, setOvrTiers] = useState<EditableOvrTier[]>(() =>
    buildInitialTiers(roomState),
  );
  const [budgetsByClubId, setBudgetsByClubId] = useState<
    Record<string, number>
  >(() => buildInitialBudgets(roomState));
  const [hasEditedForm, setHasEditedForm] = useState(false);
  const [submitErrors, setSubmitErrors] = useState<string[]>([]);

  const baselineBudgets = useMemo(
    () => buildInitialBudgets(roomState),
    [roomState],
  );

  const effectiveMode: OpeningBidMode = ovrReferenceValueEnabled
    ? openingBidMode
    : "fixed";

  const validationError = useMemo(() => {
    if (
      !Number.isSafeInteger(fixedOpeningBid) ||
      fixedOpeningBid < 1 ||
      fixedOpeningBid > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
    ) {
      return {
        field: "fixedOpeningBid" as const,
        message:
          "O piso fixo de lance inicial deve ser um número inteiro maior ou igual a 1.",
      };
    }
    if (
      effectiveMode === "ovr_reference_pct" &&
      (!Number.isInteger(openingBidOvrPercent) ||
        openingBidOvrPercent < MIN_OPENING_BID_OVR_PERCENT ||
        openingBidOvrPercent > MAX_OPENING_BID_OVR_PERCENT)
    ) {
      return {
        field: "openingBidOvrPercent" as const,
        message: `O fator percentual sobre a Tabela OVR deve ficar entre ${MIN_OPENING_BID_OVR_PERCENT}% e ${MAX_OPENING_BID_OVR_PERCENT}%.`,
      };
    }
    if (
      !Number.isSafeInteger(minBidIncrement) ||
      minBidIncrement < 1 ||
      minBidIncrement > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
    ) {
      return {
        field: "minBidIncrement" as const,
        message:
          "O incremento mínimo de lance deve ser um número inteiro maior ou igual a 1.",
      };
    }
    if (
      !Number.isInteger(auctionLotTimerSeconds) ||
      auctionLotTimerSeconds < MIN_OPENING_AUCTION_LOT_TIMER_SECONDS ||
      auctionLotTimerSeconds > MAX_OPENING_AUCTION_LOT_TIMER_SECONDS
    ) {
      return {
        field: "auctionLotTimerSeconds" as const,
        message: `O tempo do lote deve ficar entre ${MIN_OPENING_AUCTION_LOT_TIMER_SECONDS}s e ${MAX_OPENING_AUCTION_LOT_TIMER_SECONDS}s.`,
      };
    }
    if (
      !Number.isInteger(auctionAntiSnipingWindowSec) ||
      auctionAntiSnipingWindowSec < 0 ||
      auctionAntiSnipingWindowSec > MAX_OPENING_AUCTION_ANTI_SNIPING_SEC
    ) {
      return {
        field: "auctionAntiSnipingWindowSec" as const,
        message: `A janela de anti-sniping deve ficar entre 0s e ${MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s.`,
      };
    }
    if (
      !Number.isInteger(auctionAntiSnipingExtensionSec) ||
      auctionAntiSnipingExtensionSec < 0 ||
      auctionAntiSnipingExtensionSec > MAX_OPENING_AUCTION_ANTI_SNIPING_SEC
    ) {
      return {
        field: "auctionAntiSnipingExtensionSec" as const,
        message: `A extensão de anti-sniping deve ficar entre 0s e ${MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s.`,
      };
    }
    if (ovrReferenceValueEnabled) {
      const tiersError = validateOvrTiers(ovrTiers);
      if (tiersError) {
        return { field: "ovrTiers" as const, message: tiersError };
      }
    }
    for (const club of roomState.clubs) {
      const val = budgetsByClubId[club.id] ?? 0;
      if (
        !Number.isSafeInteger(val) ||
        val < 0 ||
        val > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
      ) {
        return {
          field: `club:${club.id}` as const,
          message: `Orçamento inválido para ${club.name}.`,
        };
      }
    }
    return null;
  }, [
    auctionAntiSnipingExtensionSec,
    auctionAntiSnipingWindowSec,
    auctionLotTimerSeconds,
    budgetsByClubId,
    effectiveMode,
    fixedOpeningBid,
    minBidIncrement,
    openingBidOvrPercent,
    ovrReferenceValueEnabled,
    ovrTiers,
    roomState.clubs,
  ]);

  // Recalcula localmente a viabilidade DRF-FIN-01 após qualquer edição válida (preview imediato)
  const displayedFeasibility =
    useMemo<OpeningAuctionFinancialFeasibilityResult | null>(() => {
      if (!hasEditedForm || validationError || roomState.pool.length === 0) {
        return feasibility;
      }
      const allocatedIds = new Set(roomState.picks.map((p) => p.playerId));
      const availablePool = roomState.pool
        .filter((p) => !allocatedIds.has(p.id))
        .map((p) => {
          const category = resolveDraftPositionCategory(p.position);
          return category ? { id: p.id, category, overall: p.overall } : null;
        })
        .filter(
          (
            item,
          ): item is { id: string; category: PositionCategory; overall: number } =>
            item !== null,
        );
      const posCounts = roomState.config.positionCounts;
      const targetPerClub = getTotalTargetPlayers(posCounts);
      const clubs = roomState.clubs.map((club) => {
        const clubPicks = roomState.picks.filter((p) => p.clubId === club.id);
        const remainingPositions: Record<PositionCategory, number> = {
          GK: posCounts.goalkeepers,
          DEF: posCounts.defenders,
          MID: posCounts.midfielders,
          FWD: posCounts.forwards,
        };
        const remainingOverallRules: Record<string, number> = {};
        for (const rule of roomState.config.overallRules) {
          remainingOverallRules[rule.id] = rule.quantity;
        }
        for (const pick of clubPicks) {
          remainingPositions[pick.category] = Math.max(
            0,
            remainingPositions[pick.category] - 1,
          );
          for (const rule of roomState.config.overallRules) {
            if (
              pick.overall >= rule.range.min &&
              pick.overall <= rule.range.max
            ) {
              remainingOverallRules[rule.id] = Math.max(
                0,
                (remainingOverallRules[rule.id] ?? 0) - 1,
              );
            }
          }
        }
        return {
          clubId: club.id,
          remainingPositions,
          remainingOverallRules,
          remainingSlots: Math.max(0, targetPerClub - clubPicks.length),
          initialBudget:
            budgetsByClubId[club.id] ?? baselineBudgets[club.id] ?? 0,
        };
      });

      return checkOpeningAuctionFinancialFeasibility({
        availablePool,
        clubs,
        overallRules: roomState.config.overallRules,
        pricingPolicy: {
          openingBidMode: effectiveMode,
          fixedOpeningBid,
          openingBidOvrPercent,
          ovrReferenceValueEnabled,
          ovrReferenceValueTiers: ovrReferenceValueEnabled ? ovrTiers : [],
        },
      });
    }, [
      baselineBudgets,
      budgetsByClubId,
      effectiveMode,
      feasibility,
      fixedOpeningBid,
      hasEditedForm,
      openingBidOvrPercent,
      ovrReferenceValueEnabled,
      ovrTiers,
      roomState.clubs,
      roomState.config.overallRules,
      roomState.config.positionCounts,
      roomState.picks,
      roomState.pool,
      validationError,
    ]);

  const deficitByClubId = useMemo(() => {
    const map = new Map<string, OpeningAuctionClubDeficit>();
    if (!displayedFeasibility) return map;
    for (const item of displayedFeasibility.clubDeficits) {
      map.set(item.clubId, item);
    }
    return map;
  }, [displayedFeasibility]);

  const handleCoverAllDeficits = () => {
    if (!displayedFeasibility || displayedFeasibility.clubDeficits.length === 0)
      return;
    setHasEditedForm(true);
    setBudgetsByClubId((prev) => {
      const next = { ...prev };
      for (const item of displayedFeasibility.clubDeficits) {
        next[item.clubId] = Math.max(
          next[item.clubId] ?? 0,
          item.minRequiredBudget,
        );
      }
      return next;
    });
  };

  const handleAddOvrTier = () => {
    setOvrTiers((prev) => {
      const last = prev[prev.length - 1];
      if (!last) {
        return [
          {
            id: `ovr-tier-${Date.now()}`,
            minOverall: MIN_OVR,
            maxOverall: MAX_OVR,
            referenceValue: Math.max(1, fixedOpeningBid),
          },
        ];
      }
      const nextMin = Math.min(MAX_OVR, last.maxOverall + 1);
      return [
        ...prev,
        {
          id: `ovr-tier-${prev.length + 1}-${Date.now()}`,
          minOverall: nextMin,
          maxOverall: MAX_OVR,
          referenceValue: last.referenceValue,
        },
      ];
    });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (validationError || isSubmitting) return;
    setSubmitErrors([]);

    const clubBudgetAdjustments = roomState.clubs
      .map((club) => ({
        clubId: club.id,
        targetBudget: budgetsByClubId[club.id] ?? baselineBudgets[club.id] ?? 0,
      }))
      .filter((entry) => entry.targetBudget !== baselineBudgets[entry.clubId]);

    const normalizedTiers: OvrReferenceValueTier[] | undefined =
      ovrReferenceValueEnabled
        ? [...ovrTiers]
            .sort((a, b) => a.minOverall - b.minOverall)
            .map((tier) => ({
              id: tier.id,
              minOverall: tier.minOverall,
              maxOverall: tier.maxOverall,
              referenceValue: tier.referenceValue,
            }))
        : undefined;

    const payload: UpdateLobbyAuctionConfigPayload = {
      openingBidMode: effectiveMode,
      fixedOpeningBid,
      ...(effectiveMode === "ovr_reference_pct"
        ? { openingBidOvrPercent }
        : {}),
      minBidIncrement,
      auctionLotTimerSeconds,
      auctionAntiSnipingWindowSec,
      auctionAntiSnipingExtensionSec,
      ovrReferenceValueEnabled,
      ...(normalizedTiers ? { ovrReferenceValueTiers: normalizedTiers } : {}),
      ...(clubBudgetAdjustments.length > 0 ? { clubBudgetAdjustments } : {}),
    };

    onSave(payload, (ok, errorMessages) => {
      if (ok) {
        onClose();
      } else if (errorMessages && errorMessages.length > 0) {
        setSubmitErrors(errorMessages);
      }
    });
  };

  const hasDeficits = Boolean(
    displayedFeasibility &&
      !displayedFeasibility.feasible &&
      displayedFeasibility.clubDeficits.length > 0,
  );
  const errorAlertId =
    validationError || submitErrors.length > 0
      ? "draft-lobby-config-error"
      : undefined;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 font-heading text-xl font-black uppercase tracking-tight text-foreground">
          <SlidersHorizontal
            className="size-5 text-primary"
            aria-hidden="true"
          />
          <span>Ajustar Leilão de Abertura &amp; Orçamentos</span>
        </DialogTitle>
        <DialogDescription className="font-sans text-xs text-muted-foreground">
          Ajustes aplicados diretamente no Lobby antes de travar o snapshot{" "}
          <span className="font-mono text-foreground">
            v{roomState.config.configVersion}
          </span>
          . Alterações de orçamento geram lançamento oficial auditável no ledger
          financeiro.
        </DialogDescription>
      </DialogHeader>

      <ScrollArea className="w-full [&>[data-radix-scroll-area-viewport]]:max-h-[62vh] [&>[data-radix-scroll-area-viewport]>div]:block!">
        <div className="space-y-5 pr-3.5">
          {/* Diagnóstico atual DRF-FIN-01 */}
          {displayedFeasibility && (
            <div
              className={cn(
                "rounded-xl border p-3.5 text-xs",
                displayedFeasibility.feasible
                  ? "border-primary/45 bg-primary/10"
                  : "border-tertiary/50 bg-tertiary/10",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {displayedFeasibility.feasible ? (
                    <CheckCircle2
                      className="size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="size-4 shrink-0 text-tertiary"
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-heading text-[11px] font-black uppercase tracking-wider text-foreground">
                    {displayedFeasibility.feasible
                      ? "Viabilidade Financeira Aprovada"
                      : "Orçamento Insuficiente no Leilão de Abertura"}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  Piso efetivo/vaga:{" "}
                  {formatDraftCurrency(
                    displayedFeasibility.effectiveFloorPerSlot,
                    symbol,
                  )}
                </span>
              </div>
              {!displayedFeasibility.feasible && (
                <p className="mt-1.5 font-sans text-[11px] leading-relaxed text-muted-foreground">
                  {displayedFeasibility.clubDeficits.length > 0
                    ? `${displayedFeasibility.clubDeficits.length} clube(s) precisam de aporte ou redução do piso mínimo para cobrir todas as vagas obrigatórias.`
                    : "A soma de orçamentos ou preços de referência da sala não permite fechar todos os elencos."}
                </p>
              )}
            </div>
          )}

          {/* Bloco 1: Precificação & Temporizadores */}
          <fieldset className="space-y-3 rounded-xl border border-border/80 bg-background/60 p-4">
            <legend className="px-1 font-heading text-[10px] font-black uppercase tracking-widest text-secondary">
              Regras de Precificação &amp; Relógio
            </legend>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-card/60 px-3 py-2.5">
              <div>
                <label
                  htmlFor="lobby-ovr-ref-toggle"
                  className="cursor-pointer font-heading text-[11px] font-bold uppercase tracking-wider text-foreground"
                >
                  Tabela de Valor de Referência por OVR
                </label>
                <p className="font-sans text-[11px] text-muted-foreground">
                  Desligada = mercado livre com piso fixo inteiro (&ge; 1).
                </p>
              </div>
              <Switch
                id="lobby-ovr-ref-toggle"
                checked={ovrReferenceValueEnabled}
                onCheckedChange={(checked) => {
                  setHasEditedForm(true);
                  setOvrReferenceValueEnabled(checked);
                  if (!checked) {
                    setOpeningBidMode("fixed");
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Modo do Lance Inicial
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={effectiveMode === "fixed"}
                  onClick={() => {
                    setHasEditedForm(true);
                    setOpeningBidMode("fixed");
                  }}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    effectiveMode === "fixed"
                      ? "border-primary/60 bg-primary/14 text-primary"
                      : "border-border/80 bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="block font-heading text-[11px] font-black uppercase">
                    Piso Fixo (&ge; 1)
                  </span>
                  <span className="block font-sans text-[10px] text-muted-foreground">
                    Mesmo lance inicial mínimo para qualquer atleta.
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!ovrReferenceValueEnabled}
                  aria-pressed={effectiveMode === "ovr_reference_pct"}
                  onClick={() => {
                    setHasEditedForm(true);
                    setOpeningBidMode("ovr_reference_pct");
                  }}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45",
                    effectiveMode === "ovr_reference_pct"
                      ? "border-primary/60 bg-primary/14 text-primary"
                      : "border-border/80 bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="block font-heading text-[11px] font-black uppercase">
                    % da Tabela OVR (10%–100%)
                  </span>
                  <span className="block font-sans text-[10px] text-muted-foreground">
                    Requer Tabela de Valor por OVR ativa (mínimo efetivo &ge; 1).
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="lobby-fixed-opening-bid"
                  className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Piso Fixo Inicial (&ge; 1)
                </label>
                <MonetaryInput
                  id="lobby-fixed-opening-bid"
                  currencySymbol={symbol}
                  compact
                  value={fixedOpeningBid}
                  invalid={validationError?.field === "fixedOpeningBid"}
                  aria-describedby={
                    validationError?.field === "fixedOpeningBid"
                      ? errorAlertId
                      : undefined
                  }
                  onChange={(val) => {
                    setHasEditedForm(true);
                    setFixedOpeningBid(val);
                  }}
                  disabled={isSubmitting}
                />
              </div>

              {effectiveMode === "ovr_reference_pct" && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="lobby-opening-bid-ovr-pct"
                    className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    Fator % sobre OVR ({MIN_OPENING_BID_OVR_PERCENT}–
                    {MAX_OPENING_BID_OVR_PERCENT}%)
                  </label>
                  <Input
                    id="lobby-opening-bid-ovr-pct"
                    type="text"
                    inputMode="numeric"
                    value={String(openingBidOvrPercent)}
                    disabled={isSubmitting}
                    aria-invalid={
                      validationError?.field === "openingBidOvrPercent" ||
                      undefined
                    }
                    aria-describedby={
                      validationError?.field === "openingBidOvrPercent"
                        ? errorAlertId
                        : undefined
                    }
                    onChange={(e) => {
                      setHasEditedForm(true);
                      setOpeningBidOvrPercent(
                        parseIntField(e.target.value, openingBidOvrPercent),
                      );
                    }}
                    className="h-9 border-border/80 bg-card font-mono text-xs font-bold tabular-nums"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="lobby-min-bid-increment"
                  className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Incremento Mínimo (&ge; 1)
                </label>
                <MonetaryInput
                  id="lobby-min-bid-increment"
                  currencySymbol={symbol}
                  compact
                  value={minBidIncrement}
                  invalid={validationError?.field === "minBidIncrement"}
                  aria-describedby={
                    validationError?.field === "minBidIncrement"
                      ? errorAlertId
                      : undefined
                  }
                  onChange={(val) => {
                    setHasEditedForm(true);
                    setMinBidIncrement(val);
                  }}
                  disabled={isSubmitting}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="lobby-lot-timer-seconds"
                  className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Timer do Lote ({MIN_OPENING_AUCTION_LOT_TIMER_SECONDS}–
                  {MAX_OPENING_AUCTION_LOT_TIMER_SECONDS}s)
                </label>
                <Input
                  id="lobby-lot-timer-seconds"
                  type="text"
                  inputMode="numeric"
                  value={String(auctionLotTimerSeconds)}
                  disabled={isSubmitting}
                  aria-invalid={
                    validationError?.field === "auctionLotTimerSeconds" ||
                    undefined
                  }
                  aria-describedby={
                    validationError?.field === "auctionLotTimerSeconds"
                      ? errorAlertId
                      : undefined
                  }
                  onChange={(e) => {
                    setHasEditedForm(true);
                    setAuctionLotTimerSeconds(
                      parseIntField(e.target.value, auctionLotTimerSeconds),
                    );
                  }}
                  className="h-9 border-border/80 bg-card font-mono text-xs font-bold tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="lobby-anti-sniping-window"
                  className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Janela Anti-Sniping (0–{MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s)
                </label>
                <Input
                  id="lobby-anti-sniping-window"
                  type="text"
                  inputMode="numeric"
                  value={String(auctionAntiSnipingWindowSec)}
                  disabled={isSubmitting}
                  aria-invalid={
                    validationError?.field === "auctionAntiSnipingWindowSec" ||
                    undefined
                  }
                  aria-describedby={
                    validationError?.field === "auctionAntiSnipingWindowSec"
                      ? errorAlertId
                      : undefined
                  }
                  onChange={(e) => {
                    setHasEditedForm(true);
                    setAuctionAntiSnipingWindowSec(
                      parseIntField(
                        e.target.value,
                        auctionAntiSnipingWindowSec,
                      ),
                    );
                  }}
                  className="h-9 border-border/80 bg-card font-mono text-xs font-bold tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="lobby-anti-sniping-extension"
                  className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Extensão Anti-Sniping (0–
                  {MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s)
                </label>
                <Input
                  id="lobby-anti-sniping-extension"
                  type="text"
                  inputMode="numeric"
                  value={String(auctionAntiSnipingExtensionSec)}
                  disabled={isSubmitting}
                  aria-invalid={
                    validationError?.field ===
                      "auctionAntiSnipingExtensionSec" || undefined
                  }
                  aria-describedby={
                    validationError?.field === "auctionAntiSnipingExtensionSec"
                      ? errorAlertId
                      : undefined
                  }
                  onChange={(e) => {
                    setHasEditedForm(true);
                    setAuctionAntiSnipingExtensionSec(
                      parseIntField(
                        e.target.value,
                        auctionAntiSnipingExtensionSec,
                      ),
                    );
                  }}
                  className="h-9 border-border/80 bg-card font-mono text-xs font-bold tabular-nums"
                />
              </div>
            </div>
          </fieldset>

          {/* Bloco 2: Tabela de Valor de Referência por OVR (quando ativa) */}
          {ovrReferenceValueEnabled && (
            <fieldset className="space-y-2.5 rounded-xl border border-border/80 bg-background/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <legend className="px-1 font-heading text-[10px] font-black uppercase tracking-widest text-quaternary">
                  Faixas de Referência por OVR (1–99 contínua)
                </legend>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={handleAddOvrTier}
                  className="h-7 cursor-pointer gap-1 border-border/80 bg-card px-2 font-heading text-[10px] font-bold uppercase"
                >
                  <Plus className="size-3" aria-hidden="true" />
                  <span>Faixa</span>
                </Button>
              </div>

              <div className="space-y-2">
                {ovrTiers.map((tier, index) => (
                  <div
                    key={tier.id}
                    className="grid grid-cols-[64px_64px_minmax(0,1fr)_32px] items-center gap-2"
                  >
                    <Input
                      type="text"
                      inputMode="numeric"
                      aria-label={`OVR mínimo da faixa ${index + 1}`}
                      aria-invalid={
                        validationError?.field === "ovrTiers" || undefined
                      }
                      aria-describedby={
                        validationError?.field === "ovrTiers"
                          ? errorAlertId
                          : undefined
                      }
                      value={String(tier.minOverall)}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setHasEditedForm(true);
                        const nextVal = parseIntField(
                          e.target.value,
                          tier.minOverall,
                        );
                        setOvrTiers((prev) =>
                          prev.map((item, i) =>
                            i === index
                              ? { ...item, minOverall: nextVal }
                              : item,
                          ),
                        );
                      }}
                      className="h-9 border-border/80 bg-card px-2 text-center font-mono text-xs tabular-nums"
                    />
                    <Input
                      type="text"
                      inputMode="numeric"
                      aria-label={`OVR máximo da faixa ${index + 1}`}
                      aria-invalid={
                        validationError?.field === "ovrTiers" || undefined
                      }
                      aria-describedby={
                        validationError?.field === "ovrTiers"
                          ? errorAlertId
                          : undefined
                      }
                      value={String(tier.maxOverall)}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setHasEditedForm(true);
                        const nextVal = parseIntField(
                          e.target.value,
                          tier.maxOverall,
                        );
                        setOvrTiers((prev) =>
                          prev.map((item, i) =>
                            i === index
                              ? { ...item, maxOverall: nextVal }
                              : item,
                          ),
                        );
                      }}
                      className="h-9 border-border/80 bg-card px-2 text-center font-mono text-xs tabular-nums"
                    />
                    <MonetaryInput
                      aria-label={`Valor de referência da faixa ${index + 1}`}
                      currencySymbol={symbol}
                      compact
                      invalid={validationError?.field === "ovrTiers"}
                      aria-describedby={
                        validationError?.field === "ovrTiers"
                          ? errorAlertId
                          : undefined
                      }
                      value={tier.referenceValue}
                      disabled={isSubmitting}
                      onChange={(nextVal) => {
                        setHasEditedForm(true);
                        setOvrTiers((prev) =>
                          prev.map((item, i) =>
                            i === index
                              ? { ...item, referenceValue: nextVal }
                              : item,
                          ),
                        );
                      }}
                    />
                    <button
                      type="button"
                      disabled={isSubmitting || ovrTiers.length <= 1}
                      aria-label={`Remover faixa ${index + 1}`}
                      onClick={() => {
                        setHasEditedForm(true);
                        setOvrTiers((prev) =>
                          prev.filter((_, i) => i !== index),
                        );
                      }}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </fieldset>
          )}

          {/* Bloco 3: Orçamentos / Aportes dos Clubes */}
          <fieldset className="space-y-3 rounded-xl border border-border/80 bg-background/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="px-1 font-heading text-[10px] font-black uppercase tracking-widest text-primary">
                Orçamento Inicial dos Clubes (Aportes / Ajustes)
              </legend>
              {hasDeficits && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={handleCoverAllDeficits}
                  className="h-7 cursor-pointer gap-1 border-primary/50 bg-primary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 hover:text-primary"
                >
                  <Sparkles className="size-3" aria-hidden="true" />
                  <span>Cobrir Déficits Mínimos</span>
                </Button>
              )}
            </div>

            <div className="space-y-2">
              {roomState.clubs.map((club) => {
                const deficitInfo = deficitByClubId.get(club.id);
                const minRequired =
                  displayedFeasibility?.minRequiredBudgetByClubId[club.id];
                const currentTarget =
                  budgetsByClubId[club.id] ?? baselineBudgets[club.id] ?? 0;

                return (
                  <div
                    key={club.id}
                    className={cn(
                      "flex flex-col gap-2 rounded-lg border p-2.5 sm:flex-row sm:items-center sm:justify-between",
                      deficitInfo
                        ? "border-tertiary/45 bg-tertiary/8"
                        : "border-border/70 bg-card/60",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-primary">
                          {club.abbreviation}
                        </span>
                        <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                          {club.name}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        {minRequired !== undefined
                          ? `Mínimo exigido: ${formatDraftCurrency(minRequired, symbol)}`
                          : `Atual: ${formatDraftCurrency(baselineBudgets[club.id] ?? 0, symbol)}`}
                        {deficitInfo && (
                          <span className="ml-1.5 font-bold text-tertiary">
                            • Déficit{" "}
                            {formatDraftCurrency(deficitInfo.deficit, symbol)}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="w-full shrink-0 sm:w-48">
                      <MonetaryInput
                        aria-label={`Orçamento alvo de ${club.name}`}
                        currencySymbol={symbol}
                        compact
                        tone={deficitInfo ? "destructive" : "default"}
                        invalid={validationError?.field === `club:${club.id}`}
                        aria-describedby={
                          validationError?.field === `club:${club.id}`
                            ? errorAlertId
                            : undefined
                        }
                        value={currentTarget}
                        disabled={isSubmitting}
                        onChange={(val) => {
                          setHasEditedForm(true);
                          setBudgetsByClubId((prev) => ({
                            ...prev,
                            [club.id]: val,
                          }));
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>
        </div>
      </ScrollArea>

      {(validationError || submitErrors.length > 0) && (
        <div
          id="draft-lobby-config-error"
          role="alert"
          className="space-y-1 rounded-xl border border-tertiary/55 bg-tertiary/12 p-3 text-xs text-foreground"
        >
          {validationError && (
            <div className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 size-4 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <span>{validationError.message}</span>
            </div>
          )}
          {submitErrors.map((msg, idx) => (
            <div key={`lobby-err-${idx}`} className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 size-4 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <span>{msg}</span>
            </div>
          ))}
        </div>
      )}

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={onClose}
          className="cursor-pointer border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-wider"
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || Boolean(validationError)}
          className="cursor-pointer gap-2 bg-primary font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          {isSubmitting ? (
            <>
              <Loader2
                className="size-4 motion-safe:animate-spin"
                aria-hidden="true"
              />
              <span>Salvando Ajustes...</span>
            </>
          ) : (
            <>
              <Coins className="size-4" aria-hidden="true" />
              <span>Salvar Ajustes no Lobby</span>
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DraftLobbyAuctionConfigDialog({
  open,
  onOpenChange,
  roomState,
  feasibility,
  pendingAction,
  onSave,
}: DraftLobbyAuctionConfigDialogProps) {
  const isSubmitting = pendingAction?.kind === "lobby_config";

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isSubmitting) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="border-border bg-bento-card sm:max-w-2xl">
        {open && (
          <DraftLobbyAuctionConfigForm
            key={`${roomState.config.configVersion}-${roomState.version}`}
            roomState={roomState}
            feasibility={feasibility}
            pendingAction={pendingAction}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
