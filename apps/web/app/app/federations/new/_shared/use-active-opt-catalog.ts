"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  const hasAccessToken = useAuthStore((state) => Boolean(state.accessToken));

  const [catalog, setCatalogState] =
    useState<OptionFileCatalogResponse>(initialCatalog);
  const [isLoadingSnapshot, setIsLoadingSnapshot] = useState(false);
  const [isSnapshotSettled, setIsSnapshotSettled] = useState(false);
  const [snapshotLoadError, setSnapshotLoadError] = useState<string | null>(
    null,
  );

  const requestSeqRef = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const loadedSnapshotIdRef = useRef<string | null>(
    initialCatalog.snapshot?.id ?? null,
  );

  const setCatalog = useCallback((nextCatalog: OptionFileCatalogResponse) => {
    requestSeqRef.current += 1;
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    loadedSnapshotIdRef.current = nextCatalog.snapshot?.id ?? null;
    setCatalogState(nextCatalog);
    setSnapshotLoadError(null);
    setIsLoadingSnapshot(false);
    setIsSnapshotSettled(true);
  }, []);

  useEffect(() => {
    const persistedSnapshotId = readPersistedOptSnapshotId();

    if (
      !persistedSnapshotId ||
      persistedSnapshotId === loadedSnapshotIdRef.current
    ) {
      setIsLoadingSnapshot(false);
      setIsSnapshotSettled(true);
      return;
    }

    if (!isAuthHydrated) {
      setIsLoadingSnapshot(true);
      setIsSnapshotSettled(false);
      return;
    }

    if (!hasAccessToken) {
      setIsLoadingSnapshot(false);
      setIsSnapshotSettled(true);
      setSnapshotLoadError(
        "Sua sessão expirou ao carregar o Option File salvo. Faça login novamente ou importe o arquivo .opt no Passo 01.",
      );
      return;
    }

    const seq = ++requestSeqRef.current;
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    let cancelled = false;
    setIsLoadingSnapshot(true);
    setIsSnapshotSettled(false);
    setSnapshotLoadError(null);

    void getOptSnapshotClient(persistedSnapshotId, controller.signal)
      .then((loaded) => {
        if (cancelled || requestSeqRef.current !== seq) return;
        loadedSnapshotIdRef.current = loaded.snapshot?.id ?? null;
        setCatalogState(loaded);
        setSnapshotLoadError(null);
      })
      .catch(() => {
        if (cancelled || requestSeqRef.current !== seq) return;
        setSnapshotLoadError(
          "Não foi possível carregar o Option File customizado desta sessão. Volte ao Passo 01 e reimporte o arquivo .opt antes de publicar.",
        );
      })
      .finally(() => {
        if (cancelled || requestSeqRef.current !== seq) return;
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null;
        }
        setIsLoadingSnapshot(false);
        setIsSnapshotSettled(true);
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
    };
  }, [initialCatalog.snapshot?.id, isAuthHydrated, hasAccessToken]);

  return {
    catalog,
    setCatalog,
    isLoadingSnapshot,
    isSnapshotSettled,
    snapshotLoadError,
  };
}
