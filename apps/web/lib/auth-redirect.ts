const DEFAULT_REDIRECT_PATH = "/app";
const GUEST_ONLY_PREFIXES = ["/login", "/signup"] as const;
const DUMMY_ORIGIN = "https://thelegacy.local";

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function matchesRouteSegment(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isGuestOnlyRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return GUEST_ONLY_PREFIXES.some((prefix) =>
    matchesRouteSegment(pathname, prefix),
  );
}

export function isProtectedRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    matchesRouteSegment(pathname, "/app") ||
    matchesRouteSegment(pathname, "/f")
  );
}

export function shouldHydrateAuthOnRoute(
  pathname: string | null | undefined,
): boolean {
  return isProtectedRoute(pathname);
}

/**
 * Sanitiza destinos de redirecionamento pós-autenticação (`?redirect=`),
 * aceitando exclusivamente rotas internas relativas seguras e bloqueando
 * Open Redirect (`https://...`, `//...`, `/.//...`, `/app/..//...`, `\...`,
 * caracteres de controle) e loops para rotas guest-only (`/login`, `/signup`).
 */
export function sanitizeRedirectPath(
  rawRedirect: string | null | undefined,
  fallback = DEFAULT_REDIRECT_PATH,
): string {
  if (typeof rawRedirect !== "string") {
    return fallback;
  }

  const trimmed = rawRedirect.trim();
  if (
    trimmed.length === 0 ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    hasControlCharacter(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, DUMMY_ORIGIN);
    if (
      parsed.origin !== DUMMY_ORIGIN ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return fallback;
    }

    const normalizedPathname = parsed.pathname.toLowerCase();
    if (isGuestOnlyRoute(normalizedPathname)) {
      return fallback;
    }

    const candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    const reparsed = new URL(candidate, DUMMY_ORIGIN);
    if (
      reparsed.origin !== DUMMY_ORIGIN ||
      reparsed.pathname.startsWith("//")
    ) {
      return fallback;
    }

    return candidate;
  } catch {
    return fallback;
  }
}

/**
 * Constrói o link entre `/login` e `/signup` preservando `?redirect=` apenas
 * quando o destino original é uma rota interna relativa válida.
 */
export function buildAuthPageHref(
  targetPath: "/login" | "/signup",
  rawRedirect: string | null | undefined,
): string {
  if (typeof rawRedirect !== "string" || rawRedirect.trim().length === 0) {
    return targetPath;
  }

  const sentinel = "__INVALID_REDIRECT__";
  const sanitized = sanitizeRedirectPath(rawRedirect, sentinel);
  if (sanitized === sentinel) {
    return targetPath;
  }

  const params = new URLSearchParams({ redirect: sanitized });
  return `${targetPath}?${params.toString()}`;
}
