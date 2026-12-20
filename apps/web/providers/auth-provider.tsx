"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { refreshAccessTokenSingleFlight } from "../lib/api";
import { useAuthStore } from "../store/auth.store";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const setLoading = useAuthStore((s) => s.setLoading);
  const setHydrated = useAuthStore((s) => s.setHydrated);
  const hydrated = useRef(false);

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;

    const hydrate = async () => {
      try {
        await refreshAccessTokenSingleFlight({
          emitSessionExpiredOnFailure: false,
        });
      } catch {
        // Sem sessão ativa ou sem rede na carga inicial — estado permanece limpo sem redirecionar rotas públicas
        if (!useAuthStore.getState().accessToken) {
          clearAuth();
        }
      } finally {
        setLoading(false);
        setHydrated(true);
      }
    };

    void hydrate();
  }, [clearAuth, setHydrated, setLoading]);

  useEffect(() => {
    const handleExpired = () => {
      clearAuth();
      router.push("/login");
    };

    window.addEventListener("auth:session-expired", handleExpired);
    return () =>
      window.removeEventListener("auth:session-expired", handleExpired);
  }, [router, clearAuth]);

  return <>{children}</>;
}
