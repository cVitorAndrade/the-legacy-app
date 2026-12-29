"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Compass,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  buildAuthPageHref,
  sanitizeRedirectPath,
} from "../../../lib/auth-redirect";
import {
  extractOnboardingApiError,
  resolveFederationBySlugClient,
  type FederationBySlugApiResponse,
} from "../../../lib/federations.api";
import { useAuthStore } from "../../../store/auth.store";
import {
  notifyUserMembershipsChanged,
  saveActiveFederationId,
} from "../../app/federations/_shared/user-memberships-store";

interface FederationSlugResolverProps {
  slug: string;
  resolveBySlug?: (slug: string) => Promise<FederationBySlugApiResponse>;
}

type ResolverState =
  | { status: "loading" }
  | { status: "not_found"; message: string }
  | { status: "error"; message: string }
  | { status: "redirecting"; federationName: string };

/**
 * Resolve o atalho `/f/[slug]` consultando `GET /federations/by-slug/:slug`
 * e redirecionando para o destino canônico por UUID (`FED-CAD-01`, `PLT-TEN-02`, `A11-15`).
 */
export function FederationSlugResolver({
  slug,
  resolveBySlug = resolveFederationBySlugClient,
}: FederationSlugResolverProps) {
  const router = useRouter();
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const [state, setState] = useState<ResolverState>({ status: "loading" });
  const requestIdRef = useRef(0);
  const resolveBySlugRef = useRef(resolveBySlug);
  resolveBySlugRef.current = resolveBySlug;
  const routerRef = useRef(router);
  routerRef.current = router;

  // Cancela qualquer resposta em voo caso o componente seja desmontado (navegação ou StrictMode)
  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
    };
  }, []);

  const runResolution = useCallback(async () => {
    const normalizedSlug = slug.trim().toLowerCase();
    if (!normalizedSlug) {
      setState({
        status: "not_found",
        message: "Federação não encontrada ou sem permissão de acesso.",
      });
      return;
    }

    const currentRequestId = ++requestIdRef.current;
    setState({ status: "loading" });

    try {
      const resolved = await resolveBySlugRef.current(normalizedSlug);
      if (requestIdRef.current !== currentRequestId) return;

      if (resolved.isMember) {
        saveActiveFederationId(resolved.federationId);
        notifyUserMembershipsChanged();
      }

      const safeTargetPath = sanitizeRedirectPath(resolved.targetPath, "/app");
      setState({ status: "redirecting", federationName: resolved.name });
      routerRef.current.replace(safeTargetPath);
    } catch (error) {
      if (requestIdRef.current !== currentRequestId) return;
      const extracted = extractOnboardingApiError(
        error,
        "Não foi possível localizar esta federação no momento.",
      );

      if (
        extracted.statusCode === 404 ||
        extracted.code === "FEDERATION_NOT_FOUND"
      ) {
        setState({
          status: "not_found",
          message: extracted.message,
        });
        return;
      }

      if (extracted.statusCode === 401 || extracted.code === "UNAUTHENTICATED") {
        routerRef.current.replace(
          buildAuthPageHref("/login", `/f/${encodeURIComponent(normalizedSlug)}`),
        );
        return;
      }

      setState({
        status: "error",
        message: extracted.message,
      });
    }
  }, [slug]);

  useEffect(() => {
    if (!isHydrated) return;
    if (!accessToken) {
      const normalizedSlug = slug.trim().toLowerCase();
      routerRef.current.replace(
        buildAuthPageHref("/login", `/f/${encodeURIComponent(normalizedSlug)}`),
      );
      return;
    }

    void runResolution();
  }, [accessToken, isHydrated, runResolution, slug]);

  if (state.status === "loading" || state.status === "redirecting") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div
          role="status"
          aria-live="polite"
          className="w-full max-w-md space-y-4 rounded-xl border border-border bg-bento-card p-6 text-center shadow-2xl"
        >
          <div className="mx-auto flex size-12 items-center justify-center rounded-lg border border-primary/35 bg-primary/10 text-primary">
            <Loader2
              className="size-6 motion-safe:animate-spin"
              aria-hidden="true"
            />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
              {state.status === "redirecting"
                ? `Abrindo ${state.federationName}`
                : "Localizando Federação"}
            </h1>
            <p className="break-all font-sans text-xs text-muted-foreground">
              {state.status === "redirecting"
                ? "Redirecionando para o painel oficial da federação..."
                : `Verificando endereço /f/${slug}...`}
            </p>
          </div>
          <div className="space-y-2 pt-2" aria-hidden="true">
            <div className="mx-auto h-3 w-3/4 rounded bg-muted/50 motion-safe:animate-pulse" />
            <div className="mx-auto h-3 w-1/2 rounded bg-muted/40 motion-safe:animate-pulse" />
          </div>
        </div>
      </main>
    );
  }

  if (state.status === "not_found") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <section
          aria-label="Federação não encontrada"
          className="w-full max-w-md space-y-5 rounded-xl border border-border bg-bento-card p-6 text-center shadow-2xl"
        >
          <div className="mx-auto flex size-12 items-center justify-center rounded-lg border border-quaternary/40 bg-quaternary/10 text-quaternary">
            <ShieldAlert className="size-6" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              Federação Não Encontrada
            </h1>
            <p className="font-sans text-xs leading-relaxed text-muted-foreground">
              {state.message}
            </p>
            <p className="break-all font-mono text-[11px] text-muted-foreground/80">
              /f/{slug}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button
              asChild
              variant="default"
              className="h-10 gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
            >
              <Link href="/app/federations">
                <Compass className="size-4" aria-hidden="true" />
                Explorar Federações
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-10 gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground"
            >
              <Link href="/app">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Ir ao Painel
              </Link>
            </Button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <section
        role="alert"
        aria-label="Erro ao carregar federação"
        className="w-full max-w-md space-y-5 rounded-xl border border-destructive/45 bg-bento-card p-6 text-center shadow-2xl"
      >
        <div className="mx-auto flex size-12 items-center justify-center rounded-lg border border-destructive/40 bg-destructive/10 text-destructive">
          <AlertTriangle className="size-6" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
            Erro ao Carregar Federação
          </h1>
          <p className="font-sans text-xs leading-relaxed text-muted-foreground">
            {state.message}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button
            type="button"
            onClick={() => void runResolution()}
            className="h-10 cursor-pointer gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Tentar Novamente
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-10 gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground"
          >
            <Link href="/app">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Ir ao Painel
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
