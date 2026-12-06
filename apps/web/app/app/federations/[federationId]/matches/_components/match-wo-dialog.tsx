"use client";

import { useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { AlertTriangle, Camera, CheckCircle2, Flag } from "lucide-react";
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
import { cn } from "@repo/ui/lib/utils";
import { formatCompactCurrencyAmount } from "../../../new/finances/_components/finances-types";
import type {
  FederationMatchPolicy,
  MatchActionActor,
  MatchActionResult,
  MatchFixture,
} from "./matches-engine";

interface MatchWoDialogProps {
  match: MatchFixture | null;
  policy: FederationMatchPolicy;
  actor: MatchActionActor;
  onClose: () => void;
  onConfirmWalkover: (params: {
    matchId: string;
    winnerSide: "home" | "away" | "double";
    reason: string;
    screenshotName: string | null;
  }) => MatchActionResult;
}

function MatchWoFormBody({
  match,
  policy,
  actor,
  onClose,
  onConfirmWalkover,
}: {
  match: MatchFixture;
  policy: FederationMatchPolicy;
  actor: MatchActionActor;
  onClose: () => void;
  onConfirmWalkover: MatchWoDialogProps["onConfirmWalkover"];
}) {
  const isStaff = actor.role !== "member";
  const defaultSide: "home" | "away" =
    actor.clubId === match.awayClub.id ? "away" : "home";

  const [winnerSide, setWinnerSide] = useState<"home" | "away" | "double">(
    defaultSide,
  );
  const sideRadioRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [reason, setReason] = useState("");
  const [screenshotName, setScreenshotName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sideOptions: Array<{
    value: "home" | "away" | "double";
    label: string;
    isDouble?: boolean;
  }> = [];
  if (isStaff || actor.clubId === match.homeClub.id) {
    sideOptions.push({
      value: "home",
      label: `${match.homeClub.name} (${policy.woDefaultWinnerGoals}×0)`,
    });
  }
  if (isStaff || actor.clubId === match.awayClub.id) {
    sideOptions.push({
      value: "away",
      label: `${match.awayClub.name} (0×${policy.woDefaultWinnerGoals})`,
    });
  }
  if (isStaff) {
    sideOptions.push({
      value: "double",
      label: "W.O. Duplo (0×0 — ambos punidos sem pontos)",
      isDouble: true,
    });
  }

  const handleSideKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const total = sideOptions.length;
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIdx = (idx + 1) % total;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIdx = (idx - 1 + total) % total;
    }
    if (nextIdx !== null) {
      event.preventDefault();
      const target = sideOptions[nextIdx];
      if (target) {
        setWinnerSide(target.value);
        sideRadioRefs.current[nextIdx]?.focus();
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setScreenshotName(file.name);
  };

  const handleSubmit = () => {
    const res = onConfirmWalkover({
      matchId: match.id,
      winnerSide,
      reason,
      screenshotName,
    });
    if (!res.ok) {
      setErrorMessage(res.message);
    }
  };

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2">
          <Flag className="size-4 text-tertiary" aria-hidden="true" />
          <span className="font-heading text-[10px] font-black uppercase tracking-widest text-tertiary">
            {isStaff ? "Aplicar W.O. Oficial" : "Solicitar W.O. Unilateral"}
          </span>
        </div>
        <DialogTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
          {match.homeClub.name} vs {match.awayClub.name}
        </DialogTitle>
        <DialogDescription className="font-sans text-xs text-muted-foreground">
          {isStaff
            ? "Aplica o resultado oficial de W.O. imediatamente e registra a ocorrência na auditoria da federação."
            : "Notifica o adversário e a comissão sobre a ausência. Sem contestação dentro da janela, o W.O. é homologado."}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 tabular-nums">
        {/* Aviso de Regras de W.O. da Federação */}
        <div className="rounded-xl border border-tertiary/40 bg-tertiary/10 p-3.5 text-xs">
          <p className="flex items-center gap-1.5 font-heading text-[10px] font-black uppercase tracking-widest text-tertiary">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            <span>Regras de W.O. da Federação</span>
          </p>
          <ul className="mt-2 space-y-1 font-sans text-foreground/90">
            <li>
              • Placar padrão unilateral:{" "}
              <strong>{policy.woDefaultWinnerGoals} × 0</strong> (sem gols
              individuais nem bônus de clean sheet).
            </li>
            {policy.woFineEnabled && (
              <li>
                • Multa financeira por ausência:{" "}
                <strong className="text-tertiary">
                  -
                  {formatCompactCurrencyAmount(
                    policy.woFineAmount,
                    policy.currencySymbol,
                  )}
                </strong>{" "}
                lançada no ledger do clube infrator.
              </li>
            )}
          </ul>
        </div>

        {/* Seleção do lado vencedor */}
        <div className="space-y-2">
          <span
            id="wo-side-label"
            className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            {isStaff ? "Decisão de W.O." : "Beneficiado pelo W.O."}
          </span>
          <div
            role="radiogroup"
            aria-labelledby="wo-side-label"
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {sideOptions.map((option, idx) => {
              const selected = winnerSide === option.value;
              return (
                <button
                  key={option.value}
                  ref={(el) => {
                    sideRadioRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={selected ? 0 : -1}
                  onKeyDown={(e) => handleSideKeyDown(e, idx)}
                  onClick={() => setWinnerSide(option.value)}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3 py-2 text-left font-heading text-[11px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    option.isDouble && "sm:col-span-2",
                    selected
                      ? option.isDouble
                        ? "border-tertiary/65 bg-tertiary/15 text-tertiary"
                        : "border-primary/60 bg-primary/15 text-primary"
                      : "border-border/80 bg-background/70 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Evidência de tentativa de contato / sala */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Print da Sala / Tentativa de Contato
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-secondary/45 bg-secondary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary hover:bg-secondary/20 focus-within:ring-2 focus-within:ring-ring">
              <Camera className="size-3" aria-hidden="true" />
              <span>{screenshotName ? "Trocar Print" : "Anexar"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
          {screenshotName && (
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-primary">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span className="truncate">{screenshotName}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="wo-reason"
            className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            Justificativa (Obrigatória)
          </Label>
          <Input
            id="wo-reason"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Ex.: Adversário não respondeu no Discord e não compareceu na sala às 21:00."
            className="h-9 border-border/80 bg-background text-xs"
          />
          {errorMessage && (
            <p role="alert" className="font-sans text-xs text-tertiary">
              {errorMessage}
            </p>
          )}
        </div>
      </div>

      <DialogFooter className="gap-2 border-t border-border/75 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="cursor-pointer border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-wider"
        >
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={handleSubmit}
          className="cursor-pointer bg-tertiary font-heading text-xs font-black uppercase tracking-widest text-tertiary-foreground hover:bg-tertiary/90"
        >
          {isStaff ? "Confirmar W.O. Oficial" : "Enviar Solicitação de W.O."}
        </Button>
      </DialogFooter>
    </>
  );
}

export function MatchWoDialog({
  match,
  policy,
  actor,
  onClose,
  onConfirmWalkover,
}: MatchWoDialogProps) {
  return (
    <Dialog open={Boolean(match)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="border-border bg-bento-card sm:max-w-lg">
        {match && (
          <MatchWoFormBody
            key={`${match.id}-${match.version}`}
            match={match}
            policy={policy}
            actor={actor}
            onClose={onClose}
            onConfirmWalkover={onConfirmWalkover}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
