import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  isGuestOnlyRoute,
  isProtectedRoute,
  sanitizeRedirectPath,
} from "./lib/auth-redirect";

function hasRefreshTokenCookie(req: NextRequest): boolean {
  const value = req.cookies.get("refresh_token")?.value;
  return typeof value === "string" && value.trim().length > 0;
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = hasRefreshTokenCookie(req);

  const isProtected = isProtectedRoute(pathname);
  const isGuestOnly = isGuestOnlyRoute(pathname);

  if (isProtected && !hasSession) {
    const redirectTarget = sanitizeRedirectPath(`${pathname}${search}`);
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("redirect", redirectTarget);
    return NextResponse.redirect(url);
  }

  if (isGuestOnly && hasSession) {
    const destination = sanitizeRedirectPath(
      req.nextUrl.searchParams.get("redirect"),
    );
    return NextResponse.redirect(new URL(destination, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api).*)"],
};
