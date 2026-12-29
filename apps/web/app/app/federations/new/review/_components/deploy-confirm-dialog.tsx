"use client";

import {
  AlertTriangle,
  Fingerprint,
  Loader2,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import {
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
  CLUB_DRAW_MODE_SHORT_LABELS,
} from "../../../_shared/club-assignment";
import { formatCompactCurrencyAmount } from "../../finances/_components/finances-types";
import { DRAFT_MODE_LABELS } from "../../draft/_components/draft-types";
import {
  FEDERATION_LAUNCH_MODE_LABELS,
  FEDERATION_VISIBILITY_LABELS,
  type FederationDeployManifest,
} from "./review-types";

interface DeployConfirmDialogProps {
  open: boolean;
  isDeploying: boolean;
  manifest: FederationDeployManifest;
  totalInjectedBudget: number;
  warningCount: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}

export function DeployConfirmDialog({
  open,
  isDeploying,
  manifest,
  totalInjectedBudget,
  warningCount,
  onOpenChange,
  onConfirm,
  onCloseAutoFocus,
}: DeployConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isDeploying) {
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent
        closeDisabled={isDeploying}
        onEscapeKeyDown={(event) => {
          if (isDeploying) {
            event.preventDefault();
          }
        }}
        onPointerDownOutside={(event) => {
          if (isDeploying) {
            event.preventDefault();
          }
        }}
        onCloseAutoFocus={onCloseAutoFocus}
        className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden border border-border bg-bento-card p-0 shadow-2xl motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none sm:rounded-lg"
      >
        <div
          aria-hidden="true"
          className="h-1 w-full shrink-0 bg-linear-to-r from-primary via-secondary to-transparent"
        />

        <div className="min-h-0 min-w-0 flex-1 space-y-5 overflow-y-auto p-6 scrollbar-thin">
          <DialogHeader className="min-w-0 space-y-2 pr-8 text-left">
            <div className="flex w-fit items-center gap-1.5 rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5">
              <ShieldCheck
                className="size-3.5 text-primary"
                aria-hidden="true"
              />
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                Confirmação Final de Deploy
              </span>
            </div>
            <DialogTitle className="break-words font-heading text-2xl font-black uppercase tracking-tight text-foreground">
              Publicar {manifest.identity.name}?
            </DialogTitle>
            <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
              Ao confirmar, sua federação, clubes, pool de atletas, competições
              e convite inicial da temporada{" "}
              <strong className="text-foreground">
                {manifest.identity.seasonName}
              </strong>{" "}
              serão provisionados de forma atômica no servidor com o manifesto
              assinado.
            </DialogDescription>
          </DialogHeader>

          <dl className="grid grid-cols-1 gap-2.5 rounded-lg border border-border/70 bg-card/55 p-3.5 text-xs tabular-nums sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Slug / Acesso
              </dt>
              <dd
                title={`/f/${manifest.identity.slug}`}
                className="mt-0.5 truncate font-mono font-bold text-secondary"
              >
                /f/{manifest.identity.slug}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Visibilidade
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {FEDERATION_VISIBILITY_LABELS[manifest.identity.visibility]}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Estrutura
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {manifest.baseSetup.selectedClubIds.length} clubes •{" "}
                {manifest.competitions.leaguesCount}L /{" "}
                {manifest.competitions.cupsCount}C
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Economia Total
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-primary">
                {formatCompactCurrencyAmount(
                  totalInjectedBudget,
                  manifest.finances.currencySymbol,
                )}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Draft &amp; Seed
              </dt>
              <dd
                title={`${DRAFT_MODE_LABELS[manifest.draft.draftMode]} (${manifest.draft.seed || "—"})`}
                className="mt-0.5 truncate font-heading font-bold text-foreground"
              >
                {DRAFT_MODE_LABELS[manifest.draft.draftMode]} (
                {manifest.draft.seed || "—"})
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Lançamento
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {FEDERATION_LAUNCH_MODE_LABELS[manifest.identity.launchMode]}
              </dd>
            </div>
            <div className="min-w-0 border-t border-border/50 pt-2 sm:col-span-2">
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Dinâmica de Vínculo a Clubes
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-secondary">
                {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[manifest.clubAssignment.mode]}
                {manifest.clubAssignment.mode === "self_pick" &&
                  manifest.clubAssignment.hidePreDrawnRoster &&
                  " • Escolha às cegas"}
                {manifest.clubAssignment.mode === "admin_assign" &&
                  manifest.clubAssignment.allowPreferenceList &&
                  " • Até 3 preferências"}
                {manifest.clubAssignment.mode === "club_draw" &&
                  manifest.clubAssignment.drawMode &&
                  ` • ${CLUB_DRAW_MODE_SHORT_LABELS[manifest.clubAssignment.drawMode]}`}
              </dd>
            </div>
          </dl>

          {warningCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-md border border-quaternary/40 bg-quaternary/10 px-3 py-2.5 text-xs text-quaternary">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <p className="font-sans leading-relaxed">
                {warningCount === 1 ? (
                  <>
                    Existe{" "}
                    <strong className="font-heading">
                      1 aviso não bloqueante
                    </strong>{" "}
                    na auditoria. Você pode publicar normalmente ou revisá-lo
                    antes de prosseguir.
                  </>
                ) : (
                  <>
                    Existem{" "}
                    <strong className="font-heading">
                      {warningCount} avisos não bloqueantes
                    </strong>{" "}
                    na auditoria. Você pode publicar normalmente ou revisá-los
                    antes de prosseguir.
                  </>
                )}
              </p>
            </div>
          )}

          <div className="flex min-w-0 items-center justify-between gap-2 overflow-hidden rounded-sm border border-border/60 bg-background/70 px-3 py-2 font-mono text-[10px] text-muted-foreground">
            <span className="inline-flex shrink-0 items-center gap-1.5 uppercase tracking-wider">
              <Fingerprint
                className="size-3.5 text-primary"
                aria-hidden="true"
              />
              Hash do Manifesto
            </span>
            <span
              title={manifest.fingerprint}
              className="min-w-0 truncate font-bold text-foreground"
            >
              {manifest.fingerprint}
            </span>
          </div>

          <p aria-live="polite" aria-atomic="true" className="sr-only">
            {isDeploying
              ? "Provisionando federação, aguarde um momento."
              : ""}
          </p>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:space-x-0">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={isDeploying}
                className="h-10 cursor-pointer border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                Cancelar
              </Button>
            </DialogClose>

            <Button
              type="button"
              disabled={isDeploying}
              aria-busy={isDeploying}
              onClick={onConfirm}
              className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              {isDeploying ? (
                <>
                  <Loader2
                    className="size-4 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  <span>Provisionando...</span>
                </>
              ) : (
                <>
                  <Rocket className="size-4" aria-hidden="true" />
                  <span>Confirmar e Publicar</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
