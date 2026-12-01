"use client";

import { useId } from "react";
import { ShieldCheck } from "lucide-react";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { cn } from "@repo/ui/lib/utils";
import { SectionCard } from "../../_shared/section-card";
import type { ReviewIdentityConfig } from "./review-types";

interface ReviewSignoffSectionProps {
  identity: ReviewIdentityConfig;
  onUpdateIdentity: (patch: Partial<ReviewIdentityConfig>) => void;
}

export function ReviewSignoffSection({
  identity,
  onUpdateIdentity,
}: ReviewSignoffSectionProps) {
  const baseId = useId();
  const rulesCheckboxId = `${baseId}-confirm-rules`;
  const ledgerCheckboxId = `${baseId}-confirm-ledger`;

  const allConfirmed =
    identity.confirmRulesReviewed && identity.confirmLedgerImmutability;

  return (
    <SectionCard
      id="step6-signoff"
      headingLevel="h2"
      title="Confirmação Pré-Deploy"
      description="Confirme os invariantes operacionais abaixo para habilitar o botão de publicação no painel lateral."
      icon={<ShieldCheck className="size-4" />}
      badge={
        <span
          className={cn(
            "rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
            allConfirmed
              ? "border-primary/40 bg-primary/15 text-primary"
              : "border-quaternary/40 bg-quaternary/15 text-quaternary",
          )}
        >
          {allConfirmed ? "Confirmado" : "Obrigatório"}
        </span>
      }
    >
      <div className="space-y-3">
        <label
          htmlFor={rulesCheckboxId}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-bento-card",
            identity.confirmRulesReviewed
              ? "border-primary/45 bg-primary/5"
              : "border-border/70 bg-card/50 hover:border-border",
          )}
        >
          <Checkbox
            id={rulesCheckboxId}
            checked={identity.confirmRulesReviewed}
            onCheckedChange={(checked) =>
              onUpdateIdentity({ confirmRulesReviewed: checked === true })
            }
            className="mt-0.5 size-4 shrink-0"
          />
          <span className="space-y-1">
            <span className="block font-heading text-xs font-black uppercase tracking-wide text-foreground">
              Revisei clubes, competições, regras de mercado e configuração do
              draft
            </span>
            <span className="block font-sans text-xs leading-relaxed text-muted-foreground">
              Confirmo que o Option File base, divisões, copas, disciplina e
              regras do sorteio correspondem ao regulamento oficial desta
              temporada.
            </span>
          </span>
        </label>

        <label
          htmlFor={ledgerCheckboxId}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-bento-card",
            identity.confirmLedgerImmutability
              ? "border-primary/45 bg-primary/5"
              : "border-border/70 bg-card/50 hover:border-border",
          )}
        >
          <Checkbox
            id={ledgerCheckboxId}
            checked={identity.confirmLedgerImmutability}
            onCheckedChange={(checked) =>
              onUpdateIdentity({ confirmLedgerImmutability: checked === true })
            }
            className="mt-0.5 size-4 shrink-0"
          />
          <span className="space-y-1">
            <span className="block font-heading text-xs font-black uppercase tracking-wide text-foreground">
              Estou ciente do ledger financeiro imutável e da rastreabilidade da
              seed
            </span>
            <span className="block font-sans text-xs leading-relaxed text-muted-foreground">
              Os lançamentos de orçamento inicial, salários, premiações e
              leilões serão registrados em ledger append-only (correções sempre
              por estorno auditável), com registro do hash da configuração.
            </span>
          </span>
        </label>
      </div>
    </SectionCard>
  );
}
