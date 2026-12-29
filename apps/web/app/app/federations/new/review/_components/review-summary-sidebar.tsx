"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Loader2,
  Lock,
  Rocket,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@repo/ui/components/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { ValidationAlertCard } from "../../../../../../components/validation-alert-card";
import { CLUB_ASSIGNMENT_MODE_SHORT_LABELS } from "../../../_shared/club-assignment";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import { formatCompactCurrencyAmount } from "../../finances/_components/finances-types";
import {
  FEDERATION_LAUNCH_MODE_LABELS,
  FEDERATION_VISIBILITY_LABELS,
  type FederationDeployManifest,
  type ReviewIdentityConfig,
  type ReviewSectionId,
} from "./review-types";
import type {
  ReviewAuditSummary,
  ReviewChecklistItem,
} from "./review-validation";

interface ReviewSummarySidebarProps {
  identity: ReviewIdentityConfig;
  audit: ReviewAuditSummary;
  manifest: FederationDeployManifest;
  currencySymbol: string;
  isDeploying: boolean;
  isLoadingSnapshot?: boolean;
  snapshotLoadError?: string | null;
  submitError: string | null;
  submitErrorCode?: string | null;
  onJumpToSection: (
    sectionId: ReviewSectionId,
    focusFieldSelector?: string,
  ) => void;
  onDeployClick: () => void;
}

const SEVERITY_PRIORITY: Record<ReviewChecklistItem["severity"], number> = {
  error: 0,
  warning: 1,
  success: 2,
  info: 3,
};

export function ReviewSummarySidebar({
  identity,
  audit,
  manifest,
  currencySymbol,
  isDeploying,
  isLoadingSnapshot = false,
  snapshotLoadError = null,
  submitError,
  submitErrorCode = null,
  onJumpToSection,
  onDeployClick,
}: ReviewSummarySidebarProps) {
  const router = useRouter();

  const sortedItems = [...audit.items].sort(
    (a, b) => SEVERITY_PRIORITY[a.severity] - SEVERITY_PRIORITY[b.severity],
  );

  const effectiveError = snapshotLoadError ?? submitError;
  const isBusy = isDeploying || isLoadingSnapshot;
  const isActionEnabled = audit.canDeploy && !isBusy && !snapshotLoadError;

  return (
    <aside
      aria-label="Painel de prontidão e deploy da federação"
      className="flex w-full min-w-0 shrink-0 flex-col xl:sticky xl:top-16 xl:h-[calc(100dvh-5rem)]"
    >
      <Card className="flex h-full w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-bento-card shadow-2xl">
        <CardHeader className="flex shrink-0 flex-col gap-4 space-y-0 border-b border-border/50 bg-card/30 p-4">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-heading text-xl font-black uppercase leading-none tracking-tight text-foreground">
                Painel de Deploy
              </h2>
              <p className="mt-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                {!audit.canDeploy
                  ? `${audit.allBlockingCount} ${audit.allBlockingCount === 1 ? "bloqueante pendente" : "bloqueantes pendentes"}`
                  : audit.allWarningCount > 0
                    ? `Pronta com ${audit.allWarningCount} ${audit.allWarningCount === 1 ? "aviso" : "avisos"}`
                    : "100% pronta para publicação"}
              </p>
            </div>
            <ShieldCheck
              aria-hidden="true"
              className={cn(
                "size-6 shrink-0 transition-colors motion-reduce:transition-none",
                audit.canDeploy
                  ? audit.allWarningCount > 0
                    ? "text-quaternary"
                    : "text-primary"
                  : "text-destructive",
              )}
            />
          </div>

          {/* 3 KPIs principais */}
          <div className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-md border border-border bg-card text-center shadow-sm tabular-nums">
            <div
              className={cn(
                "flex min-w-0 flex-col items-center justify-center border-b-2 px-2 py-2",
                audit.canDeploy
                  ? "border-primary bg-primary/5"
                  : "border-destructive bg-destructive/5",
              )}
            >
              <div className="mb-0.5 flex max-w-full items-center gap-1 font-heading text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
                <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Passos</span>
              </div>
              <div
                className={cn(
                  "max-w-full truncate font-heading text-sm font-black",
                  audit.canDeploy ? "text-primary" : "text-destructive",
                )}
              >
                {audit.stepsPassedCount}/6
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center justify-center border-b-2 border-secondary/70 bg-background/50 px-2 py-2">
              <div className="mb-0.5 flex max-w-full items-center gap-1 font-heading text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
                <Shield className="size-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Clubes</span>
              </div>
              <div className="max-w-full truncate font-heading text-sm font-black text-secondary">
                {audit.step1Validation.clubsCount}
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center justify-center border-b-2 border-quaternary/70 bg-background/50 px-2 py-2">
              <div className="mb-0.5 flex max-w-full items-center gap-1 font-heading text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
                <Coins className="size-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Economia</span>
              </div>
              <div className="max-w-full truncate font-heading text-sm font-black text-quaternary">
                {formatCompactCurrencyAmount(
                  audit.step3Validation.budgetMetrics.totalInjected,
                  currencySymbol,
                )}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent
          tabIndex={0}
          role="region"
          aria-label="Resumo da publicação e alertas de auditoria"
          className="min-h-0 flex-1 space-y-6 overflow-x-hidden overflow-y-auto p-4 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {/* Resumo da Publicação */}
          <section className="min-w-0 space-y-2.5" aria-label="Resumo da publicação">
            <h3 className="flex items-center gap-2 font-heading text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-secondary shadow-sm"
              />
              Resumo do Deploy
            </h3>

            <dl className="divide-y divide-border/40 overflow-hidden rounded-lg border border-border/60 bg-card/40 text-[11px] tabular-nums">
              <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2">
                <dt className="shrink-0 text-muted-foreground">Federação</dt>
                <dd
                  title={identity.federationName.trim() || undefined}
                  className="min-w-0 truncate text-right font-heading font-bold text-foreground"
                >
                  {identity.federationName.trim() || "—"}
                </dd>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2">
                <dt className="shrink-0 text-muted-foreground">URL</dt>
                <dd
                  title={identity.slug.trim() ? `/f/${identity.slug.trim()}` : undefined}
                  className="min-w-0 truncate text-right font-mono font-bold text-secondary"
                >
                  /f/{identity.slug.trim() || "—"}
                </dd>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2">
                <dt className="shrink-0 text-muted-foreground">Temporada</dt>
                <dd
                  title={identity.seasonName.trim() || undefined}
                  className="min-w-0 truncate text-right font-heading font-bold text-foreground"
                >
                  {identity.seasonName.trim() || "—"}
                </dd>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2">
                <dt className="shrink-0 text-muted-foreground">Visibilidade</dt>
                <dd className="min-w-0 truncate text-right font-heading font-bold text-foreground">
                  {FEDERATION_VISIBILITY_LABELS[identity.visibility]}
                </dd>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2">
                <dt className="shrink-0 text-muted-foreground">Lançamento</dt>
                <dd className="min-w-0 truncate text-right font-heading font-bold text-primary">
                  {FEDERATION_LAUNCH_MODE_LABELS[identity.launchMode]}
                </dd>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2">
                <dt className="shrink-0 text-muted-foreground">Vínculo de Clubes</dt>
                <dd className="min-w-0 truncate text-right font-heading font-bold text-secondary">
                  {
                    CLUB_ASSIGNMENT_MODE_SHORT_LABELS[
                      identity.clubAssignment.mode
                    ]
                  }
                </dd>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2">
                <dt className="shrink-0 text-muted-foreground">Manifesto</dt>
                <dd
                  title={manifest.fingerprint}
                  className="min-w-0 max-w-[180px] truncate text-right font-mono text-[10px] font-bold text-muted-foreground"
                >
                  {manifest.fingerprint}
                </dd>
              </div>
            </dl>
          </section>

          {/* Auditoria: Bloqueantes e Avisos */}
          <section className="space-y-3" aria-label="Bloqueantes e avisos">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-heading text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 rounded-full shadow-sm",
                    audit.allBlockingCount > 0
                      ? "bg-destructive"
                      : audit.allWarningCount > 0
                        ? "bg-quaternary"
                        : "bg-primary",
                  )}
                />
                Auditoria Final
              </h3>

              <div className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tabular-nums">
                {audit.allBlockingCount > 0 && (
                  <span className="rounded-sm bg-destructive/15 px-1.5 py-0.5 text-destructive">
                    {audit.allBlockingCount} bloq.
                  </span>
                )}
                {audit.allWarningCount > 0 && (
                  <span className="rounded-sm bg-quaternary/15 px-1.5 py-0.5 text-quaternary">
                    {audit.allWarningCount}{" "}
                    {audit.allWarningCount === 1 ? "aviso" : "avisos"}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {sortedItems.map((item) => (
                <ValidationAlertCard
                  key={item.id}
                  severity={item.severity}
                  title={item.title}
                  description={item.description}
                  actions={item.actions?.map((action) => ({
                    key: `${item.id}-${action.key}`,
                    label: action.label,
                    onClick: () => {
                      if (action.targetSection) {
                        onJumpToSection(action.targetSection);
                      } else if (action.href) {
                        router.push(action.href);
                      }
                    },
                  }))}
                />
              ))}
            </div>
          </section>
        </CardContent>

        <div className="mt-auto shrink-0 border-t border-border bg-card/50">
          <CardFooter className="z-10 flex-col gap-3 border-none bg-transparent p-5">
            <Button
              type="button"
              disabled={!isActionEnabled}
              aria-busy={isBusy}
              onClick={onDeployClick}
              className={cn(
                "flex h-12 w-full items-center justify-center gap-2 font-heading text-sm font-bold uppercase tracking-widest transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
                isActionEnabled
                  ? "cursor-pointer bg-primary text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_45%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
                  : "border border-border/70 bg-muted/80 text-muted-foreground disabled:opacity-100",
              )}
            >
              {isDeploying ? (
                <>
                  <Loader2
                    className="size-4 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  <span>Provisionando...</span>
                </>
              ) : isLoadingSnapshot ? (
                <>
                  <Loader2
                    className="size-4 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  <span>Sincronizando OPT...</span>
                </>
              ) : snapshotLoadError ? (
                <>
                  <AlertTriangle className="size-4" aria-hidden="true" />
                  <span>OPT Indisponível</span>
                </>
              ) : audit.canDeploy ? (
                <>
                  <Rocket className="size-4" aria-hidden="true" />
                  <span>Publicar Federação</span>
                </>
              ) : (
                <>
                  <Lock className="size-4" aria-hidden="true" />
                  <span className="tabular-nums">
                    Corrija {audit.allBlockingCount}{" "}
                    {audit.allBlockingCount === 1
                      ? "Bloqueante"
                      : "Bloqueantes"}
                  </span>
                </>
              )}
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="w-full font-heading text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href={WIZARD_ROUTES.draft}>
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                <span>Voltar ao Passo 05</span>
              </Link>
            </Button>

            {effectiveError && (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-md border border-destructive/45 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p className="font-sans leading-snug">{effectiveError}</p>
                </div>
                {submitErrorCode === "FEDERATION_SLUG_ALREADY_EXISTS" && (
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToSection(
                        "step6-identity",
                        '[data-field="federation-slug"]',
                      )
                    }
                    className="self-start cursor-pointer rounded-xs font-heading text-[10px] font-bold uppercase tracking-widest text-foreground underline underline-offset-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Alterar slug na Identidade
                  </button>
                )}
              </div>
            )}

            <p
              aria-live="polite"
              aria-atomic="true"
              className={cn(
                "text-center font-sans text-[10px] font-bold uppercase tracking-widest tabular-nums",
                isActionEnabled ? "text-primary" : "text-muted-foreground",
              )}
            >
              {isDeploying
                ? "Provisionando federação no servidor..."
                : isLoadingSnapshot
                  ? "Sincronizando catálogo do Option File..."
                  : snapshotLoadError
                    ? "Reimporte o Option File no Passo 01 para publicar"
                    : audit.canDeploy
                      ? `Passo 06 validado • Pronto para lançamento${audit.allWarningCount > 0 ? ` (${audit.allWarningCount} aviso(s))` : ""}`
                      : `${audit.allBlockingCount} pendência(s) bloqueante(s) impedem o deploy`}
            </p>
          </CardFooter>
        </div>
      </Card>
    </aside>
  );
}
