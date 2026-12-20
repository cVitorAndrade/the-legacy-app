"use client";

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Gavel,
  Loader2,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  computeOpeningBidByOvr,
  formatDraftCurrency,
  formatDraftRuleViolation,
  type DraftPickValidationResult,
  type DraftPlayer,
  type DraftRoomState,
} from "@repo/draft-core";
import type { PendingDraftAction } from "./use-federation-draft-room";

interface DraftPickConfirmDialogProps {
  roomState: DraftRoomState;
  player: DraftPlayer | null;
  validation: DraftPickValidationResult | null;
  submitErrors?: readonly string[];
  pendingAction: PendingDraftAction | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function DraftPickConfirmDialog({
  roomState,
  player,
  validation,
  submitErrors = [],
  pendingAction,
  onClose,
  onConfirm,
}: DraftPickConfirmDialogProps) {
  const isAuction = roomState.config.draftMode === "opening_auction";
  const isSubmitting =
    pendingAction?.kind === "pick" || pendingAction?.kind === "nominate";
  const canConfirm = Boolean(player && validation?.valid) && !isSubmitting;
  const posStyle = player ? getPlayerPositionStyle(player.position) : null;
  const openingBid =
    player && isAuction
      ? computeOpeningBidByOvr(
          player.overall,
          roomState.config.openingBidByOvrReference,
          roomState.config.minReservePerRemainingSlot,
        )
      : null;

  return (
    <Dialog
      open={Boolean(player)}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      {player && posStyle && (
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
              </p>
            </div>
          </div>

          {openingBid !== null && (
            <div className="shrink-0 text-right tabular-nums">
              <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                Lance Inicial
              </span>
              <span className="font-heading text-sm font-black text-quaternary">
                {formatDraftCurrency(
                  openingBid,
                  roomState.config.currencySymbol,
                )}
              </span>
            </div>
          )}
        </div>

        {/* Relatório completo de regras (erros + avisos) */}
        {validation && (
          <div className="space-y-2.5">
            {validation.errors.length === 0 ? (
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
                role="alert"
                className="space-y-1.5 rounded-xl border border-tertiary/50 bg-tertiary/10 p-3"
              >
                <p className="font-heading text-[10px] font-black uppercase tracking-widest tabular-nums text-tertiary">
                  {validation.errors.length === 1
                    ? "1 violação impede esta escolha:"
                    : `${validation.errors.length} violações impedem esta escolha:`}
                </p>
                <ul className="space-y-1.5">
                  {validation.errors.map((violation, idx) => {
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

            {validation.warnings.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-quaternary/45 bg-quaternary/10 p-3">
                {validation.warnings.map((warning, idx) => {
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

        {submitErrors.length > 0 && (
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
            onClick={onConfirm}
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
                <span>Nomear Atleta</span>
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
      )}
    </Dialog>
  );
}
