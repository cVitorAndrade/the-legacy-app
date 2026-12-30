"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { saveActiveFederationId } from "../app/app/federations/_shared/user-memberships-store";
import { authApi } from "../lib/auth.api";
import { buildAuthPageHref, sanitizeRedirectPath } from "../lib/auth-redirect";
import { useAuthStore } from "../store/auth.store";

export { buildAuthPageHref, sanitizeRedirectPath };

export function useLogout() {
  const router = useRouter();
  const clearAuth = useAuthStore((s) => s.clearAuth);

  async function logout() {
    // Regra: A01-16, A02-13 — limpa sessão e federação ativa sincronamente antes de desmontar AppLayout
    saveActiveFederationId(null);
    clearAuth();
    try {
      await authApi.logout();
    } catch {
      // Sessão local já foi limpa mesmo em falha de rede no logout
    }
    router.replace("/login");
    router.refresh();
  }

  return { logout };
}

export function useAuthActions() {
  const router = useRouter();
  const params = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const { logout } = useLogout();

  const rawRedirect = params.get("redirect");

  function redirectAfterAuth() {
    const destination = sanitizeRedirectPath(params.get("redirect"));
    router.replace(destination);
    router.refresh();
  }

  async function login({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) {
    const data = await authApi.login({ email, password });
    setAuth(data.accessToken, data.user);
    redirectAfterAuth();
  }

  async function register({
    name,
    email,
    password,
    username,
  }: {
    name: string;
    username: string;
    email: string;
    password: string;
  }) {
    const data = await authApi.register({ name, username, email, password });
    setAuth(data.accessToken, data.user);
    redirectAfterAuth();
  }

  return { login, register, logout, rawRedirect };
}
