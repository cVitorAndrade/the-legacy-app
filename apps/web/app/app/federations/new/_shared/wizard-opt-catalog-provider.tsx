"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import axios from "axios";
import {
  EMPTY_OPT_CATALOG,
  getDefaultOptCatalogClient,
  getOptSnapshotClient,
  type OptionFileCatalogResponse,
} from "../../../../../lib/option-file.api";
import { useAuthStore } from "../../../../../store/auth.store";
import { WIZARD_STORAGE_KEYS } from "./wizard-steps";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface WizardOptCatalogState {
  catalog: OptionFileCatalogResponse;
  defaultCatalog: OptionFileCatalogResponse;
  setCatalog: (nextCatalog: OptionFileCatalogResponse) => void;
  resetToDefault: () => Promise<OptionFileCatalogResponse | null>;
  retry: () => void;
  isLoadingSnapshot: boolean;
  isSnapshotSettled: boolean;
  /** Erro bloqueante real (catálogo indisponível). */
  snapshotLoadError: string | null;
  snapshotErrorCode: string | null;
  /** Aviso informativo não-bloqueante (ex.: snapshot customizado expirou e base padrão foi restaurada). */
  snapshotFallbackNotice: string | null;
}

const WizardOptCatalogContext = createContext<WizardOptCatalogState | null>(
  null,
);

export function clearPersistedOptSnapshotId(): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step1Setup);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return;
    const next = {
      ...(parsed as Record<string, unknown>),
      optSnapshotId: null,
      optStatus: "idle",
      optFileName: null,
    };
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify(next),
    );
  } catch {
    // Ignora indisponibilidade de sessionStorage
  }
}

export function readPersistedOptSnapshotId(): string | null {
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
      const candidate = parsed.optSnapshotId.trim();
      // Aviso #3: descarta valores corrompidos/não-UUID antes de consultar a API
      if (!UUID_REGEX.test(candidate)) {
        clearPersistedOptSnapshotId();
        return null;
      }
      return candidate;
    }
  } catch {
    // Ignora storage indisponível ou JSON inválido
  }
  return null;
}

export function extractOptCatalogError(error: unknown): {
  code: string;
  status?: number;
  message: string;
} {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data as { code?: unknown } | undefined;
    const code =
      typeof data?.code === "string" && data.code.trim().length > 0
        ? data.code.trim()
        : status === 401
          ? "UNAUTHENTICATED"
          : status === 404
            ? "OPTION_FILE_SNAPSHOT_NOT_FOUND"
            : status === 429
              ? "RATE_LIMIT_EXCEEDED"
              : error.code === "ECONNABORTED"
                ? "OPT_CATALOG_TIMEOUT"
                : "OPT_CATALOG_LOAD_ERROR";

    switch (code) {
      case "OPTION_FILE_SNAPSHOT_NOT_FOUND":
      case "OPT_SNAPSHOT_NOT_FOUND":
      case "VALIDATION_ERROR":
        return {
          code,
          status,
          message:
            "O Option File salvo anteriormente não está mais disponível. O catálogo padrão foi restaurado.",
        };
      case "UNAUTHENTICATED":
        return {
          code,
          status,
          message:
            "Sua sessão expirou ao carregar o catálogo do Option File. Faça login novamente para continuar.",
        };
      case "RATE_LIMIT_EXCEEDED":
        return {
          code,
          status,
          message:
            "Muitas solicitações ao catálogo do Option File. Aguarde alguns segundos e tente novamente.",
        };
      case "OPT_CATALOG_TIMEOUT":
        return {
          code,
          status,
          message:
            "Tempo limite excedido ao carregar o catálogo do Option File. Tente novamente.",
        };
      default:
        return {
          code,
          status,
          message:
            "Não foi possível carregar o catálogo do Option File no servidor. Verifique sua conexão e tente novamente.",
        };
    }
  }

  return {
    code: "OPT_CATALOG_LOAD_ERROR",
    message:
      "Não foi possível carregar o catálogo do Option File no servidor. Verifique sua conexão e tente novamente.",
  };
}

function isRecoverableMissingSnapshot(mapped: {
  code: string;
  status?: number;
}): boolean {
  return (
    mapped.status === 404 ||
    mapped.code === "OPTION_FILE_SNAPSHOT_NOT_FOUND" ||
    mapped.code === "OPT_SNAPSHOT_NOT_FOUND" ||
    (mapped.status === 400 && mapped.code === "VALIDATION_ERROR")
  );
}

export function useOptCatalogLoader(
  initialCatalog: OptionFileCatalogResponse = EMPTY_OPT_CATALOG,
  options?: { enabled?: boolean },
): WizardOptCatalogState {
  const enabled = options?.enabled ?? true;
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);
  const hasAccessToken = useAuthStore((state) => Boolean(state.accessToken));

  const [catalog, setCatalogState] =
    useState<OptionFileCatalogResponse>(initialCatalog);
  const [defaultCatalog, setDefaultCatalog] =
    useState<OptionFileCatalogResponse>(initialCatalog);
  const [isLoadingSnapshot, setIsLoadingSnapshot] = useState(
    enabled && !initialCatalog.snapshot,
  );
  const [isSnapshotSettled, setIsSnapshotSettled] = useState(
    !enabled || Boolean(initialCatalog.snapshot),
  );
  const [snapshotLoadError, setSnapshotLoadError] = useState<string | null>(
    null,
  );
  const [snapshotErrorCode, setSnapshotErrorCode] = useState<string | null>(
    null,
  );
  const [snapshotFallbackNotice, setSnapshotFallbackNotice] = useState<
    string | null
  >(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const requestSeqRef = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const loadedSnapshotIdRef = useRef<string | null>(
    initialCatalog.snapshot?.id ?? null,
  );
  const hasLoadedDefaultRef = useRef<boolean>(Boolean(initialCatalog.snapshot));
  const defaultCatalogRef = useRef<OptionFileCatalogResponse>(initialCatalog);
  const catalogRef = useRef<OptionFileCatalogResponse>(initialCatalog);

  useEffect(() => {
    defaultCatalogRef.current = defaultCatalog;
  }, [defaultCatalog]);

  useEffect(() => {
    catalogRef.current = catalog;
  }, [catalog]);

  const setCatalog = useCallback((nextCatalog: OptionFileCatalogResponse) => {
    requestSeqRef.current += 1;
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    loadedSnapshotIdRef.current = nextCatalog.snapshot?.id ?? null;
    catalogRef.current = nextCatalog;
    setCatalogState(nextCatalog);
    setSnapshotLoadError(null);
    setSnapshotErrorCode(null);
    setSnapshotFallbackNotice(null);
    setIsLoadingSnapshot(false);
    setIsSnapshotSettled(true);
  }, []);

  // Aviso #1: busca o catálogo padrão sob demanda quando a sessão recarregou direto com um OPT customizado
  const resetToDefault =
    useCallback(async (): Promise<OptionFileCatalogResponse | null> => {
      if (hasLoadedDefaultRef.current && defaultCatalogRef.current.snapshot) {
        setCatalog(defaultCatalogRef.current);
        return defaultCatalogRef.current;
      }

      const seq = ++requestSeqRef.current;
      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      setIsLoadingSnapshot(true);
      setSnapshotLoadError(null);
      setSnapshotErrorCode(null);
      setSnapshotFallbackNotice(null);

      try {
        const loadedDefault = await getDefaultOptCatalogClient(
          controller.signal,
        );
        if (requestSeqRef.current !== seq) {
          return null;
        }
        hasLoadedDefaultRef.current = true;
        defaultCatalogRef.current = loadedDefault;
        loadedSnapshotIdRef.current = loadedDefault.snapshot?.id ?? null;
        catalogRef.current = loadedDefault;
        setDefaultCatalog(loadedDefault);
        setCatalogState(loadedDefault);
        return loadedDefault;
      } catch (error) {
        if (requestSeqRef.current !== seq || axios.isCancel(error)) {
          return null;
        }
        const mapped = extractOptCatalogError(error);
        setSnapshotErrorCode(mapped.code);
        setSnapshotLoadError(mapped.message);
        return null;
      } finally {
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null;
        }
        if (requestSeqRef.current === seq) {
          setIsLoadingSnapshot(false);
          setIsSnapshotSettled(true);
        }
      }
    }, [setCatalog]);

  const retry = useCallback(() => {
    hasLoadedDefaultRef.current = false;
    loadedSnapshotIdRef.current = null;
    setSnapshotLoadError(null);
    setSnapshotErrorCode(null);
    setSnapshotFallbackNotice(null);
    setRetryNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const persistedSnapshotId = readPersistedOptSnapshotId();

    const needsPersistedLoad =
      Boolean(persistedSnapshotId) &&
      persistedSnapshotId !== loadedSnapshotIdRef.current;
    const needsDefaultLoad =
      !persistedSnapshotId && !hasLoadedDefaultRef.current;

    if (!needsPersistedLoad && !needsDefaultLoad) {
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
      setSnapshotErrorCode("UNAUTHENTICATED");
      setSnapshotLoadError(
        "Sua sessão expirou ao carregar o catálogo do Option File. Faça login novamente para continuar.",
      );
      setSnapshotFallbackNotice(null);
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
    setSnapshotErrorCode(null);
    setSnapshotFallbackNotice(null);

    const runLoad = async () => {
      if (persistedSnapshotId) {
        try {
          const loaded = await getOptSnapshotClient(
            persistedSnapshotId,
            controller.signal,
          );
          if (cancelled || requestSeqRef.current !== seq) return;
          loadedSnapshotIdRef.current = loaded.snapshot?.id ?? null;
          catalogRef.current = loaded;
          setCatalogState(loaded);
          if (loaded.snapshot?.isDefaultTemplate) {
            hasLoadedDefaultRef.current = true;
            defaultCatalogRef.current = loaded;
            setDefaultCatalog(loaded);
          }
          return;
        } catch (error) {
          if (cancelled || requestSeqRef.current !== seq) return;
          const mapped = extractOptCatalogError(error);

          // Regra: A03-09 (Crítico #1 + Aviso #3) — em 404/UUID inválido, limpa storage e tenta base padrão:
          // se fallback suceder, limpa snapshotLoadError (sem travar Deploy) e emite snapshotFallbackNotice;
          // se fallback falhar, propaga o erro real do fallback em snapshotLoadError.
          if (isRecoverableMissingSnapshot(mapped)) {
            clearPersistedOptSnapshotId();

            try {
              const fallbackDefault = await getDefaultOptCatalogClient(
                controller.signal,
              );
              if (cancelled || requestSeqRef.current !== seq) return;
              hasLoadedDefaultRef.current = true;
              defaultCatalogRef.current = fallbackDefault;
              loadedSnapshotIdRef.current =
                fallbackDefault.snapshot?.id ?? null;
              catalogRef.current = fallbackDefault;
              setDefaultCatalog(fallbackDefault);
              setCatalogState(fallbackDefault);
              setSnapshotLoadError(null);
              setSnapshotErrorCode(null);
              setSnapshotFallbackNotice(mapped.message);
            } catch (fallbackError) {
              if (cancelled || requestSeqRef.current !== seq) return;
              const fallbackMapped = extractOptCatalogError(fallbackError);
              setSnapshotFallbackNotice(null);
              setSnapshotErrorCode(fallbackMapped.code);
              setSnapshotLoadError(fallbackMapped.message);
            }
            return;
          }

          setSnapshotFallbackNotice(null);
          setSnapshotErrorCode(mapped.code);
          setSnapshotLoadError(mapped.message);
          return;
        }
      }

      try {
        const defaultLoaded = await getDefaultOptCatalogClient(
          controller.signal,
        );
        if (cancelled || requestSeqRef.current !== seq) return;
        hasLoadedDefaultRef.current = true;
        defaultCatalogRef.current = defaultLoaded;
        loadedSnapshotIdRef.current = defaultLoaded.snapshot?.id ?? null;
        catalogRef.current = defaultLoaded;
        setDefaultCatalog(defaultLoaded);
        setCatalogState(defaultLoaded);
      } catch (error) {
        if (cancelled || requestSeqRef.current !== seq) return;
        const mapped = extractOptCatalogError(error);
        setSnapshotFallbackNotice(null);
        setSnapshotErrorCode(mapped.code);
        setSnapshotLoadError(mapped.message);
      }
    };

    void runLoad().finally(() => {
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
  }, [enabled, isAuthHydrated, hasAccessToken, retryNonce]);

  return useMemo(
    () => ({
      catalog,
      defaultCatalog,
      setCatalog,
      resetToDefault,
      retry,
      isLoadingSnapshot,
      isSnapshotSettled,
      snapshotLoadError,
      snapshotErrorCode,
      snapshotFallbackNotice,
    }),
    [
      catalog,
      defaultCatalog,
      setCatalog,
      resetToDefault,
      retry,
      isLoadingSnapshot,
      isSnapshotSettled,
      snapshotLoadError,
      snapshotErrorCode,
      snapshotFallbackNotice,
    ],
  );
}

interface WizardOptCatalogProviderProps {
  initialCatalog?: OptionFileCatalogResponse;
  children: ReactNode;
}

/**
 * Carrega o catálogo OPT uma única vez no layout do Wizard (`/app/federations/new/*`),
 * evitando descargas redundantes de ~5.183 atletas a cada transição de passo (`A03-12`).
 */
export function WizardOptCatalogProvider({
  initialCatalog = EMPTY_OPT_CATALOG,
  children,
}: WizardOptCatalogProviderProps) {
  const value = useOptCatalogLoader(initialCatalog);
  return (
    <WizardOptCatalogContext.Provider value={value}>
      {children}
    </WizardOptCatalogContext.Provider>
  );
}

export function useWizardOptCatalogContext(): WizardOptCatalogState | null {
  return useContext(WizardOptCatalogContext);
}
