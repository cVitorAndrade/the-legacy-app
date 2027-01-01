import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";

/**
 * Regra: estados-de-interface, PLT-TEN-01/02 (A17-01, A18-01, A19-01) —
 * componentes reutilizáveis de erro (`role="alert"` + retry), not-found e aviso honesto
 * para as rotas conectadas ao dashboard real da federação.
 */

export interface FederationRouteErrorCardProps {
  title: string;
  description: string;
  errorCode?: string | null;
  onRetry?: () => void;
}

export function FederationRouteErrorCard({
  title,
  description,
  errorCode,
  onRetry,
}: FederationRouteErrorCardProps) {
  return (
    <div
      role="alert"
      className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-tertiary/55 bg-bento-card px-6 py-14 text-center"
    >
      <AlertTriangle
        className="mb-3 size-10 text-tertiary"
        aria-hidden="true"
      />
      <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
        {title}
      </h1>
      <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      {errorCode && (
        <span className="mt-3 rounded-sm border border-border/80 bg-background/70 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {errorCode}
        </span>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {onRetry && (
          <Button
            type="button"
            onClick={onRetry}
            className="h-10 cursor-pointer gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>Tentar Novamente</span>
          </Button>
        )}
        <Button
          asChild
          variant="outline"
          className="h-10 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
        >
          <Link href="/app/my-federations">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Voltar para Minhas Federações</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}

export interface FederationRouteNotFoundCardProps {
  title: string;
  description: string;
}

export function FederationRouteNotFoundCard({
  title,
  description,
}: FederationRouteNotFoundCardProps) {
  return (
    <div className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-14 text-center">
      <ShieldAlert
        className="mb-3 size-10 text-muted-foreground/80"
        aria-hidden="true"
      />
      <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
        {title}
      </h1>
      <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      <Button
        asChild
        className="mt-5 h-10 gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
      >
        <Link href="/app/my-federations">
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Voltar para Minhas Federações</span>
        </Link>
      </Button>
    </div>
  );
}

export interface FederationBridgeNoticeCardProps {
  tone?: "primary" | "secondary" | "tertiary" | "quaternary";
  eyebrow: string;
  title: string;
  headingAs?: "h1" | "h2";
  description: ReactNode;
  icon: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}

export function FederationBridgeNoticeCard({
  tone = "secondary",
  eyebrow,
  title,
  headingAs = "h2",
  description,
  icon,
  actions,
  children,
}: FederationBridgeNoticeCardProps) {
  const HeadingTag = headingAs;
  const borderTone =
    tone === "primary"
      ? "border-primary/40"
      : tone === "tertiary"
        ? "border-tertiary/45"
        : tone === "quaternary"
          ? "border-quaternary/45"
          : "border-secondary/45";
  const iconTone =
    tone === "primary"
      ? "border-primary/45 bg-primary/12 text-primary"
      : tone === "tertiary"
        ? "border-tertiary/45 bg-tertiary/12 text-tertiary"
        : tone === "quaternary"
          ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
          : "border-secondary/45 bg-secondary/12 text-secondary";
  const eyebrowTone =
    tone === "primary"
      ? "text-primary"
      : tone === "tertiary"
        ? "text-tertiary"
        : tone === "quaternary"
          ? "text-quaternary"
          : "text-secondary";

  return (
    <section
      className={cn(
        "flex flex-col gap-5 rounded-2xl border bg-bento-card p-6 sm:p-8",
        borderTone,
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          <div
            className={cn(
              "flex size-12 shrink-0 items-center justify-center rounded-xl border",
              iconTone,
            )}
          >
            {icon}
          </div>
          <div className="space-y-1.5">
            <span
              className={cn(
                "font-heading text-[10px] font-bold uppercase tracking-widest",
                eyebrowTone,
              )}
            >
              {eyebrow}
            </span>
            <HeadingTag className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              {title}
            </HeadingTag>
            <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
        </div>

        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>

      {children}
    </section>
  );
}
