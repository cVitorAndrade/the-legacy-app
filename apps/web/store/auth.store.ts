import { create } from "zustand";
import { jwtDecode } from "jwt-decode";

export type AuthUserRole = "USER" | "ADMIN";

interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  username: string;
  role?: AuthUserRole;
  exp: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  username: string;
  role: AuthUserRole;
}

function normalizeAuthUserRole(role: unknown): AuthUserRole {
  return role === "ADMIN" ? "ADMIN" : "USER";
}

interface AuthStore {
  accessToken: string | null;
  user: AuthUser | null;
  authEpoch: number;
  isLoading: boolean;
  isHydrated: boolean;

  setAuth: (accessToken: string, user: AuthUser) => void;
  setAccessToken: (accessToken: string, expectedEpoch?: number) => boolean;
  setLoading: (v: boolean) => void;
  setHydrated: (v: boolean) => void;
  clearAuth: () => void;

  isAuthenticated: (nowMs?: number) => boolean;
  isTokenExpired: (nowMs?: number) => boolean;
}

export const useAuthStore = create<AuthStore>()((set, get) => ({
  accessToken: null,
  user: null,
  authEpoch: 0,
  isLoading: true,
  isHydrated: false,

  setAuth: (accessToken, user) =>
    set((state) => ({
      accessToken,
      user: {
        ...user,
        role: normalizeAuthUserRole(user.role),
      },
      authEpoch: state.authEpoch + 1,
    })),

  setAccessToken: (accessToken, expectedEpoch) => {
    if (expectedEpoch !== undefined && get().authEpoch !== expectedEpoch) {
      return false;
    }

    try {
      const payload = jwtDecode<JwtPayload>(accessToken);
      set({
        accessToken,
        user: {
          id: payload.sub,
          email: payload.email,
          name: payload.name,
          username: payload.username,
          role: normalizeAuthUserRole(payload.role),
        },
      });
    } catch {
      set({ accessToken, user: null });
    }

    return true;
  },

  setLoading: (isLoading) => set({ isLoading }),
  setHydrated: (isHydrated) => set({ isHydrated }),

  clearAuth: () =>
    set((state) => ({
      accessToken: null,
      user: null,
      authEpoch: state.authEpoch + 1,
    })),

  isAuthenticated: (nowMs = Date.now()) => {
    const { accessToken } = get();
    if (!accessToken) return false;
    try {
      const { exp } = jwtDecode<JwtPayload>(accessToken);
      if (typeof exp !== "number" || !Number.isFinite(exp)) return false;
      return exp * 1000 > nowMs;
    } catch {
      return false;
    }
  },

  isTokenExpired: (nowMs = Date.now()) => {
    const { accessToken } = get();
    if (!accessToken) return true;
    try {
      const { exp } = jwtDecode<JwtPayload>(accessToken);
      if (typeof exp !== "number" || !Number.isFinite(exp)) return true;
      return exp * 1000 <= nowMs;
    } catch {
      return true;
    }
  },
}));
