import { api } from "./api";
import type { FederationClub } from "../app/app/federations/new/setup/_components/draft-setup-types";
import type { Player as TablePlayer } from "../app/app/federations/new/setup/_components/player-selection-table/columns";

export interface OptSnapshotSummary {
  id: string;
  name: string;
  fileName: string;
  platform: "pc_raw" | "ps2_psu" | "ps2_xps" | "ps2_max";
  sha256: string;
  isOfficialTemplate: boolean;
  isDefaultTemplate: boolean;
  clubsCount: number;
  playersCount: number;
  warnings: Array<{ code: string; message: string }>;
  createdAt: string;
}

export interface OptCatalogClubDto extends FederationClub {
  optClubIndex: number;
  primaryColorHex: string;
  secondaryColorHex: string;
}

export interface OptCatalogPlayerDto extends TablePlayer {
  optPlayerId: number;
  originalClubIndex: number | null;
  playablePositions: string[];
  age: number;
  attributes8: {
    condition: number;
    consistency: number;
    weakFootFrequency: number;
    weakFootAccuracy: number;
  };
}

export interface OptionFileCatalogResponse {
  snapshot: OptSnapshotSummary | null;
  clubs: OptCatalogClubDto[];
  players: OptCatalogPlayerDto[];
  cacheHit?: boolean;
}

export const EMPTY_OPT_CATALOG: OptionFileCatalogResponse = {
  snapshot: null,
  clubs: [],
  players: [],
};

function getServerApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333";
}

export async function fetchDefaultOptCatalogServer(): Promise<OptionFileCatalogResponse> {
  try {
    const response = await fetch(`${getServerApiBaseUrl()}/option-file/catalog`, {
      cache: "no-store",
    });
    if (!response.ok) {
      return EMPTY_OPT_CATALOG;
    }
    const data = (await response.json()) as OptionFileCatalogResponse;
    if (!data || !Array.isArray(data.clubs) || !Array.isArray(data.players)) {
      return EMPTY_OPT_CATALOG;
    }
    return data;
  } catch {
    return EMPTY_OPT_CATALOG;
  }
}

export async function getOptSnapshotClient(
  snapshotId: string,
  signal?: AbortSignal,
): Promise<OptionFileCatalogResponse> {
  const { data } = await api.get<OptionFileCatalogResponse>(
    `/option-file/snapshots/${encodeURIComponent(snapshotId)}`,
    { signal },
  );
  return data;
}

export async function parseOptFileClient(
  file: File,
  onUploadProgress?: (percent: number) => void,
): Promise<OptionFileCatalogResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await api.post<OptionFileCatalogResponse>(
    "/option-file/parse",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 30_000,
      onUploadProgress: (progressEvent) => {
        if (!onUploadProgress) return;
        const total = progressEvent.total ?? file.size;
        if (total > 0) {
          onUploadProgress(Math.min(95, Math.round((progressEvent.loaded / total) * 100)));
        }
      },
    },
  );
  onUploadProgress?.(100);
  return data;
}
