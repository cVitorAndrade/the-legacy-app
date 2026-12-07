"use client";

import { useEffect, useState } from "react";
import {
  getOptSnapshotClient,
  type OptionFileCatalogResponse,
} from "../../../../../lib/option-file.api";
import { useAuthStore } from "../../../../../store/auth.store";
import { WIZARD_STORAGE_KEYS } from "./wizard-steps";

function readPersistedOptSnapshotId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step1Setup);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "optSnapshotId" in parsed &&
      typeof parsed.optSnapshotId === "string" &&
      parsed.optSnapshotId.trim().length > 0
    ) {
      return parsed.optSnapshotId.trim();
    }
  } catch {
    // Ignora storage indisponível ou JSON inválido
  }
  return null;
}

export function useActiveOptCatalog(initialCatalog: OptionFileCatalogResponse) {
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const [catalog, setCatalog] =
    useState<OptionFileCatalogResponse>(initialCatalog);
  const [isLoadingSnapshot, setIsLoadingSnapshot] = useState(false);

  useEffect(() => {
    if (!isAuthHydrated || !accessToken) return;

    const persistedSnapshotId = readPersistedOptSnapshotId();
    if (!persistedSnapshotId) return;
    if (persistedSnapshotId === initialCatalog.snapshot?.id) return;

    let cancelled = false;
    setIsLoadingSnapshot(true);

    void getOptSnapshotClient(persistedSnapshotId)
      .then((loaded) => {
        if (!cancelled) {
          setCatalog(loaded);
        }
      })
      .catch(() => {
        // Mantém o catálogo padrão se o snapshot salvo não existir mais
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingSnapshot(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialCatalog.snapshot?.id, isAuthHydrated, accessToken]);

  return {
    catalog,
    setCatalog,
    isLoadingSnapshot,
  };
}
