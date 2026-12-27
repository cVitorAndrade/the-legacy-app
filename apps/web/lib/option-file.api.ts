import { decodePes6GrowthType } from "@repo/contracts";
import { api } from "./api";
import type {
  DefaultOptCatalogServerResult,
  OptCatalogClubDto,
  OptCatalogPlayerDto,
  OptCatalogPlayerWireDto,
  OptionFileCatalogResponse,
  OptionFileCatalogWireResponse,
} from "../types/option-file";

export type {
  DefaultOptCatalogServerResult,
  OptCatalogClubDto,
  OptCatalogClubWireDto,
  OptCatalogPlayerDto,
  OptCatalogPlayerWireDto,
  OptParseWarningDto,
  OptPlatform,
  OptSnapshotSummary,
  OptionFileCatalogResponse,
  OptionFileCatalogWireResponse,
} from "../types/option-file";

export const DEFAULT_SERVER_OPT_TIMEOUT_MS = 10_000;

export const EMPTY_OPT_CATALOG: OptionFileCatalogResponse = {
  snapshot: null,
  clubs: [],
  players: [],
};

function getServerApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333").replace(
    /\/+$/,
    "",
  );
}

// Regra: A03-18 — normaliza originalClubName nullable para exibição no frontend sem gerar texto pt-BR na API
export function normalizeOptionFileCatalog(
  raw: OptionFileCatalogWireResponse,
): OptionFileCatalogResponse {
  const clubs: OptCatalogClubDto[] = raw.clubs.map((club) => ({
    ...club,
  }));

  const players: OptCatalogPlayerDto[] = raw.players.map((player) => {
    const legacyOriginalClub = (
      player as OptCatalogPlayerWireDto & { originalClub?: string }
    ).originalClub;
    const originalClubName =
      player.originalClubName !== undefined
        ? player.originalClubName
        : legacyOriginalClub && legacyOriginalClub !== "Sem Clube"
          ? legacyOriginalClub
          : null;

    return {
      ...player,
      originalClubName,
      originalClub: originalClubName ?? "Sem Clube",
      growthCurve:
        player.growthCurve ?? decodePes6GrowthType(player.growthType),
    };
  });

  return {
    snapshot: raw.snapshot,
    clubs,
    players,
    ...(raw.cacheHit !== undefined ? { cacheHit: raw.cacheHit } : {}),
  };
}

/**
 * Busca o catálogo padrão do lado do servidor com timeout explícito e erro discriminado
 * (nunca disfarça falha de rede/5xx como catálogo vazio — A03-09).
 */
export async function fetchDefaultOptCatalogServer(options?: {
  accessToken?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<DefaultOptCatalogServerResult> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_SERVER_OPT_TIMEOUT_MS;

  try {
    const headers: Record<string, string> = {};
    if (options?.accessToken) {
      headers.Authorization = `Bearer ${options.accessToken}`;
    }

    const response = await fetchFn(
      `${getServerApiBaseUrl()}/option-file/catalog`,
      {
        cache: "no-store",
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      },
    );

    if (!response.ok) {
      let errorCode = `HTTP_${response.status}`;
      try {
        const body = (await response.json()) as { code?: unknown };
        if (typeof body?.code === "string" && body.code.trim().length > 0) {
          errorCode = body.code.trim();
        }
      } catch {
        // Ignora corpo não JSON
      }

      return {
        ok: false,
        errorCode,
        statusCode: response.status,
        message:
          response.status === 401
            ? "Autenticação necessária para carregar o catálogo do Option File."
            : "Não foi possível carregar o catálogo padrão do servidor no momento.",
      };
    }

    const raw = (await response.json()) as OptionFileCatalogWireResponse;
    if (!raw || !Array.isArray(raw.clubs) || !Array.isArray(raw.players)) {
      return {
        ok: false,
        errorCode: "INVALID_CATALOG_PAYLOAD",
        message: "Resposta inválida recebida ao consultar o catálogo padrão.",
      };
    }

    return {
      ok: true,
      data: normalizeOptionFileCatalog(raw),
    };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      ok: false,
      errorCode: isTimeout ? "OPT_CATALOG_TIMEOUT" : "NETWORK_ERROR",
      message: isTimeout
        ? "Tempo limite excedido ao consultar o catálogo padrão no servidor."
        : "Falha de conexão com a API ao carregar o catálogo padrão.",
    };
  }
}

export async function getDefaultOptCatalogClient(
  signal?: AbortSignal,
): Promise<OptionFileCatalogResponse> {
  const { data } = await api.get<OptionFileCatalogWireResponse>(
    "/option-file/catalog",
    { signal },
  );
  return normalizeOptionFileCatalog(data);
}

export async function getOptSnapshotClient(
  snapshotId: string,
  signal?: AbortSignal,
): Promise<OptionFileCatalogResponse> {
  const { data } = await api.get<OptionFileCatalogWireResponse>(
    `/option-file/snapshots/${encodeURIComponent(snapshotId)}`,
    { signal },
  );
  return normalizeOptionFileCatalog(data);
}

export interface ParseOptFileClientOptions {
  onUploadProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

// Regra: A03-09 — sem header "Content-Type" manual em FormData (preserva boundary) e com suporte a AbortSignal
export async function parseOptFileClient(
  file: File,
  options?:
    | ParseOptFileClientOptions
    | ((percent: number) => void),
): Promise<OptionFileCatalogResponse> {
  const resolvedOptions: ParseOptFileClientOptions =
    typeof options === "function"
      ? { onUploadProgress: options }
      : (options ?? {});

  const formData = new FormData();
  formData.append("file", file);

  const { data } = await api.post<OptionFileCatalogWireResponse>(
    "/option-file/parse",
    formData,
    {
      timeout: 30_000,
      signal: resolvedOptions.signal,
      onUploadProgress: (progressEvent) => {
        if (!resolvedOptions.onUploadProgress) return;
        const total = progressEvent.total ?? file.size;
        if (total > 0) {
          resolvedOptions.onUploadProgress(
            Math.min(95, Math.round((progressEvent.loaded / total) * 100)),
          );
        }
      },
    },
  );
  resolvedOptions.onUploadProgress?.(100);
  return normalizeOptionFileCatalog(data);
}
