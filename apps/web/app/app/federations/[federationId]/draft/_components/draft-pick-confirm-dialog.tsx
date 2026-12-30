"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Gavel,
  Loader2,
  Shield,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import {
  computeClubMaxAllowedBid,
  computeOpeningAuctionBid,
  formatDraftCurrency,
  formatDraftRuleViolation,
  resolveDraftPlayerSalaryByOvr,
  resolveDraftPositionCategory,
  resolveRoomOpeningBidPolicy,
  validateAuctionNomination,
  type ClubDraftRoomSummary,
  type DraftPickValidationResult,
  type DraftPlayer,
  type DraftRoomClub,
  type DraftRoomState,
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
import { MonetaryInput } from "@repo/ui/components/ui/monetary-input";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import type { PendingDraftAction } from "./use-federation-draft-room";

interface DraftPickConfirmDialogProps {
  roomState: DraftRoomState;
  player: DraftPlayer | null;
  operatingClub?: DraftRoomClub | null;
  operatingClubSummary?: ClubDraftRoomSummary | null;
  isOperatingVacantClub?: boolean;
  validation: DraftPickValidationResult | null;
  submitErrors?: readonly string[];
  pendingAction: PendingDraftAction | null;
  onClose: () => void;
  onConfirm: (openingBidOverride?: number) => void;
}

function DraftPickConfirmContent({
  roomState,
  player,
  operatingClub,
  operatingClubSummary,
  isOperatingVacantClub,
  validation,
  submitErrors,
  pendingAction,
  onClose,
  onConfirm,
}: Omit<DraftPickConfirmDialogProps, "player"> & {
  player: DraftPlayer;
}) {
  const isAuction = roomState.config.draftMode === "opening_auction";
  const isSubmitting =
    pendingAction?.kind === "pick" || pendingAction?.kind === "nominate";
  const posStyle = getPlayerPositionStyle(player.position);
  const symbol = roomState.config.currencySymbol;

  const baseOpeningBid = useMemo(
    () =>
      isAuction
        ? computeOpeningAuctionBid(
            player.overall,
            resolveRoomOpeningBidPolicy(roomState.config).policy,
          )
        : null,
    [isAuction, player.overall, roomState.config],
  );

  // Regra: DRF-FIN-01 (A14-15) — input opcional de `openingBidOverride` pré-preenchido com o piso mínimo
  const [openingBidAmount, setOpeningBidAmount] = useState<number>(
    baseOpeningBid ?? 1,
  );

  const effectiveValidation = useMemo<DraftPickValidationResult | null>(() => {
    if (!isAuction || !operatingClub) {
      return validation;
    }
    const evaluatedAtMs =
      validation?.evaluatedAtMs ?? roomState.turnStartedAtMs ?? 0;
    const nominationCheck = validateAuctionNomination(roomState, {
      clubId: operatingClub.id,
      playerId: player.id,
      openingBidOverride:
        baseOpeningBid !== null && openingBidAmount !== baseOpeningBid
          ? openingBidAmount
          : undefined,
      nowMs: evaluatedAtMs,
    });
    return nominationCheck.validation;
  }, [
    baseOpeningBid,
    isAuction,
    openingBidAmount,
    operatingClub,
    player.id,
    roomState,
    validation,
  ]);

  const playerSalary = resolveDraftPlayerSalaryByOvr(
    player.overall,
    roomState.config,
  );
  const canConfirm =
    Boolean(effectiveValidation?.valid) &&
    !isSubmitting &&
    (!isAuction || openingBidAmount >= (baseOpeningBid ?? 1));

  const hasOverrideModified =
    isAuction && baseOpeningBid !== null && openingBidAmount !== baseOpeningBid;

  // Regra: DRF-FIN-01 / FIN-VAL-01 — calcula o teto seguro para o atleta candidato específico
  // (alinhado 1:1 a `validateAuctionNomination` inclusive em `ovr_reference_pct` + `overallRules`).
  const maxSafeBid = useMemo(() => {
    if (!isAuction || !operatingClub || !operatingClubSummary) return null;
    const category = resolveDraftPositionCategory(player.position);
    if (!category || baseOpeningBid === null) {
      return operatingClubSummary.maxAllowedBid;
    }
    return computeClubMaxAllowedBid(
      roomState,
      operatingClub,
      operatingClubSummary.totalPlayers,
      {
        id: player.id,
        category,
        overall: player.overall,
        openingBid: baseOpeningBid,
      },
    );
  }, [
    baseOpeningBid,
    isAuction,
    operatingClub,
    operatingClubSummary,
    player.id,
    player.overall,
    player.position,
    roomState,
  ]);
  const hasValidationErrors = Boolean(
    effectiveValidation && effectiveValidation.errors.length > 0,
  );

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-bento-card sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
          {isAuction
            ? "Confirmar Nomeação no Leilão"
            : "Confirmar Escolha no Draft"}
        </DialogTitle>
        <DialogDescription className="font-sans text-xs text-muted-foreground">
          O servidor revalida integralmente todas as regras do snapshot{" "}
          <span className="font-mono tabular-nums text-foreground">
            v{roomState.config.configVersion}
          </span>{" "}
          antes de efetivar a escolha.
        </DialogDescription>
      </DialogHeader>

      {/* Regra: FED-MEM-08 (A14-15) — identifica explicitamente o clube vago alvo */}
      {isOperatingVacantClub && operatingClub && (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-quaternary/50 bg-quaternary/12 p-3 text-xs text-foreground"
        >
          <Shield
            className="mt-0.5 size-4 shrink-0 text-quaternary"
            aria-hidden="true"
          />
          <div>
            <p className="font-heading text-[11px] font-black uppercase tracking-wider text-quaternary">
              Operando Clube Vago: {operatingClub.name} (
              {operatingClub.abbreviation})
            </p>
            <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
              Esta {isAuction ? "nomeação" : "escolha"} será registrada para o
              clube vago acima, e não para o seu clube pessoal.
            </p>
          </div>
        </div>
      )}

      {/* Cartão do Atleta */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/75 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border border-border/80 bg-card tabular-nums">
            <span
              className={cn(
                "font-heading text-xl font-black leading-none",
                getRatingTextColor(player.overall),
              )}
            >
              {player.overall}
            </span>
            <span className="mt-0.5 font-mono text-[8px] uppercase text-muted-foreground">
              OVR
            </span>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                  posStyle.bg,
                  posStyle.border,
                  posStyle.text,
                )}
              >
                {player.position}
              </span>
              <span className="truncate font-heading text-base font-black text-foreground">
                {player.name}
              </span>
            </div>
            <p className="truncate font-sans text-xs text-muted-foreground">
              {player.nationality} • {player.originalClub}
              {playerSalary > 0 && (
                <span className="ml-1.5 font-mono text-secondary tabular-nums">
                  • Salário {formatDraftCurrency(playerSalary, symbol)}/rod
                </span>
              )}
            </p>
          </div>
        </div>

        {baseOpeningBid !== null && (
          <div className="shrink-0 text-right tabular-nums">
            <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              Piso Mínimo
            </span>
            <span className="font-heading text-sm font-black text-quaternary">
              {formatDraftCurrency(baseOpeningBid, symbol)}
            </span>
          </div>
        )}
      </div>

      {/* Input opcional de Lance de Abertura (`openingBidOverride`) */}
      {isAuction && baseOpeningBid !== null && (
        <div className="space-y-2 rounded-xl border border-border/80 bg-background/65 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="draft-nomination-opening-bid"
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Lance de Abertura (opcional)
            </label>
            {hasOverrideModified && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setOpeningBidAmount(baseOpeningBid)}
                className="cursor-pointer rounded-sm px-1 font-mono text-[10px] font-bold text-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Usar piso ({formatDraftCurrency(baseOpeningBid, symbol)})
              </button>
            )}
          </div>

          <MonetaryInput
            id="draft-nomination-opening-bid"
            currencySymbol={symbol}
            value={openingBidAmount}
            disabled={isSubmitting}
            invalid={Boolean(
              effectiveValidation &&
                effectiveValidation.errors.some(
                  (err) => err.path === "openingBidOverride",
                ),
            )}
            aria-describedby={
              hasValidationErrors ? "draft-nomination-errors" : undefined
            }
            onChange={setOpeningBidAmount}
          />

          <p className="font-sans text-[11px] text-muted-foreground tabular-nums">
            Mínimo:{" "}
            <strong className="text-foreground">
              {formatDraftCurrency(baseOpeningBid, symbol)}
            </strong>
            {maxSafeBid !== null && (
              <>
                {" "}
                • Teto seguro do clube:{" "}
                <strong className="text-quaternary">
                  {formatDraftCurrency(maxSafeBid, symbol)}
                </strong>
              </>
            )}
          </p>
        </div>
      )}

      {/* Relatório completo de regras (erros + avisos) */}
      {effectiveValidation && (
        <div className="space-y-2.5">
          {effectiveValidation.errors.length === 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/45 bg-primary/10 p-3 text-xs text-primary">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-heading text-[11px] font-black uppercase tracking-wider">
                  Pré-validação Aprovada
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-foreground/90">
                  Todas as cotas posicionais, faixas de Overall e o fechamento
                  global da sala estão conformes.
                </p>
              </div>
            </div>
          ) : (
            <div
              id="draft-nomination-errors"
              role="alert"
              className="space-y-1.5 rounded-xl border border-tertiary/50 bg-tertiary/10 p-3"
            >
              <p className="font-heading text-[10px] font-black uppercase tracking-widest tabular-nums text-tertiary">
                {effectiveValidation.errors.length === 1
                  ? "1 violação impede esta escolha:"
                  : `${effectiveValidation.errors.length} violações impedem esta escolha:`}
              </p>
              <ul className="space-y-1.5">
                {effectiveValidation.errors.map((violation, idx) => {
                  const formatted = formatDraftRuleViolation(violation);
                  return (
                    <li
                      key={`${violation.code}-${violation.path ?? idx}`}
                      className="flex items-start gap-2 text-[11px] text-foreground"
                    >
                      <AlertCircle
                        className="mt-0.5 size-3.5 shrink-0 text-tertiary"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="text-tertiary">
                          {formatted.title}:
                        </strong>{" "}
                        {formatted.detail}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {effectiveValidation.warnings.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-quaternary/45 bg-quaternary/10 p-3">
              {effectiveValidation.warnings.map((warning, idx) => {
                const formatted = formatDraftRuleViolation(warning);
                return (
                  <div
                    key={`${warning.code}-${warning.path ?? idx}`}
                    className="flex items-start gap-2 text-[11px] text-foreground"
                  >
                    <AlertTriangle
                      className="mt-0.5 size-3.5 shrink-0 text-quaternary"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="text-quaternary">
                        {formatted.title}:
                      </strong>{" "}
                      {formatted.detail}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {submitErrors && submitErrors.length > 0 && (
        <div
          role="alert"
          className="space-y-1.5 rounded-xl border border-tertiary/55 bg-tertiary/12 p-3 text-xs text-foreground"
        >
          {submitErrors.map((errMsg, idx) => (
            <div key={`submit-err-${idx}`} className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 size-4 shrink-0 text-tertiary"
                aria-hidden="true"
              />
              <span>{errMsg}</span>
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
          Fechar
        </Button>

        <Button
          type="button"
          disabled={!canConfirm}
          onClick={() =>
            onConfirm(hasOverrideModified ? openingBidAmount : undefined)
          }
          className="cursor-pointer gap-2 bg-primary font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
        >
          {isSubmitting ? (
            <>
              <Loader2
                className="size-4 motion-safe:animate-spin"
                aria-hidden="true"
              />
              <span>Confirmando no servidor...</span>
            </>
          ) : isAuction ? (
            <>
              <Gavel className="size-4" aria-hidden="true" />
              <span>
                Nomear por {formatDraftCurrency(openingBidAmount, symbol)}
              </span>
            </>
          ) : (
            <>
              <UserPlus className="size-4" aria-hidden="true" />
              <span>Confirmar Pick Oficial</span>
            </>
          )}
        </Button>
      </DialogFooter>

      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <ShieldCheck
          className="size-3.5 shrink-0 text-primary"
          aria-hidden="true"
        />
        <span>
          Escolha definitiva e auditável após confirmação oficial do servidor.
        </span>
      </div>
    </DialogContent>
  );
}

export function DraftPickConfirmDialog({
  roomState,
  player,
  operatingClub = null,
  operatingClubSummary = null,
  isOperatingVacantClub = false,
  validation,
  submitErrors = [],
  pendingAction,
  onClose,
  onConfirm,
}: DraftPickConfirmDialogProps) {
  const isSubmitting =
    pendingAction?.kind === "pick" || pendingAction?.kind === "nominate";

  return (
    <Dialog
      open={Boolean(player)}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      {player && (
        <DraftPickConfirmContent
          key={`${player.id}-${operatingClub?.id ?? "none"}`}
          roomState={roomState}
          player={player}
          operatingClub={operatingClub}
          operatingClubSummary={operatingClubSummary}
          isOperatingVacantClub={isOperatingVacantClub}
          validation={validation}
          submitErrors={submitErrors}
          pendingAction={pendingAction}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      )}
    </Dialog>
  );
}
