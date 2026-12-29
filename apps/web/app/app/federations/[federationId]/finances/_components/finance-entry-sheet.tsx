"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import z from "zod";
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  Info,
  Loader2,
  Lock,
  ReceiptText,
  RotateCcw,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/ui/sheet";
import { cn } from "@repo/ui/lib/utils";
import {
  FINANCE_MAX_DESCRIPTION_LENGTH,
  FINANCE_MIN_DESCRIPTION_LENGTH,
} from "../../../../../../types/finances";
import {
  formatFinanceCurrency,
  formatLedgerTimestampBr,
  formatSignedFinanceCurrency,
  getLedgerCategoryMeta,
  isManuallyReversibleLedgerCategory,
  type FederationFinancePolicy,
  type FinancialLedgerEntry,
  type LedgerBalanceSummary,
} from "./finance-engine";
import type { FinanceAsyncActionOutcome } from "./use-federation-finances";

const reverseEntrySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(
      FINANCE_MIN_DESCRIPTION_LENGTH,
      `Informe uma justificativa clara (mínimo ${FINANCE_MIN_DESCRIPTION_LENGTH} caracteres).`,
    )
    .max(
      FINANCE_MAX_DESCRIPTION_LENGTH,
      `A justificativa deve ter no máximo ${FINANCE_MAX_DESCRIPTION_LENGTH} caracteres.`,
    ),
});

type ReverseEntryFormValues = z.infer<typeof reverseEntrySchema>;

interface FinanceEntrySheetProps {
  entry: FinancialLedgerEntry | null;
  policy: FederationFinancePolicy | null;
  balances: LedgerBalanceSummary | null;
  federationTimezone: string;
  canWriteTreasury?: boolean;
  canReverse: boolean;
  isEconomyFrozen?: boolean;
  isSeasonFinished?: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onReverseEntry: (
    targetEntryId: string,
    reason: string,
  ) => Promise<FinanceAsyncActionOutcome>;
}

export function FinanceEntrySheet({
  entry,
  policy,
  balances,
  federationTimezone,
  canWriteTreasury = false,
  canReverse,
  isEconomyFrozen = false,
  isSeasonFinished = false,
  isSubmitting,
  onClose,
  onReverseEntry,
}: FinanceEntrySheetProps) {
  const isOpen = Boolean(entry && policy && balances);
  const [cached, setCached] = useState<{
    entry: FinancialLedgerEntry;
    policy: FederationFinancePolicy;
    balances: LedgerBalanceSummary;
  } | null>(null);
  const [awaitingFinalConfirm, setAwaitingFinalConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ReverseEntryFormValues>({
    resolver: zodResolver(reverseEntrySchema),
    defaultValues: { reason: "" },
  });

  const entryId = entry?.id ?? null;

  useEffect(() => {
    if (entry && policy && balances) {
      setCached({ entry, policy, balances });
    }
  }, [entry, policy, balances]);

  // Reseta o formulário apenas quando muda o lançamento inspecionado (evita apagar digitação em re-renders)
  useEffect(() => {
    reset({ reason: "" });
    setAwaitingFinalConfirm(false);
    setServerError(null);
  }, [entryId, reset]);

  const displayed =
    entry && policy && balances ? { entry, policy, balances } : cached;

  const isAlreadyReversed = Boolean(
    displayed &&
      (displayed.entry.isReversed ||
        displayed.balances.reversedEntryIds.has(displayed.entry.id)),
  );
  // Regra: FIN-LED-02 (A15-02) — estorno manual restrito exclusivamente às 10 categorias unilaterais
  const isCategoryManuallyReversible = Boolean(
    displayed && isManuallyReversibleLedgerCategory(displayed.entry.category),
  );
  const canExecuteManualReversal =
    canReverse &&
    isCategoryManuallyReversible &&
    !isAlreadyReversed &&
    !isEconomyFrozen &&
    !isSeasonFinished;

  const manualReversalBlockedReason = (() => {
    if (!displayed || isAlreadyReversed || !canWriteTreasury) return null;
    if (isSeasonFinished) {
      return "Estornos manuais ficam bloqueados em temporadas encerradas (histórico congelado).";
    }
    if (isEconomyFrozen) {
      return "Estornos manuais ficam bloqueados enquanto a economia do clube estiver congelada (clube vago).";
    }
    if (!isCategoryManuallyReversible) {
      if (displayed.entry.category === "salary_payroll") {
        return "Lançamentos de Folha Salarial não permitem estorno manual. Caso precise corrigir um valor pontual, registre um Ajuste Administrativo auditado.";
      }
      if (
        displayed.entry.category === "opening_balance" ||
        displayed.entry.category === "reversal"
      ) {
        return "Lançamentos de abertura e estornos não podem ser estornados manualmente.";
      }
      return "Esta categoria é acoplada a estado de mercado/leilão/escrow e não permite estorno unilateral na tesouraria.";
    }
    return null;
  })();

  const onValidSubmit = async (values: ReverseEntryFormValues) => {
    if (!displayed || isSubmitting || !canExecuteManualReversal) return;
    setServerError(null);

    // Passo explícito de confirmação para ação irreversível (estados-de-interface.md)
    if (!awaitingFinalConfirm) {
      setAwaitingFinalConfirm(true);
      return;
    }

    const result = await onReverseEntry(displayed.entry.id, values.reason);
    if (!result.ok) {
      if (result.code === "INVALID_REASON") {
        setError("reason", { type: "server", message: result.message });
        setAwaitingFinalConfirm(false);
      } else {
        setServerError(result.message);
      }
      return;
    }

    reset({ reason: "" });
    setAwaitingFinalConfirm(false);
    setServerError(null);
    onClose();
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      {displayed && (
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 border-l border-border/85 bg-bento-card p-0 sm:max-w-lg"
        >
          <SheetHeader className="border-b border-border/75 bg-card/70 p-5 text-left">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/45 bg-secondary/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-secondary">
                <ReceiptText className="size-3" aria-hidden="true" />
                <span>
                  Lançamento #
                  {String(displayed.entry.sequence).padStart(3, "0")}
                </span>
              </span>
              <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {getLedgerCategoryMeta(displayed.entry.category).label}
              </span>
            </div>

            <SheetTitle className="mt-2 font-heading text-xl font-black uppercase tracking-tight text-foreground">
              {displayed.entry.description}
            </SheetTitle>
            <SheetDescription className="font-sans text-xs text-muted-foreground">
              Registro imutável do livro-razão auditável do clube.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-5 overflow-y-auto p-5 scrollbar-thin">
            {/* Cartão de Valor & Saldo */}
            <div className="rounded-xl border border-border/80 bg-background/70 p-4 tabular-nums">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Movimentação (
                  {displayed.entry.direction === "credit"
                    ? "Crédito"
                    : "Débito"}
                  )
                </span>
                <span
                  className={cn(
                    "font-heading text-2xl font-black",
                    displayed.entry.signedAmount >= 0
                      ? "text-primary"
                      : "text-tertiary",
                  )}
                >
                  {formatSignedFinanceCurrency(
                    displayed.entry.signedAmount,
                    displayed.policy.currencySymbol,
                  )}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                <span className="text-muted-foreground">
                  Saldo livre após este lançamento
                </span>
                <span className="font-mono font-bold text-foreground">
                  {formatFinanceCurrency(
                    displayed.entry.runningBalance ??
                      displayed.balances.runningBalanceById.get(
                        displayed.entry.id,
                      ) ??
                      0,
                    displayed.policy.currencySymbol,
                  )}
                </span>
              </div>

              {displayed.entry.escrowDelta !== 0 && (
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    Impacto em Escrow
                  </span>
                  <span className="font-mono font-bold text-quaternary">
                    {formatSignedFinanceCurrency(
                      displayed.entry.escrowDelta,
                      displayed.policy.currencySymbol,
                    )}
                  </span>
                </div>
              )}
            </div>

            {/* Status de Estorno */}
            {isAlreadyReversed && (
              <div className="flex items-start gap-2.5 rounded-xl border border-quaternary/50 bg-quaternary/12 p-3.5 text-xs">
                <RotateCcw
                  className="mt-0.5 size-4 shrink-0 text-quaternary"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-heading font-bold uppercase tracking-wider text-quaternary">
                    Lançamento já estornado
                  </p>
                  <p className="mt-0.5 font-sans text-muted-foreground">
                    Um lançamento compensatório foi gravado posteriormente no
                    ledger. O registro original permanece preservado para
                    auditoria.
                  </p>
                </div>
              </div>
            )}

            {displayed.entry.reversedEntryId && (
              <div className="flex items-start gap-2.5 rounded-xl border border-secondary/45 bg-secondary/10 p-3.5 text-xs">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-heading font-bold uppercase tracking-wider text-secondary">
                    Lançamento de Estorno
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    Anula contabilmente o registro{" "}
                    <strong className="text-foreground">
                      {displayed.entry.reversedEntryId}
                    </strong>
                    .
                  </p>
                </div>
              </div>
            )}

            {/* Metadados Imutáveis de Auditoria */}
            <section className="space-y-2" aria-label="Metadados de auditoria">
              <h3 className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <Fingerprint
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
                <span>Rastreabilidade &amp; Auditoria</span>
              </h3>

              <dl className="divide-y divide-border/55 rounded-xl border border-border/75 bg-card/50 text-xs">
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <dt className="text-muted-foreground">ID do Registro</dt>
                  <dd className="truncate font-mono text-[11px] font-semibold text-foreground">
                    {displayed.entry.id}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <dt className="text-muted-foreground">Data / Hora</dt>
                  <dd className="font-mono text-[11px] text-foreground tabular-nums">
                    {formatLedgerTimestampBr(
                      displayed.entry.createdAtIso,
                      federationTimezone,
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <dt className="text-muted-foreground">Contrapartida</dt>
                  <dd className="text-right font-sans font-medium text-foreground">
                    {displayed.entry.counterpartyLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <dt className="text-muted-foreground">Causa / Origem</dt>
                  <dd className="truncate font-mono text-[11px] text-secondary">
                    {displayed.entry.causeRef}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <dt className="text-muted-foreground">Responsável</dt>
                  <dd className="font-sans font-medium text-foreground">
                    {displayed.entry.actorName}
                  </dd>
                </div>
                <div className="flex flex-col gap-1 px-3.5 py-2.5">
                  <dt className="flex items-center gap-1 text-muted-foreground">
                    <Lock className="size-3 text-primary" aria-hidden="true" />
                    <span>Chave de Idempotência</span>
                  </dt>
                  <dd className="break-all font-mono text-[10px] text-muted-foreground">
                    {displayed.entry.idempotencyKey}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Aviso explícito quando estorno manual é bloqueado pela regra FIN-LED-02 / FED-MEM-07 */}
            {!canExecuteManualReversal && manualReversalBlockedReason && (
              <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-background/60 p-3.5 text-xs text-muted-foreground">
                <Info
                  className="mt-0.5 size-4 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <p className="font-sans leading-relaxed">
                  {manualReversalBlockedReason}
                </p>
              </div>
            )}

            {/* Fluxo de Estorno para owner/admin restrito às 10 categorias unilaterais */}
            {canExecuteManualReversal && (
              <form
                onSubmit={handleSubmit(onValidSubmit)}
                className="space-y-3 rounded-xl border border-quaternary/45 bg-quaternary/8 p-4"
              >
                <div className="flex items-start gap-2">
                  <RotateCcw
                    className="mt-0.5 size-4 shrink-0 text-quaternary"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                      Emitir Estorno Auditado
                    </h3>
                    <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                      Cria um novo lançamento inverso de{" "}
                      <strong className="font-mono text-foreground">
                        {formatSignedFinanceCurrency(
                          -displayed.entry.signedAmount,
                          displayed.policy.currencySymbol,
                        )}
                      </strong>{" "}
                      mantendo o histórico intacto.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="reverse-reason-input"
                    className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    Justificativa Obrigatória ({FINANCE_MIN_DESCRIPTION_LENGTH}–
                    {FINANCE_MAX_DESCRIPTION_LENGTH} caracteres)
                  </Label>
                  <Input
                    id="reverse-reason-input"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.reason) || undefined}
                    aria-describedby={
                      errors.reason ? "reverse-reason-error" : undefined
                    }
                    placeholder="Ex.: Correção de lançamento aprovada pela administração"
                    className="h-9 border-border/80 bg-background/85 text-xs"
                    {...register("reason", {
                      onChange: () => {
                        if (awaitingFinalConfirm) {
                          setAwaitingFinalConfirm(false);
                        }
                        if (serverError) setServerError(null);
                      },
                    })}
                  />
                  {errors.reason && (
                    <p
                      id="reverse-reason-error"
                      role="alert"
                      className="flex items-center gap-1.5 font-sans text-[11px] text-tertiary"
                    >
                      <AlertTriangle
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{errors.reason.message}</span>
                    </p>
                  )}
                </div>

                {awaitingFinalConfirm && (
                  <div
                    role="status"
                    className="rounded-lg border border-tertiary/50 bg-tertiary/10 p-3 text-[11px] text-foreground"
                  >
                    <p className="font-heading font-black uppercase tracking-wider text-tertiary">
                      Ação Irreversível — Confirme o Estorno
                    </p>
                    <p className="mt-1 font-sans text-muted-foreground">
                      Um estorno gravado no ledger append-only não pode ser
                      apagado nem estornado novamente. Clique em confirmar para
                      registrar{" "}
                      <strong className="font-mono text-foreground">
                        {formatSignedFinanceCurrency(
                          -displayed.entry.signedAmount,
                          displayed.policy.currencySymbol,
                        )}
                      </strong>
                      .
                    </p>
                  </div>
                )}

                {serverError && (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 font-sans text-[11px] text-tertiary"
                  >
                    <AlertTriangle
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{serverError}</span>
                  </p>
                )}

                <div className="flex items-center gap-2">
                  {awaitingFinalConfirm && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={() => setAwaitingFinalConfirm(false)}
                      className="h-9 cursor-pointer border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest"
                    >
                      Voltar
                    </Button>
                  )}
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={isSubmitting}
                    className={cn(
                      "h-9 flex-1 cursor-pointer gap-1.5 font-heading text-[11px] font-black uppercase tracking-widest",
                      awaitingFinalConfirm
                        ? "border-tertiary bg-tertiary text-tertiary-foreground hover:bg-tertiary/90 hover:text-tertiary-foreground"
                        : "border-quaternary/60 bg-quaternary/15 text-quaternary hover:bg-quaternary/25 hover:text-quaternary",
                    )}
                  >
                    {isSubmitting ? (
                      <Loader2
                        className="size-3.5 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isSubmitting
                        ? "Registrando Estorno..."
                        : awaitingFinalConfirm
                          ? "Confirmar Estorno Irreversível"
                          : "Revisar Estorno"}
                    </span>
                  </Button>
                </div>
              </form>
            )}
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
