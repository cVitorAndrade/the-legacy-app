import axios from "axios";
import type { AuthUserRole } from "../store/auth.store";

export const AUTH_REQUEST_TIMEOUT_MS = 10_000;

export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    username: string;
    role: AuthUserRole;
  };
}

export const authBase = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  timeout: AUTH_REQUEST_TIMEOUT_MS,
});

export const authApi = {
  register: (data: {
    name: string;
    username: string;
    email: string;
    password: string;
  }) => authBase.post<AuthResponse>("/auth/register", data).then((r) => r.data),

  login: (data: { email: string; password: string }) =>
    authBase.post<AuthResponse>("/auth/login", data).then((r) => r.data),

  logout: () => authBase.post("/auth/logout").then((r) => r.data),
};
