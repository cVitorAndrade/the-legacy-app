"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Download,
  Fingerprint,
  Globe,
  Link2,
  Plus,
  Radio,
  Shield,
  Ticket,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import {
  DEFAULT_FEDERATION_TIMEZONE,
  isValidIanaTimezone,
} from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import {
  notifyUserMembershipsChanged,
  saveActiveFederationId,
} from "../../../_shared/user-memberships-store";
import { CLUB_ASSIGNMENT_MODE_SHORT_LABELS } from "../../../_shared/club-assignment";
import { buildInviteSharePath } from "../../../_shared/federation-invites";
import { DRAFT_MODE_LABELS } from "../../draft/_components/draft-types";
import {
  FEDERATION_LAUNCH_MODE_LABELS,
  FEDERATION_VISIBILITY_LABELS,
  type DeployedFederationReceipt,
} from "./review-types";

interface ReviewDeploySuccessProps {
  receipt: DeployedFederationReceipt;
  isInviteCopied: boolean;
  isInviteLinkCopied: boolean;
  submitError: string | null;
  onCopyInviteCode: () => void;
  onCopyInviteLink: () => void;
  onDownloadManifest: () => void;
  onCreateAnother: () => void;
}

// Regra: PLT-TIM-01, A11-08 — formata data no `Federation.timezone` configurado (nunca hardcoded)
function formatDeployedTimestamp(iso: string, timezone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const safeTimezone =
    timezone && isValidIanaTimezone(timezone)
      ? timezone
      : DEFAULT_FEDERATION_TIMEZONE;
  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: safeTimezone,
  }).formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${day}/${month}/${year} ${hour}:${minute} (${safeTimezone})`;
}

export function ReviewDeploySuccess({
  receipt,
  isInviteCopied,
  isInviteLinkCopied,
  submitError,
  onCopyInviteCode,
  onCopyInviteLink,
  onDownloadManifest,
  onCreateAnother,
}: ReviewDeploySuccessProps) {
  const isPostDeployDraft =
    receipt.draftMode !== "balanced_auto" ||
    receipt.executionTiming === "post_deploy";

  return (
    <section
      aria-label="Confirmação de provisionamento da federação"
      className="mt-2 overflow-hidden rounded-xl border border-primary/40 bg-bento-card shadow-2xl"
    >
      <div
        aria-hidden="true"
        className="h-1 w-full bg-linear-to-r from-primary via-secondary to-primary/40"
      />

      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {isInviteCopied
          ? `Código de convite ${receipt.inviteCode} copiado para a área de transferência.`
          : isInviteLinkCopied
            ? "Link de convite copiado para a área de transferência."
            : ""}
      </p>

      <div className="relative space-y-6 p-6 md:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        {/* Hero header */}
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 max-w-2xl space-y-2.5">
            <div className="inline-flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/15 px-2.5 py-1">
                <CheckCircle2
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  Federação Provisionada
                </span>
              </span>

              <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Persistida no Servidor
              </span>
            </div>

            <h2 className="break-words font-heading text-3xl font-black uppercase tracking-tight text-foreground md:text-4xl">
              {receipt.federationName}
            </h2>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Link
                href={`/f/${receipt.slug}`}
                className="break-all rounded-sm border border-border/70 bg-card px-2 py-0.5 font-mono font-bold text-secondary hover:border-secondary/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                /f/{receipt.slug}
              </Link>
              <span className="rounded-sm border border-border/70 bg-card px-2 py-0.5 font-heading font-bold uppercase tracking-wider text-foreground">
                {receipt.seasonName}
              </span>
              <span className="rounded-sm border border-border/70 bg-card px-2 py-0.5 font-heading font-bold uppercase tracking-wider text-muted-foreground">
                {FEDERATION_VISIBILITY_LABELS[receipt.visibility]}
              </span>
              <span className="rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-heading font-bold uppercase tracking-wider text-primary">
                {FEDERATION_LAUNCH_MODE_LABELS[receipt.launchMode]}
              </span>
              <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading font-bold uppercase tracking-wider text-secondary">
                Vínculo:{" "}
                {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[receipt.clubAssignmentMode]}
              </span>
            </div>
          </div>

          {/* Código de convite — Regra: A11-07, A11-16 ("Copiar link de convite" no lugar de "Resgatar") */}
          <div className="flex flex-col gap-2 rounded-lg border border-secondary/35 bg-card/70 p-4 md:min-w-[270px]">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
              Código de Convite Oficial
            </span>
            <div className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background/80 px-3 py-2">
              <span className="font-mono text-sm font-black tracking-widest text-foreground">
                {receipt.inviteCode}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCopyInviteCode}
                aria-label={
                  isInviteCopied
                    ? "Código de convite copiado"
                    : "Copiar código de convite"
                }
                className="h-7 cursor-pointer gap-1 border-border/70 bg-card px-2 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring"
              >
                {isInviteCopied ? (
                  <>
                    <Check
                      className="size-3 text-primary"
                      aria-hidden="true"
                    />
                    <span className="text-primary">Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3" aria-hidden="true" />
                    <span>Copiar</span>
                  </>
                )}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="truncate font-mono text-muted-foreground tabular-nums">
                {buildInviteSharePath(receipt.inviteCode)}
              </span>
              <button
                type="button"
                onClick={onCopyInviteLink}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-heading font-bold uppercase tracking-wider text-secondary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {isInviteLinkCopied ? (
                  <>
                    <Check className="size-3 text-primary" aria-hidden="true" />
                    <span className="text-primary">Link copiado</span>
                  </>
                ) : (
                  <>
                    <Link2 className="size-3" aria-hidden="true" />
                    <span>Copiar link de convite</span>
                  </>
                )}
              </button>
            </div>
            <span className="break-all font-mono text-[10px] text-muted-foreground tabular-nums">
              ID: {receipt.federationId}
            </span>
          </div>
        </div>

        {submitError && (
          <div
            role="alert"
            className="relative z-10 flex items-start gap-2.5 rounded-md border border-destructive/45 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p className="font-sans leading-relaxed">{submitError}</p>
          </div>
        )}

        {/* KPIs do lançamento */}
        <dl className="relative z-10 grid grid-cols-2 gap-3 lg:grid-cols-4 tabular-nums">
          <div className="min-w-0 rounded-lg border border-border/70 bg-card/55 p-4">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Shield className="size-3.5 text-primary" aria-hidden="true" />
              <span>Clubes</span>
            </dt>
            <dd className="mt-1.5 font-heading text-2xl font-black text-foreground">
              {receipt.clubsCount}
            </dd>
          </div>

          <div className="min-w-0 rounded-lg border border-border/70 bg-card/55 p-4">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Users className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Pool de Atletas</span>
            </dt>
            <dd className="mt-1.5 font-heading text-2xl font-black text-foreground">
              {receipt.playersPoolCount}
            </dd>
          </div>

          <div className="min-w-0 rounded-lg border border-border/70 bg-card/55 p-4">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Trophy className="size-3.5 text-quaternary" aria-hidden="true" />
              <span>Competições</span>
            </dt>
            <dd className="mt-1.5 font-heading text-2xl font-black text-foreground">
              {receipt.leaguesCount}L / {receipt.cupsCount}C
            </dd>
          </div>

          <div className="min-w-0 rounded-lg border border-border/70 bg-card/55 p-4">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Dices className="size-3.5 text-primary" aria-hidden="true" />
              <span>Draft &amp; Seed</span>
            </dt>
            <dd className="mt-1.5 min-w-0">
              <span className="block truncate font-heading text-sm font-black uppercase text-foreground">
                {DRAFT_MODE_LABELS[receipt.draftMode]}
              </span>
              <span className="mt-0.5 block truncate font-mono text-[10px] text-muted-foreground">
                {receipt.draftSeed} •{" "}
                {receipt.isDrawLocked ? "Travado" : "Ao Vivo / Pós-Deploy"}
              </span>
            </dd>
          </div>
        </dl>

        {/* Auditoria e próximos passos */}
        <div className="relative z-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2.5 rounded-lg border border-border/60 bg-card/45 p-4">
            <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Próximos Passos do Organizador
            </h3>
            <ul className="space-y-2 font-sans text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  Guarde o manifesto JSON assinado como backup oficial das
                  regras, finanças e seed da temporada.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  Compartilhe o código{" "}
                  <strong className="font-mono text-foreground">
                    {receipt.inviteCode}
                  </strong>{" "}
                  ou o link de convite para os técnicos assumirem seus clubes no
                  Lobby de Vínculo.
                </span>
              </li>
              {isPostDeployDraft ? (
                <li className="flex items-start gap-2">
                  <Radio
                    className="mt-0.5 size-3.5 shrink-0 text-secondary"
                    aria-hidden="true"
                  />
                  <span>
                    Assim que os clubes estiverem vinculados, abra a{" "}
                    <strong className="text-foreground">Sala de Draft</strong>{" "}
                    para conduzir a distribuição oficial de elencos (
                    {DRAFT_MODE_LABELS[receipt.draftMode]}) antes da Rodada 01.
                  </span>
                </li>
              ) : (
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Distribua o Option File ({receipt.patchLabel}) aos membros
                    antes do apito inicial da Rodada 01.
                  </span>
                </li>
              )}
            </ul>
          </div>

          <div className="flex flex-col justify-between space-y-3 rounded-lg border border-border/60 bg-card/45 p-4">
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-widest text-foreground">
                <Fingerprint
                  className="size-3.5 text-secondary"
                  aria-hidden="true"
                />
                <span>Registro de Auditoria</span>
              </h3>
              <dl className="space-y-1.5 font-mono text-[11px] tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">
                    Hash do Manifesto
                  </dt>
                  <dd className="min-w-0 truncate text-right font-bold text-foreground">
                    {receipt.manifestHash}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">Gerado em</dt>
                  <dd className="min-w-0 truncate text-right font-bold text-foreground">
                    {formatDeployedTimestamp(
                      receipt.deployedAtIso,
                      receipt.timezone,
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">Base PES 6</dt>
                  <dd className="min-w-0 break-words text-right font-bold text-foreground">
                    {receipt.patchLabel}
                    {receipt.connectionType
                      ? ` • ${receipt.connectionType}`
                      : ""}
                  </dd>
                </div>
              </dl>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDownloadManifest}
              className="h-9 w-full cursor-pointer gap-2 border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Baixar Manifesto Completo (.json)</span>
            </Button>
          </div>
        </div>

        {/* Footer CTAs — Regra: A11-07 (sem "Voltar à Revisão", "Abrir Lobby de Vínculo" + atalho /draft) */}
        <div className="relative z-10 flex flex-col gap-3 border-t border-border/60 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={onCreateAnother}
            className="h-10 cursor-pointer gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Criar Outra Federação</span>
          </Button>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <Button
              asChild
              variant="outline"
              className="h-10 cursor-pointer gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <Link
                href={`/app/federations/${receipt.federationId}/invites`}
              >
                <Ticket className="size-4 text-secondary" aria-hidden="true" />
                <span>Gerenciar Convites</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="h-10 cursor-pointer gap-2 border-secondary/45 bg-secondary/10 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary hover:text-secondary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <Link
                href={`/app/federations/${receipt.federationId}/onboarding`}
              >
                <UserCheck className="size-4" aria-hidden="true" />
                <span>Abrir Lobby de Vínculo</span>
              </Link>
            </Button>

            {isPostDeployDraft && (
              <Button
                asChild
                variant="outline"
                className="h-10 cursor-pointer gap-2 border-quaternary/45 bg-quaternary/10 font-heading text-xs font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary hover:text-quaternary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <Link
                  href={`/app/federations/${receipt.federationId}/draft`}
                >
                  <Dices className="size-4" aria-hidden="true" />
                  <span>Abrir Sala de Draft</span>
                </Link>
              </Button>
            )}

            <Button
              asChild
              variant="default"
              className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <Link
                href="/app"
                onClick={() => {
                  saveActiveFederationId(receipt.federationId);
                  notifyUserMembershipsChanged();
                }}
              >
                <Globe className="size-4" aria-hidden="true" />
                <span>Abrir Painel da Federação</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
