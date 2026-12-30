"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { saveActiveFederationId } from "../app/app/federations/_shared/user-memberships-store";
import {
  isStaleAuthRefreshError,
  refreshAccessTokenSingleFlight,
} from "../lib/api";
import {
  buildAuthPageHref,
  isGuestOnlyRoute,
  isProtectedRoute,
  shouldHydrateAuthOnRoute,
} from "../lib/auth-redirect";
import { useAuthStore } from "../store/auth.store";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const setLoading = useAuthStore((s) => s.setLoading);
  const setHydrated = useAuthStore((s) => s.setHydrated);

  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const handleExpired = () => {
      // Regra: A02-13 — limpa federação ativa no sessionStorage sincronamente antes do redirecionamento
      saveActiveFederationId(null);
      clearAuth();

      const currentPathname = pathnameRef.current;
      if (isGuestOnlyRoute(currentPathname)) {
        return;
      }

      const currentSearch =
        typeof window !== "undefined" ? window.location.search : "";
      const redirectTarget = isProtectedRoute(currentPathname)
        ? `${currentPathname}${currentSearch}`
        : null;

      router.replace(buildAuthPageHref("/login", redirectTarget));
      router.refresh();
    };

    window.addEventListener("auth:session-expired", handleExpired);
    return () =>
      window.removeEventListener("auth:session-expired", handleExpired);
  }, [router, clearAuth]);

  useEffect(() => {
    if (isGuestOnlyRoute(pathname) || !shouldHydrateAuthOnRoute(pathname)) {
      setLoading(false);
      setHydrated(true);
      return;
    }

    if (useAuthStore.getState().accessToken) {
      setLoading(false);
      setHydrated(true);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setHydrated(false);

    const hydrate = async () => {
      try {
        // Regra: IDN-SES-01 / IDN-SES-02 (A01-01) — single-flight deduplica
        // remounts do React StrictMode e navegações concorrentes sem deadlock.
        // Em rota protegida (/app/**), erro terminal 401/403 (após cookie limpo
        // pelo backend) dispara clearAuth() + auth:session-expired → /login.
        await refreshAccessTokenSingleFlight({
          emitSessionExpiredOnFailure: true,
        });
      } catch (error) {
        if (isStaleAuthRefreshError(error)) {
          return;
        }
        // Quedas de rede/5xx preservam o estado local sem expulsar o usuário;
        // 401/403 já disparou clearAuth() + auth:session-expired dentro do single-flight.
      } finally {
        if (!cancelled) {
          setLoading(false);
          setHydrated(true);
        }
      }
    };

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, [pathname, setHydrated, setLoading]);

  return <>{children}</>;
}
