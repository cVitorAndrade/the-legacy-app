"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import z from "zod";
import {
  AlertTriangle,
  Banknote,
  Building2,
  Loader2,
  Plus,
  ShieldCheck,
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
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import {
  FINANCE_MAX_CAUSE_REF_LENGTH,
  FINANCE_MAX_DESCRIPTION_LENGTH,
  FINANCE_MAX_ROUND_NUMBER,
  FINANCE_MIN_DESCRIPTION_LENGTH,
  FINANCE_MIN_ROUND_NUMBER,
} from "../../../../../../types/finances";
import { CurrencyAmountInput } from "../../../new/_shared/currency-amount-input";
import {
  formatFinanceCurrency,
  formatSignedFinanceCurrency,
  type ClubPayrollSummary,
  type FederationFinancePolicy,
  type LedgerDirection,
} from "./finance-engine";
import type { FinanceAsyncActionOutcome } from "./use-federation-finances";

function createClientIdempotencyKey(prefix: string): string {
  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}:${randomPart}`;
}

const adjustmentFormSchema = z.object({
  direction: z.enum(["credit", "debit"]),
  category: z.enum([
    "admin_adjustment",
    "fine",
    "match_bonus",
    "season_prize",
    "cup_prize",
  ]),
  amount: z.number().int().positive("Informe um valor inteiro maior que zero."),
  description: z
    .string()
    .trim()
    .min(
      FINANCE_MIN_DESCRIPTION_LENGTH,
      `Descreva a justificativa com pelo menos ${FINANCE_MIN_DESCRIPTION_LENGTH} caracteres.`,
    )
    .max(
      FINANCE_MAX_DESCRIPTION_LENGTH,
      `Máximo de ${FINANCE_MAX_DESCRIPTION_LENGTH} caracteres.`,
    ),
  causeRef: z
    .string()
    .trim()
    .max(
      FINANCE_MAX_CAUSE_REF_LENGTH,
      `Máximo de ${FINANCE_MAX_CAUSE_REF_LENGTH} caracteres.`,
    ),
});

type AdjustmentFormValues = z.infer<typeof adjustmentFormSchema>;

interface FinanceAdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clubId: string;
  clubName: string;
  policy: FederationFinancePolicy;
  isSubmitting: boolean;
  onSubmitAdjustment: (params: {
    direction: LedgerDirection;
    category:
      | "admin_adjustment"
      | "fine"
      | "match_bonus"
      | "season_prize"
      | "cup_prize";
    amount: number;
    description: string;
    causeRef?: string;
    idempotencyKey: string;
  }) => Promise<FinanceAsyncActionOutcome>;
}

export function FinanceAdjustmentDialog({
  open,
  onOpenChange,
  clubId,
  clubName,
  policy,
  isSubmitting,
  onSubmitAdjustment,
}: FinanceAdjustmentDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const activeSubmissionKeyRef = useRef("");
  const lastFingerprintRef = useRef("");

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<AdjustmentFormValues>({
    resolver: zodResolver(adjustmentFormSchema),
    defaultValues: {
      direction: "credit",
      category: "admin_adjustment",
      amount: 1_000_000,
      description: "",
      causeRef: "",
    },
  });

  useEffect(() => {
    if (open) {
      activeSubmissionKeyRef.current = createClientIdempotencyKey(
        `adj:${policy.federationId}:${clubId}`,
      );
      lastFingerprintRef.current = "";
      setServerError(null);
      reset({
        direction: "credit",
        category: "admin_adjustment",
        amount: 1_000_000,
        description: "",
        causeRef: "",
      });
    }
  }, [open, reset, policy.federationId, clubId]);

  const direction = watch("direction");

  const onValidSubmit = async (values: AdjustmentFormValues) => {
    setServerError(null);
    const currentFingerprint = JSON.stringify(values);
    if (
      lastFingerprintRef.current !== "" &&
      lastFingerprintRef.current !== currentFingerprint
    ) {
      activeSubmissionKeyRef.current = createClientIdempotencyKey(
        `adj:${policy.federationId}:${clubId}`,
      );
    }
    lastFingerprintRef.current = currentFingerprint;

    const result = await onSubmitAdjustment({
      direction: values.direction,
      category: values.category,
      amount: values.amount,
      description: values.description,
      causeRef: values.causeRef || `manual:${values.category}`,
      idempotencyKey: activeSubmissionKeyRef.current,
    });
    if (!result.ok) {
      if (
        result.code === "INVALID_AMOUNT" ||
        result.code === "NEGATIVE_LIMIT_EXCEEDED" ||
        result.code === "INSUFFICIENT_AVAILABLE_BALANCE"
      ) {
        setError("amount", { type: "server", message: result.message });
      } else if (result.code === "INVALID_REASON") {
        setError("description", { type: "server", message: result.message });
      } else if (result.code === "INVALID_CATEGORY") {
        setError("category", { type: "server", message: result.message });
      } else {
        setServerError(result.message);
      }
      return;
    }
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isSubmitting && !nextOpen) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="border-border/85 bg-bento-card sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
            <Plus className="size-4 text-quaternary" aria-hidden="true" />
            <span>Lançamento Manual no Ledger</span>
          </DialogTitle>
          <DialogDescription className="font-sans text-xs text-muted-foreground">
            Grava um registro imutável na conta de{" "}
            <strong className="text-foreground">{clubName}</strong> com trilha
            de auditoria e chave de idempotência.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onValidSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span
                id="adj-direction-label"
                className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Direção
              </span>
              <Controller
                control={control}
                name="direction"
                render={({ field }) => (
                  <div
                    role="group"
                    aria-labelledby="adj-direction-label"
                    className="grid grid-cols-2 gap-1.5"
                  >
                    {(
                      [
                        { value: "credit", label: "+ Crédito" },
                        { value: "debit", label: "- Débito" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isSubmitting}
                        aria-pressed={field.value === opt.value}
                        onClick={() => field.onChange(opt.value)}
                        className={cn(
                          "h-9 cursor-pointer rounded-md border font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                          field.value === opt.value
                            ? opt.value === "credit"
                              ? "border-primary/60 bg-primary/15 text-primary"
                              : "border-tertiary/60 bg-tertiary/15 text-tertiary"
                            : "border-border/80 bg-background/70 text-muted-foreground",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="adj-category-select"
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Categoria
              </Label>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <Select
                    disabled={isSubmitting}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger
                      id="adj-category-select"
                      aria-invalid={Boolean(errors.category) || undefined}
                      aria-describedby={
                        errors.category ? "adj-category-error" : undefined
                      }
                      className="h-9 border-border/80 bg-background/85 text-xs"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                      <SelectItem value="admin_adjustment">
                        Ajuste Administrativo
                      </SelectItem>
                      <SelectItem value="fine">Multa Disciplinar</SelectItem>
                      <SelectItem value="match_bonus">Bônus Extra</SelectItem>
                      <SelectItem value="season_prize">
                        Premiação Liga
                      </SelectItem>
                      <SelectItem value="cup_prize">Premiação Copa</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.category && (
                <p
                  id="adj-category-error"
                  role="alert"
                  className="text-[11px] text-tertiary"
                >
                  {errors.category.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="adj-amount-input"
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Valor Inteiro ({policy.currencySymbol})
            </Label>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <CurrencyAmountInput
                  id="adj-amount-input"
                  currencySymbol={policy.currencySymbol}
                  prefixSign={direction === "credit" ? "+" : "-"}
                  tone={direction === "credit" ? "primary" : "destructive"}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={isSubmitting}
                  invalid={Boolean(errors.amount)}
                  describedBy={errors.amount ? "adj-amount-error" : undefined}
                  ariaLabel="Valor inteiro do lançamento manual"
                />
              )}
            />
            {errors.amount && (
              <p
                id="adj-amount-error"
                role="alert"
                className="text-[11px] text-tertiary"
              >
                {errors.amount.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="adj-description"
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Justificativa / Descrição (Obrigatória)
            </Label>
            <Input
              id="adj-description"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.description) || undefined}
              aria-describedby={
                errors.description ? "adj-description-error" : undefined
              }
              placeholder="Ex.: Bonificação de fair play aprovada pela comissão"
              className="h-9 border-border/80 bg-background/85 text-xs"
              {...register("description")}
            />
            {errors.description && (
              <p
                id="adj-description-error"
                role="alert"
                className="text-[11px] text-tertiary"
              >
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="adj-cause-ref"
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Referência / Protocolo (Opcional)
            </Label>
            <Input
              id="adj-cause-ref"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.causeRef) || undefined}
              aria-describedby={
                errors.causeRef ? "adj-cause-ref-error" : undefined
              }
              placeholder="Ex.: ata-comissao-2026-12"
              className="h-9 border-border/80 bg-background/85 font-mono text-xs"
              {...register("causeRef")}
            />
            {errors.causeRef && (
              <p
                id="adj-cause-ref-error"
                role="alert"
                className="text-[11px] text-tertiary"
              >
                {errors.causeRef.message}
              </p>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-tertiary/55 bg-tertiary/12 p-3 text-xs text-tertiary"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{serverError}</span>
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              className="h-9 cursor-pointer border-border/80 bg-card font-heading text-[11px] font-bold uppercase tracking-widest"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              {isSubmitting ? (
                <Loader2
                  className="size-3.5 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <ShieldCheck className="size-3.5" aria-hidden="true" />
              )}
              <span>{isSubmitting ? "Gravando..." : "Gravar no Ledger"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const payrollBillingSchema = z.object({
  roundNumber: z
    .string()
    .trim()
    .refine((val) => /^\d+$/.test(val), {
      message: "Informe o número inteiro da rodada.",
    })
    .transform((val) => Number.parseInt(val, 10))
    .refine(
      (num) => num >= FINANCE_MIN_ROUND_NUMBER && num <= FINANCE_MAX_ROUND_NUMBER,
      {
        message: `A rodada deve estar entre ${FINANCE_MIN_ROUND_NUMBER} e ${FINANCE_MAX_ROUND_NUMBER}.`,
      },
    ),
  scope: z.enum(["single_club", "all_active"]),
});

type PayrollBillingFormInput = z.input<typeof payrollBillingSchema>;
type PayrollBillingFormOutput = z.output<typeof payrollBillingSchema>;

interface FinancePayrollBillingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clubName: string | null;
  isCurrentClubFrozen: boolean;
  activeUnfrozenClubsCount: number;
  currentRoundNumber: number;
  availableBalance: number | null;
  payroll: ClubPayrollSummary | null;
  policy: FederationFinancePolicy;
  isSubmitting: boolean;
  onConfirmBillPayroll: (params: {
    roundNumber: number;
    scope: "single_club" | "all_active";
    idempotencyKey?: string;
  }) => Promise<FinanceAsyncActionOutcome>;
}

/**
 * Cobrança oficial e idempotente de folha salarial / cota fixa / multas automáticas de rodada.
 */
export function FinancePayrollBillingDialog({
  open,
  onOpenChange,
  clubName,
  isCurrentClubFrozen,
  activeUnfrozenClubsCount,
  currentRoundNumber,
  availableBalance,
  payroll,
  policy,
  isSubmitting,
  onConfirmBillPayroll,
}: FinancePayrollBillingDialogProps) {
  const defaultRound = Math.min(
    Math.max(FINANCE_MIN_ROUND_NUMBER, currentRoundNumber + 1),
    Math.min(FINANCE_MAX_ROUND_NUMBER, Math.max(1, policy.totalSeasonRounds)),
  );
  const defaultScope: "all_active" | "single_club" =
    clubName && !isCurrentClubFrozen ? "single_club" : "all_active";

  const [serverError, setServerError] = useState<string | null>(null);
  const sessionKeyRef = useRef("");
  const lastFingerprintRef = useRef("");

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<PayrollBillingFormInput, unknown, PayrollBillingFormOutput>({
    resolver: zodResolver(payrollBillingSchema),
    defaultValues: {
      roundNumber: String(defaultRound),
      scope: defaultScope,
    },
  });

  useEffect(() => {
    if (open) {
      sessionKeyRef.current = createClientIdempotencyKey(
        `payroll:${policy.federationId}`,
      );
      lastFingerprintRef.current = "";
      setServerError(null);
      reset({
        roundNumber: String(defaultRound),
        scope: defaultScope,
      });
    }
  }, [open, reset, defaultRound, defaultScope, policy.federationId]);

  const rawRound = watch("roundNumber");
  const scope = watch("scope");
  const parsedPreviewRound = /^\d+$/.test(rawRound.trim())
    ? Math.max(
        FINANCE_MIN_ROUND_NUMBER,
        Math.min(FINANCE_MAX_ROUND_NUMBER, Number.parseInt(rawRound.trim(), 10)),
      )
    : defaultRound;

  const singleClubPreview = useMemo(() => {
    if (!payroll || availableBalance === null) return null;
    const lines: Array<{ label: string; signedAmount: number }> = [];

    if (policy.fixedRoundRevenueEnabled && policy.fixedRoundRevenueAmount > 0) {
      lines.push({
        label: `Cota fixa da Rodada ${parsedPreviewRound}`,
        signedAmount: policy.fixedRoundRevenueAmount,
      });
    }

    const salaryCharge =
      policy.salaryBillingCycle === "season_upfront"
        ? payroll.totalSeasonSalary
        : payroll.totalRoundSalary;
    if (policy.salariesEnabled && salaryCharge > 0) {
      lines.push({
        label:
          policy.salaryBillingCycle === "season_upfront"
            ? `Folha da temporada completa (${payroll.totalPlayersCount} atletas)`
            : `Folha salarial da Rodada ${parsedPreviewRound} (${payroll.totalPlayersCount} atletas)`,
        signedAmount: -salaryCharge,
      });
    }

    if (
      policy.salaryCapEnabled &&
      policy.salaryCapExceedAction === "fine" &&
      payroll.isOverSalaryCap &&
      policy.salaryCapFineAmount > 0
    ) {
      lines.push({
        label: "Multa automática por exceder teto salarial",
        signedAmount: -policy.salaryCapFineAmount,
      });
    }

    const subtotal = lines.reduce((sum, item) => sum + item.signedAmount, 0);
    const projectedBeforeNegFine = availableBalance + subtotal;
    if (
      policy.negativeBalanceRoundFineEnabled &&
      projectedBeforeNegFine < 0 &&
      policy.negativeBalanceRoundFineAmount > 0
    ) {
      lines.push({
        label: "Multa automática por saldo negativo na rodada",
        signedAmount: -policy.negativeBalanceRoundFineAmount,
      });
    }

    const netDelta = lines.reduce((sum, item) => sum + item.signedAmount, 0);
    return {
      lines,
      netDelta,
      projectedAvailableAfter: availableBalance + netDelta,
    };
  }, [payroll, availableBalance, policy, parsedPreviewRound]);

  const onValidSubmit = async (values: PayrollBillingFormOutput) => {
    setServerError(null);
    const fingerprint = `${values.roundNumber}:${values.scope}`;
    if (
      lastFingerprintRef.current !== "" &&
      lastFingerprintRef.current !== fingerprint
    ) {
      sessionKeyRef.current = createClientIdempotencyKey(
        `payroll:${policy.federationId}`,
      );
    }
    lastFingerprintRef.current = fingerprint;

    const result = await onConfirmBillPayroll({
      roundNumber: values.roundNumber,
      scope: values.scope,
      idempotencyKey: sessionKeyRef.current,
    });
    if (!result.ok) {
      if (
        result.code === "INVALID_ROUND_NUMBER" ||
        result.code === "PAYROLL_ALREADY_BILLED"
      ) {
        setError("roundNumber", { type: "server", message: result.message });
      } else {
        setServerError(result.message);
      }
      return;
    }
    onOpenChange(false);
  };

  const symbol = policy.currencySymbol;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isSubmitting && !nextOpen) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="border-border/85 bg-bento-card sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
            <Banknote className="size-4 text-primary" aria-hidden="true" />
            <span>Cobrar Folha Oficial da Rodada</span>
          </DialogTitle>
          <DialogDescription className="font-sans text-xs text-muted-foreground">
            Executa cobrança idempotente no livro-razão (cota fixa, folha
            salarial real do elenco e eventuais multas de teto ou saldo
            negativo). Bônus por placar entram automaticamente com as súmulas
            oficiais de partida.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onValidSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="payroll-round-input"
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Número da Rodada ({FINANCE_MIN_ROUND_NUMBER}–
                {FINANCE_MAX_ROUND_NUMBER})
              </Label>
              <Input
                id="payroll-round-input"
                type="text"
                inputMode="numeric"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.roundNumber) || undefined}
                aria-describedby={
                  errors.roundNumber ? "payroll-round-error" : undefined
                }
                className="h-9 border-border/80 bg-background/85 font-mono text-xs tabular-nums"
                {...register("roundNumber")}
              />
              {errors.roundNumber && (
                <p
                  id="payroll-round-error"
                  role="alert"
                  className="text-[11px] text-tertiary"
                >
                  {errors.roundNumber.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <span
                id="payroll-scope-label"
                className="block font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Escopo da Cobrança
              </span>
              <Controller
                control={control}
                name="scope"
                render={({ field }) => (
                  <div
                    role="group"
                    aria-labelledby="payroll-scope-label"
                    className="grid grid-cols-2 gap-1.5"
                  >
                    <button
                      type="button"
                      disabled={isSubmitting || !clubName || isCurrentClubFrozen}
                      aria-pressed={field.value === "single_club"}
                      onClick={() => field.onChange("single_club")}
                      className={cn(
                        "h-9 cursor-pointer rounded-md border px-2 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45",
                        field.value === "single_club"
                          ? "border-primary/60 bg-primary/15 text-primary"
                          : "border-border/80 bg-background/70 text-muted-foreground",
                      )}
                    >
                      Clube Atual
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting || activeUnfrozenClubsCount === 0}
                      aria-pressed={field.value === "all_active"}
                      onClick={() => field.onChange("all_active")}
                      className={cn(
                        "h-9 cursor-pointer rounded-md border px-2 font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45",
                        field.value === "all_active"
                          ? "border-secondary/60 bg-secondary/15 text-secondary"
                          : "border-border/80 bg-background/70 text-muted-foreground",
                      )}
                    >
                      Todos ({activeUnfrozenClubsCount})
                    </button>
                  </div>
                )}
              />
            </div>
          </div>

          {scope === "single_club" && singleClubPreview ? (
            <div className="space-y-2.5 rounded-xl border border-border/80 bg-background/70 p-4 text-xs tabular-nums">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Prévia de Lançamentos — {clubName}
              </p>

              {singleClubPreview.lines.length > 0 ? (
                <ul className="space-y-2">
                  {singleClubPreview.lines.map((line) => (
                    <li
                      key={line.label}
                      className="flex items-start justify-between gap-3"
                    >
                      <span className="font-sans text-muted-foreground">
                        {line.label}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 font-mono font-bold",
                          line.signedAmount >= 0
                            ? "text-primary"
                            : "text-tertiary",
                        )}
                      >
                        {formatSignedFinanceCurrency(line.signedAmount, symbol)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-sans text-muted-foreground">
                  Nenhum lançamento elegível encontrado para este clube na
                  rodada {parsedPreviewRound}.
                </p>
              )}

              <div className="flex items-center justify-between border-t border-border/70 pt-2.5">
                <span className="font-heading text-[11px] font-black uppercase tracking-wider text-foreground">
                  Saldo Livre Estimado Após Cobrança
                </span>
                <span
                  className={cn(
                    "font-heading text-base font-black",
                    singleClubPreview.projectedAvailableAfter >= 0
                      ? "text-primary"
                      : "text-tertiary",
                  )}
                >
                  {formatFinanceCurrency(
                    singleClubPreview.projectedAvailableAfter,
                    symbol,
                  )}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-secondary/45 bg-secondary/10 p-4 text-xs">
              <Building2
                className="mt-0.5 size-4 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-heading font-black uppercase tracking-wider text-foreground">
                  Cobrança em Lote da Temporada ({activeUnfrozenClubsCount}{" "}
                  clube(s) ativos)
                </p>
                <p className="font-sans leading-relaxed text-muted-foreground">
                  Todos os clubes descongelados da temporada serão processados
                  em transação única com chave determinística por{" "}
                  <code className="font-mono text-foreground">
                    (temporada, clube, rodada {parsedPreviewRound})
                  </code>
                  . Clubes já cobrados nesta rodada ou congelados são ignorados
                  com segurança.
                </p>
              </div>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-tertiary/55 bg-tertiary/12 p-3 text-xs text-tertiary"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{serverError}</span>
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              className="h-9 cursor-pointer border-border/80 bg-card font-heading text-[11px] font-bold uppercase tracking-widest"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              {isSubmitting ? (
                <Loader2
                  className="size-3.5 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Banknote className="size-3.5" aria-hidden="true" />
              )}
              <span>
                {isSubmitting ? "Processando..." : "Confirmar Cobrança"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
