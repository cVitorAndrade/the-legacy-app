"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import z from "zod";
import { AlertTriangle, FastForward, Plus, ShieldCheck } from "lucide-react";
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
import { CurrencyAmountInput } from "../../../new/_shared/currency-amount-input";
import {
  formatFinanceCurrency,
  formatSignedFinanceCurrency,
  type FederationFinancePolicy,
  type FinanceActionResult,
  type LedgerDirection,
  type LedgerEntryCategory,
  type RoundMatchOutcome,
  type RoundSettlementPreview,
} from "./finance-engine";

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
    .min(4, "Descreva a justificativa com pelo menos 4 caracteres.")
    .max(140, "Máximo de 140 caracteres."),
  causeRef: z.string().trim().max(60),
});

type AdjustmentFormValues = z.infer<typeof adjustmentFormSchema>;

interface FinanceAdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clubName: string;
  policy: FederationFinancePolicy;
  onSubmitAdjustment: (params: {
    direction: LedgerDirection;
    category: LedgerEntryCategory;
    amount: number;
    description: string;
    causeRef: string;
    idempotencyKey?: string;
  }) => FinanceActionResult;
}

export function FinanceAdjustmentDialog({
  open,
  onOpenChange,
  clubName,
  policy,
  onSubmitAdjustment,
}: FinanceAdjustmentDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const dialogSessionSeqRef = useRef(0);
  const activeSubmissionKeyRef = useRef("");

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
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
      dialogSessionSeqRef.current += 1;
      activeSubmissionKeyRef.current = `adj-dialog:${policy.federationId}:${dialogSessionSeqRef.current}:${Date.now()}`;
      setServerError(null);
      reset({
        direction: "credit",
        category: "admin_adjustment",
        amount: 1_000_000,
        description: "",
        causeRef: "",
      });
    }
  }, [open, reset, policy.federationId]);

  const direction = watch("direction");

  const onValidSubmit = (values: AdjustmentFormValues) => {
    setServerError(null);
    const result = onSubmitAdjustment({
      direction: values.direction,
      category: values.category,
      amount: values.amount,
      description: values.description,
      causeRef: values.causeRef || `manual:${values.category}`,
      idempotencyKey: activeSubmissionKeyRef.current,
    });
    if (!result.ok) {
      setServerError(result.message);
      return;
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
              <Label className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Direção
              </Label>
              <Controller
                control={control}
                name="direction"
                render={({ field }) => (
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { value: "credit", label: "+ Crédito" },
                        { value: "debit", label: "- Débito" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={field.value === opt.value}
                        onClick={() => field.onChange(opt.value)}
                        className={cn(
                          "h-9 cursor-pointer rounded-md border font-heading text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="adj-category-select"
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
                  invalid={Boolean(errors.amount)}
                  ariaLabel="Valor inteiro do lançamento manual"
                />
              )}
            />
            {errors.amount && (
              <p role="alert" className="text-[11px] text-tertiary">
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
              placeholder="Ex.: Bonificação de fair play aprovada pela comissão"
              className="h-9 border-border/80 bg-background/85 text-xs"
              {...register("description")}
            />
            {errors.description && (
              <p role="alert" className="text-[11px] text-tertiary">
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
              placeholder="Ex.: ata-comissao-2026-12"
              className="h-9 border-border/80 bg-background/85 font-mono text-xs"
              {...register("causeRef")}
            />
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
              onClick={() => onOpenChange(false)}
              className="h-9 cursor-pointer border-border/80 bg-card font-heading text-[11px] font-bold uppercase tracking-widest"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="h-9 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              <span>Gravar no Ledger</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface FinanceSettlementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clubName: string;
  defaultOpponentName: string;
  policy: FederationFinancePolicy;
  getPreview: (params: {
    outcome: RoundMatchOutcome;
    goalsFor: number;
    goalsAgainst: number;
    opponentName: string;
  }) => RoundSettlementPreview | null;
  onConfirmSettlement: (params: {
    outcome: RoundMatchOutcome;
    goalsFor: number;
    goalsAgainst: number;
    opponentName: string;
  }) => FinanceActionResult;
}

export function FinanceSettlementDialog({
  open,
  onOpenChange,
  clubName,
  defaultOpponentName,
  policy,
  getPreview,
  onConfirmSettlement,
}: FinanceSettlementDialogProps) {
  const [outcome, setOutcome] = useState<RoundMatchOutcome>("win");
  const [goalsFor, setGoalsFor] = useState(2);
  const [goalsAgainst, setGoalsAgainst] = useState(0);
  const [opponentName, setOpponentName] = useState(defaultOpponentName);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setOutcome("win");
      setGoalsFor(2);
      setGoalsAgainst(0);
      setOpponentName(defaultOpponentName);
      setErrorMessage(null);
    }
  }, [open, defaultOpponentName]);

  const handleGoalsChange = (nextGf: number, nextGa: number) => {
    const safeGf = Math.max(0, Math.min(20, nextGf));
    const safeGa = Math.max(0, Math.min(20, nextGa));
    setGoalsFor(safeGf);
    setGoalsAgainst(safeGa);
    setOutcome(
      safeGf > safeGa ? "win" : safeGf === safeGa ? "draw" : "loss",
    );
  };

  const handleSelectOutcome = (next: RoundMatchOutcome) => {
    setOutcome(next);
    if (next === "win") {
      setGoalsFor(2);
      setGoalsAgainst(0);
    } else if (next === "draw") {
      setGoalsFor(1);
      setGoalsAgainst(1);
    } else {
      setGoalsFor(0);
      setGoalsAgainst(2);
    }
  };

  const preview = useMemo(
    () =>
      getPreview({
        outcome,
        goalsFor,
        goalsAgainst,
        opponentName: opponentName.trim() || defaultOpponentName,
      }),
    [getPreview, outcome, goalsFor, goalsAgainst, opponentName, defaultOpponentName],
  );

  const handleConfirm = () => {
    setErrorMessage(null);
    const result = onConfirmSettlement({
      outcome,
      goalsFor,
      goalsAgainst,
      opponentName: opponentName.trim() || defaultOpponentName,
    });
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    onOpenChange(false);
  };

  const symbol = policy.currencySymbol;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border/85 bg-bento-card sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
            <FastForward className="size-4 text-primary" aria-hidden="true" />
            <span>
              Liquidar Rodada{" "}
              {preview
                ? String(preview.nextRoundNumber).padStart(2, "0")
                : ""}
            </span>
          </DialogTitle>
          <DialogDescription className="font-sans text-xs text-muted-foreground">
            Processa em bloco atômico cota fixa, bônus da súmula, folha salarial
            e eventuais multas para{" "}
            <strong className="text-foreground">{clubName}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Resultado da Partida */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: "win", label: "Vitória" },
                { value: "draw", label: "Empate" },
                { value: "loss", label: "Derrota" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={outcome === opt.value}
                onClick={() => handleSelectOutcome(opt.value)}
                className={cn(
                  "h-9 cursor-pointer rounded-md border font-heading text-[11px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  outcome === opt.value
                    ? opt.value === "win"
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : opt.value === "draw"
                        ? "border-secondary/60 bg-secondary/15 text-secondary"
                        : "border-tertiary/60 bg-tertiary/15 text-tertiary"
                    : "border-border/80 bg-background/70 text-muted-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label
                htmlFor="settle-gf"
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Gols Pró
              </Label>
              <Input
                id="settle-gf"
                type="number"
                min={0}
                max={20}
                value={goalsFor}
                onChange={(e) =>
                  handleGoalsChange(
                    Number.parseInt(e.target.value, 10) || 0,
                    goalsAgainst,
                  )
                }
                className="h-9 border-border/80 bg-background/85 font-mono text-xs tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="settle-ga"
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Gols Contra
              </Label>
              <Input
                id="settle-ga"
                type="number"
                min={0}
                max={20}
                value={goalsAgainst}
                onChange={(e) =>
                  handleGoalsChange(
                    goalsFor,
                    Number.parseInt(e.target.value, 10) || 0,
                  )
                }
                className="h-9 border-border/80 bg-background/85 font-mono text-xs tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="settle-opp"
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Adversário
              </Label>
              <Input
                id="settle-opp"
                value={opponentName}
                onChange={(e) => setOpponentName(e.target.value)}
                className="h-9 border-border/80 bg-background/85 text-xs"
              />
            </div>
          </div>

          {/* Prévia Linha-a-Linha */}
          {preview && (
            <div className="space-y-2.5 rounded-xl border border-border/80 bg-background/70 p-4 text-xs tabular-nums">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Prévia dos Lançamentos Atômicos ({preview.lines.length})
              </p>

              <ul className="space-y-2">
                {preview.lines.map((line, idx) => (
                  <li
                    key={`${line.category}-${idx}`}
                    className="flex items-start justify-between gap-3"
                  >
                    <span className="font-sans text-muted-foreground">
                      {line.description}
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

              <div className="flex items-center justify-between border-t border-border/70 pt-2.5">
                <span className="font-heading text-[11px] font-black uppercase tracking-wider text-foreground">
                  Saldo Livre Após Liquidação
                </span>
                <span
                  className={cn(
                    "font-heading text-base font-black",
                    preview.projectedAvailableAfter >= 0
                      ? "text-primary"
                      : "text-tertiary",
                  )}
                >
                  {formatFinanceCurrency(
                    preview.projectedAvailableAfter,
                    symbol,
                  )}
                </span>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-tertiary/55 bg-tertiary/12 p-3 text-xs text-tertiary"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 cursor-pointer border-border/80 bg-card font-heading text-[11px] font-bold uppercase tracking-widest"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            className="h-9 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <FastForward className="size-3.5" aria-hidden="true" />
            <span>Confirmar Liquidação</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
