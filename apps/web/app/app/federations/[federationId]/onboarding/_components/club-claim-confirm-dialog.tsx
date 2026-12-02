"use client";

import {
  AlertTriangle,
  Coins,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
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
import { formatCompactCurrencyAmount } from "../../../new/finances/_components/finances-types";
import type { OnboardingClub } from "../../../_shared/club-assignment";

interface ClubClaimConfirmDialogProps {
  club: OnboardingClub | null;
  federationName: string;
  isRosterMasked: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (simulateConflict?: boolean) => void;
}

export function ClubClaimConfirmDialog({
  club,
  federationName,
  isRosterMasked,
  onOpenChange,
  onConfirm,
}: ClubClaimConfirmDialogProps) {
  return (
    <Dialog open={Boolean(club)} onOpenChange={onOpenChange}>
      {club && (
        <DialogContent className="flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-xl flex-col gap-0 overflow-hidden border border-border bg-bento-card p-0 shadow-2xl motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none sm:rounded-lg">
          <div
            aria-hidden="true"
            className="h-1 w-full shrink-0 bg-linear-to-r from-primary via-secondary to-transparent"
          />

          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            <DialogHeader className="space-y-3 pr-8 text-left">
              <div className="flex w-fit items-center gap-1.5 rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5">
                <ShieldCheck
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  Confirmação Atômica de Vínculo
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <Avatar className="size-14 shrink-0 rounded-lg border border-primary/40 bg-card shadow-lg">
                  {club.logoUrl && (
                    <AvatarImage
                      src={club.logoUrl}
                      alt={`Escudo de ${club.name}`}
                      className="object-contain p-1.5"
                    />
                  )}
                  <AvatarFallback className="rounded-lg bg-primary/10 font-heading text-sm font-black uppercase text-primary">
                    {club.abbreviation}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <DialogTitle className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                    Assumir {club.name}?
                  </DialogTitle>
                  <DialogDescription className="font-sans text-xs text-muted-foreground">
                    {federationName} • {club.divisionName}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-card/55 p-3.5 text-xs tabular-nums">
              <div className="min-w-0">
                <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Trophy
                    className="size-3 shrink-0 text-secondary"
                    aria-hidden="true"
                  />
                  <span>Divisão</span>
                </dt>
                <dd className="mt-1 truncate font-heading font-bold text-foreground">
                  {club.divisionName}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <Coins
                    className="size-3 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Caixa Disponível</span>
                </dt>
                <dd className="mt-1 font-heading font-bold text-primary">
                  {formatCompactCurrencyAmount(club.budget, club.currencySymbol)}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Elenco / OVR Médio
                </dt>
                <dd className="mt-1 font-heading font-bold text-foreground">
                  {isRosterMasked ? (
                    <span className="inline-flex items-center gap-1 text-quaternary">
                      <EyeOff className="size-3 shrink-0" aria-hidden="true" />
                      <span>Revelado após confirmar</span>
                    </span>
                  ) : (
                    `${club.squadCount} atletas • OVR ${club.averageOvr?.toFixed(1) ?? "—"}`
                  )}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Situação na Temporada
                </dt>
                <dd className="mt-1 font-heading font-bold text-foreground">
                  {club.standing
                    ? `${club.standing.position}º lugar (${club.standing.points} pts)`
                    : "Pré-temporada"}
                </dd>
              </div>
            </dl>

            {club.isEconomyFrozen && (
              <div className="flex items-start gap-2.5 rounded-md border border-secondary/35 bg-secondary/10 px-3 py-2.5 text-xs text-secondary">
                <Sparkles
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <p className="font-sans leading-relaxed">
                  Este clube estava com a economia congelada aguardando novo
                  técnico. Ao assumir o comando, o caixa e o mercado são
                  reativados imediatamente.
                </p>
              </div>
            )}

            <div className="flex items-start gap-2.5 rounded-md border border-border/70 bg-background/60 px-3 py-2.5 text-xs text-muted-foreground">
              <Lock
                className="mt-0.5 size-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="font-sans leading-relaxed">
                <strong className="font-heading uppercase text-foreground">
                  Validação atômica no servidor:
                </strong>{" "}
                se outro técnico clicar neste mesmo clube no mesmo segundo,
                apenas o primeiro registro é efetivado e o vínculo entra no log
                de auditoria da federação.
              </p>
            </div>
          </div>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2.5 border-t border-border/60 bg-card/50 px-6 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:space-x-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onConfirm(true)}
              className="h-9 cursor-pointer gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/10 hover:text-quaternary focus-visible:ring-2 focus-visible:ring-ring"
              title="Testa a rejeição por concorrência otimista quando outro técnico assume o clube primeiro"
            >
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              <span>Simular conflito</span>
            </Button>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 cursor-pointer border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
                >
                  Cancelar
                </Button>
              </DialogClose>

              <Button
                type="button"
                variant="default"
                onClick={() => onConfirm(false)}
                className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                <span>Confirmar Vínculo</span>
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
