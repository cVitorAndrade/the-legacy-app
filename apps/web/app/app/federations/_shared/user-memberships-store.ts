import {
  ACTIVE_FEDERATION_STORAGE_KEY,
  USER_MEMBERSHIPS_UPDATED_EVENT,
} from "./user-memberships";

export function loadActiveFederationId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_FEDERATION_STORAGE_KEY);
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function saveActiveFederationId(federationId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!federationId) {
      window.sessionStorage.removeItem(ACTIVE_FEDERATION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(
        ACTIVE_FEDERATION_STORAGE_KEY,
        federationId,
      );
    }
  } catch {
    // Ignora falha de quota em storage privado
  }
}

export function notifyUserMembershipsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(USER_MEMBERSHIPS_UPDATED_EVENT));
}
