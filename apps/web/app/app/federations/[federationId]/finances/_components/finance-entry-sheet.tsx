"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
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
  formatFinanceCurrency,
  formatLedgerTimestampBr,
  formatSignedFinanceCurrency,
  LEDGER_CATEGORY_META,
  type FederationFinancePolicy,
  type FinanceActionResult,
  type FinancialLedgerEntry,
  type LedgerBalanceSummary,
} from "./finance-engine";

interface FinanceEntrySheetProps {
  entry: FinancialLedgerEntry | null;
  policy: FederationFinancePolicy | null;
  balances: LedgerBalanceSummary | null;
  canReverse: boolean;
  onClose: () => void;
  onReverseEntry: (
    targetEntryId: string,
    reason: string,
  ) => FinanceActionResult;
}

export function FinanceEntrySheet({
  entry,
  policy,
  balances,
  canReverse,
  onClose,
  onReverseEntry,
}: FinanceEntrySheetProps) {
  const isOpen = Boolean(entry && policy && balances);
  const [cached, setCached] = useState<{
    entry: FinancialLedgerEntry;
    policy: FederationFinancePolicy;
    balances: LedgerBalanceSummary;
  } | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reverseError, setReverseError] = useState<string | null>(null);

  useEffect(() => {
    if (entry && policy && balances) {
      setCached({ entry, policy, balances });
      setReverseReason("");
      setReverseError(null);
    }
  }, [entry, policy, balances]);

  const displayed =
    entry && policy && balances ? { entry, policy, balances } : cached;

  const handleSubmitReverse = (e: FormEvent) => {
    e.preventDefault();
    if (!displayed) return;
    const clean = reverseReason.trim();
    if (clean.length < 4) {
      setReverseError(
        "Informe uma justificativa clara (mínimo 4 caracteres) para registrar o estorno.",
      );
      return;
    }
    const result = onReverseEntry(displayed.entry.id, clean);
    if (!result.ok) {
      setReverseError(result.message);
      return;
    }
    setReverseReason("");
    setReverseError(null);
    onClose();
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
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
                  Lançamento #{String(displayed.entry.sequence).padStart(3, "0")}
                </span>
              </span>
              <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {LEDGER_CATEGORY_META[displayed.entry.category].label}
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
                  Movimentação ({displayed.entry.direction === "credit" ? "Crédito" : "Débito"})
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
                    displayed.balances.runningBalanceById.get(
                      displayed.entry.id,
                    ) ?? 0,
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
            {displayed.balances.reversedEntryIds.has(displayed.entry.id) && (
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
                    {formatLedgerTimestampBr(displayed.entry.createdAtIso)}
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

            {/* Fluxo de Estorno para Staff/Admin */}
            {canReverse &&
              displayed.entry.category !== "opening_balance" &&
              displayed.entry.category !== "reversal" &&
              !displayed.balances.reversedEntryIds.has(displayed.entry.id) && (
                <form
                  onSubmit={handleSubmitReverse}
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
                      Justificativa Obrigatória
                    </Label>
                    <Input
                      id="reverse-reason-input"
                      value={reverseReason}
                      onChange={(e) => {
                        setReverseReason(e.target.value);
                        if (reverseError) setReverseError(null);
                      }}
                      placeholder="Ex.: Súmula corrigida pela comissão arbitral"
                      className="h-9 border-border/80 bg-background/85 text-xs"
                    />
                  </div>

                  {reverseError && (
                    <p
                      role="alert"
                      className="flex items-center gap-1.5 font-sans text-[11px] text-tertiary"
                    >
                      <AlertTriangle
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{reverseError}</span>
                    </p>
                  )}

                  <Button
                    type="submit"
                    variant="outline"
                    className="h-9 w-full cursor-pointer gap-1.5 border-quaternary/60 bg-quaternary/15 font-heading text-[11px] font-black uppercase tracking-widest text-quaternary hover:bg-quaternary/25 hover:text-quaternary"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    <span>Confirmar Estorno Imutável</span>
                  </Button>
                </form>
              )}
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
